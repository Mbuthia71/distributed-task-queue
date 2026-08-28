package taskqueue

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

// GitHubApp holds the GitHub App credentials and signs JWTs for the
// server-to-server GitHub API.
type GitHubApp struct {
	AppID        int64
	ClientID     string
	ClientSecret string
	PrivateKey   *rsa.PrivateKey
}

type githubTokenCache struct {
	token     string
	expiresAt time.Time
}

var (
	githubTokenMu   sync.Mutex
	githubTokenByID = map[int64]*githubTokenCache{}
)

func NewGitHubApp() *GitHubApp {
	appID, _ := strconv.ParseInt(os.Getenv("GITHUB_APP_ID"), 10, 64)
	privateKeyPEM := os.Getenv("GITHUB_APP_PRIVATE_KEY")
	var pk *rsa.PrivateKey
	if privateKeyPEM != "" {
		block, _ := pem.Decode([]byte(privateKeyPEM))
		if block != nil {
			if key, err := x509.ParsePKCS1PrivateKey(block.Bytes); err == nil {
				pk = key
			} else if key, err := x509.ParsePKCS8PrivateKey(block.Bytes); err == nil {
				if rsaKey, ok := key.(*rsa.PrivateKey); ok {
					pk = rsaKey
				}
			}
		}
	}
	return &GitHubApp{
		AppID:        appID,
		ClientID:     os.Getenv("GITHUB_APP_CLIENT_ID"),
		ClientSecret: os.Getenv("GITHUB_APP_CLIENT_SECRET"),
		PrivateKey:   pk,
	}
}

func (g *GitHubApp) Available() bool {
	return g.AppID != 0 && g.PrivateKey != nil
}

// CreateJWT signs a 10-minute RS256 JWT using the GitHub App private key.
func (g *GitHubApp) CreateJWT() (string, error) {
	if g.PrivateKey == nil {
		return "", fmt.Errorf("github app private key not configured")
	}
	now := time.Now().Unix()
	header := map[string]string{"alg": "RS256", "typ": "JWT"}
	payload := map[string]interface{}{
		"iat": now - 60,
		"exp": now + 600,
		"iss": g.AppID,
	}
	hJSON, _ := json.Marshal(header)
	pJSON, _ := json.Marshal(payload)
	signing := base64.RawURLEncoding.EncodeToString(hJSON) + "." + base64.RawURLEncoding.EncodeToString(pJSON)
	h := sha256.Sum256([]byte(signing))
	sig, err := rsa.SignPKCS1v15(rand.Reader, g.PrivateKey, crypto.SHA256, h[:])
	if err != nil {
		return "", err
	}
	return signing + "." + base64.RawURLEncoding.EncodeToString(sig), nil
}

func (g *GitHubApp) doJWTReq(method, url string, body io.Reader) (*http.Response, error) {
	jwt, err := g.CreateJWT()
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequest(method, url, body)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+jwt)
	req.Header.Set("Accept", "application/vnd.github+json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	return http.DefaultClient.Do(req)
}

func readJSON(resp *http.Response, target any) error {
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		b, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("github API %d: %s", resp.StatusCode, string(b))
	}
	return json.NewDecoder(resp.Body).Decode(target)
}

type githubInstallationInfo struct {
	ID      int64 `json:"id"`
	Account struct {
		Login string `json:"login"`
		ID    int64  `json:"id"`
		Type  string `json:"type"`
	} `json:"account"`
}

// GetInstallationInfo returns the installation account metadata for an installation ID.
func (g *GitHubApp) GetInstallationInfo(installationID int64) (*GitHubAppInstallation, error) {
	url := fmt.Sprintf("https://api.github.com/app/installations/%d", installationID)
	resp, err := g.doJWTReq("GET", url, nil)
	if err != nil {
		return nil, err
	}
	var info githubInstallationInfo
	if err := readJSON(resp, &info); err != nil {
		return nil, err
	}
	return &GitHubAppInstallation{
		AccountLogin:   info.Account.Login,
		AccountID:      info.Account.ID,
		InstallationID: info.ID,
	}, nil
}

