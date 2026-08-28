package taskqueue

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"strconv"
	"time"
)

// GET /auth/github/install — generate an installation URL and state nonce.
func (s *Server) handleGitHubAppInstall(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	if !s.githubApp.Available() {
		writeErr(w, http.StatusServiceUnavailable, "github app not configured")
		return
	}
	state := GenerateID()
	_ = pg.CreateGitHubAppState(&GitHubAppState{
		State:     state,
		OrgID:     claims.OrgID,
		CreatedAt: time.Now(),
	})
	url := fmt.Sprintf("https://github.com/apps/savannah-cloud/installations/new?state=%s", state)
	writeJSON(w, http.StatusOK, map[string]string{"url": url, "state": state})
}

// GET /auth/github/callback — GitHub redirects here after the user installs the app.
func (s *Server) handleGitHubAppCallback(w http.ResponseWriter, r *http.Request) {
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		http.Redirect(w, r, "https://console.savannahcloud.com/settings/github?status=error", http.StatusFound)
		return
	}
	state := r.URL.Query().Get("state")
	code := r.URL.Query().Get("code")
	instID := r.URL.Query().Get("installation_id")
	setup := r.URL.Query().Get("setup_action")
	if state == "" || (instID == "" && code == "") {
		http.Redirect(w, r, "https://console.savannahcloud.com/settings/github?status=missing", http.StatusFound)
		return
	}
	st, _ := pg.GetGitHubAppState(state)
	if st == nil {
		http.Redirect(w, r, "https://console.savannahcloud.com/settings/github?status=invalid", http.StatusFound)
		return
	}
	_ = pg.DeleteGitHubAppState(state)

	var inst *GitHubAppInstallation
	var err error

	if instID != "" {
		id, _ := strconv.ParseInt(instID, 10, 64)
		if id != 0 {
			inst, err = s.githubApp.GetInstallationInfo(id)
			if err != nil {
				slog.Error("github_app_install_info", "error", err, "installation_id", id)
			}
			if inst != nil {
				inst.OrgID = st.OrgID
				inst.InstallationID = id
			}
		}
	}
	if inst == nil && code != "" {
		var _ string
		inst, _, err = s.githubApp.ExchangeOAuthCodeForInstallation(code, state)
		if err != nil {
			slog.Error("github_app_oauth_exchange", "error", err)
			http.Redirect(w, r, "https://console.savannahcloud.com/settings/github?status=oauth", http.StatusFound)
			return
		}
		inst.OrgID = st.OrgID
	}

	if inst == nil {
		http.Redirect(w, r, "https://console.savannahcloud.com/settings/github?status=notfound", http.StatusFound)
		return
	}

	inst.ID = GenerateID()
	inst.CreatedAt = time.Now()
	inst.UpdatedAt = time.Now()
	if err := pg.CreateGitHubAppInstallation(inst); err != nil {
		slog.Error("github_app_persist_installation", "error", err)
		http.Redirect(w, r, "https://console.savannahcloud.com/settings/github?status=db", http.StatusFound)
		return
	}

	if setup == "install" || setup == "update" {
		_ = s.enqueueOrgInstallSync(r.Context(), st.OrgID, inst.InstallationID)
	}

	http.Redirect(w, r, "https://console.savannahcloud.com/settings/github?status=success", http.StatusFound)
}

// GET /github/repos — list repos accessible via the org's GitHub App installation.
func (s *Server) handleListGitHubRepos(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	if !s.githubApp.Available() {
		writeErr(w, http.StatusServiceUnavailable, "github app not configured")
		return
	}
	inst, _ := pg.GetGitHubAppInstallation(claims.OrgID)
	if inst == nil {
		writeJSON(w, http.StatusOK, map[string]interface{}{"connected": false, "repos": []any{}})
		return
	}
	repos, err := s.githubApp.ListInstallationRepos(inst.InstallationID)
	if err != nil {
		writeErr(w, http.StatusBadGateway, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"connected": true, "account": inst.AccountLogin, "repos": repos})
}

// GET /github/branches?repo=owner/repo — list branches for a repo.
func (s *Server) handleListGitHubBranches(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	if !s.githubApp.Available() {
		writeErr(w, http.StatusServiceUnavailable, "github app not configured")
		return
	}
	repo := r.URL.Query().Get("repo")
	if repo == "" {
		writeErr(w, http.StatusBadRequest, "repo required")
		return
	}
	inst, _ := pg.GetGitHubAppInstallation(claims.OrgID)
	if inst == nil {
		writeErr(w, http.StatusNotFound, "github app not installed")
		return
	}
	token, err := s.githubApp.GetInstallationToken(inst.InstallationID)
	if err != nil {
		writeErr(w, http.StatusBadGateway, err.Error())
		return
	}
	branches, err := s.githubApp.ListRepoBranches(repo, token)
	if err != nil {
		writeErr(w, http.StatusBadGateway, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"branches": branches})
}

func (s *Server) enqueueOrgInstallSync(ctx context.Context, orgID string, installationID int64) error {
	// Future: fan out repository discovery or enable auto-deploy for all repos.
	slog.Info("github_app_install_sync_queued", "org_id", orgID, "installation_id", installationID)
	return nil
}