// GetInstallationToken returns a 1-hour access token for a given installation.
func (g *GitHubApp) GetInstallationToken(installationID int64) (string, error) {
	githubTokenMu.Lock()
	if c, ok := githubTokenByID[installationID]; ok && c.expiresAt.After(time.Now()) {
		githubTokenMu.Unlock()
		return c.token, nil
	}
	githubTokenMu.Unlock()

	url := fmt.Sprintf("https://api.github.com/app/installations/%d/access_tokens", installationID)
	resp, err := g.doJWTReq("POST", url, nil)
	if err != nil {
		return "", err
	}
	var result struct {
		Token     string    `json:"token"`
		ExpiresAt time.Time `json:"expires_at"`
	}
	if err := readJSON(resp, &result); err != nil {
		return "", err
	}

	githubTokenMu.Lock()
	githubTokenByID[installationID] = &githubTokenCache{token: result.Token, expiresAt: result.ExpiresAt}
	githubTokenMu.Unlock()
	return result.Token, nil
}

type githubRepo struct {
	FullName    string `json:"full_name"`
	Name        string `json:"name"`
	HTMLURL     string `json:"html_url"`
	Description string `json:"description"`
	Private     bool   `json:"private"`
	Default     string `json:"default_branch"`
}

// ListInstallationRepos returns repositories accessible to an installation.
func (g *GitHubApp) ListInstallationRepos(installationID int64) ([]githubRepo, error) {
	token, err := g.GetInstallationToken(installationID)
	if err != nil {
		return nil, err
	}
	url := fmt.Sprintf("https://api.github.com/installations/%d/repositories", installationID)
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "token "+token)
	req.Header.Set("Accept", "application/vnd.github+json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	var result struct {
		Repositories []githubRepo `json:"repositories"`
	}
	if err := readJSON(resp, &result); err != nil {
		return nil, err
	}
	return result.Repositories, nil
}

type githubBranch struct {
	Name string `json:"name"`
}

// ListRepoBranches lists branches for a repository using an installation token.
func (g *GitHubApp) ListRepoBranches(repoFullName string, token string) ([]githubBranch, error) {
	url := fmt.Sprintf("https://api.github.com/repos/%s/branches", repoFullName)
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "token "+token)
	req.Header.Set("Accept", "application/vnd.github+json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	var branches []githubBranch
	if err := readJSON(resp, &branches); err != nil {
		return nil, err
	}
	return branches, nil
}

// ExchangeOAuthCodeForInstallation exchanges an OAuth code for a user access
// token, finds the Savannah Cloud installation for that user, and returns the
// installation details.
func (g *GitHubApp) ExchangeOAuthCodeForInstallation(code, state string) (*GitHubAppInstallation, string, error) {
	if g.ClientID == "" || g.ClientSecret == "" {
		return nil, "", fmt.Errorf("github app oauth credentials not configured")
	}
	body := strings.NewReader(fmt.Sprintf(
		"client_id=%s&client_secret=%s&code=%s&state=%s",
		g.ClientID, g.ClientSecret, code, state,
	))
	req, err := http.NewRequest("POST", "https://github.com/login/oauth/access_token", body)
	if err != nil {
		return nil, "", err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, "", err
	}
	var tokenResp struct {
		AccessToken string `json:"access_token"`
		Scope       string `json:"scope"`
		TokenType   string `json:"token_type"`
		Error       string `json:"error"`
		Description string `json:"error_description"`
	}
	if err := readJSON(resp, &tokenResp); err != nil {
		return nil, "", err
	}
	if tokenResp.Error != "" {
		return nil, "", fmt.Errorf("github oauth error: %s - %s", tokenResp.Error, tokenResp.Description)
	}

	installsReq, err := http.NewRequest("GET", "https://api.github.com/user/installations", nil)
	if err != nil {
		return nil, "", err
	}
	installsReq.Header.Set("Authorization", tokenResp.TokenType+" "+tokenResp.AccessToken)
	installsReq.Header.Set("Accept", "application/vnd.github+json")
	installsResp, err := http.DefaultClient.Do(installsReq)
	if err != nil {
		return nil, "", err
	}
	var installs struct {
		Installations []githubInstallationInfo `json:"installations"`
	}
	if err := readJSON(installsResp, &installs); err != nil {
		return nil, "", err
	}
	for _, i := range installs.Installations {
		if i.ID != 0 {
			return &GitHubAppInstallation{
				AccountLogin:   i.Account.Login,
				AccountID:      i.Account.ID,
				InstallationID: i.ID,
			}, tokenResp.AccessToken, nil
		}
	}
	slog.Warn("github_app_installation_not_found_in_user_installations", "state", state)
	return nil, "", fmt.Errorf("no savannah cloud installation found for this user")
}
