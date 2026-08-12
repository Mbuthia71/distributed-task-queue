package taskqueue

import (
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// ─── JWKS cache ───────────────────────────────────────────────────────────────

type jwksCache struct {
	mu      sync.RWMutex
	keys    map[string]*rsa.PublicKey
	fetched time.Time
}

var clerkJWKS = &jwksCache{keys: map[string]*rsa.PublicKey{}}

func clerkFrontendAPIURL() string {
	// derive from publishable key: pk_live_<base64(domain$)>
	pk := os.Getenv("CLERK_PUBLISHABLE_KEY")
	if pk == "" {
		pk = os.Getenv("VITE_CLERK_PUBLISHABLE_KEY")
	}
	if pk == "" {
		return "https://clerk.savannahcloud.com"
	}
	after, ok := strings.CutPrefix(pk, "pk_live_")
	if !ok {
		after, _ = strings.CutPrefix(pk, "pk_test_")
	}
	b, err := base64.StdEncoding.DecodeString(after)
	if err == nil && len(b) > 1 {
		domain := strings.TrimSuffix(string(b), "$")
		return "https://" + domain
	}
	return "https://clerk.savannahcloud.com"
}

func (c *jwksCache) get(kid string) (*rsa.PublicKey, error) {
	c.mu.RLock()
	if time.Since(c.fetched) < 5*time.Minute {
		k := c.keys[kid]
		c.mu.RUnlock()
		if k != nil {
			return k, nil
		}
	} else {
		c.mu.RUnlock()
	}

	// re-fetch
	c.mu.Lock()
	defer c.mu.Unlock()

	url := clerkFrontendAPIURL() + "/.well-known/jwks.json"
	resp, err := httpClient.Get(url)
	if err != nil {
		return nil, fmt.Errorf("jwks fetch: %w", err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)

	var jwks struct {
		Keys []struct {
			Kid string `json:"kid"`
			N   string `json:"n"`
			E   string `json:"e"`
		} `json:"keys"`
	}
	if err := json.Unmarshal(body, &jwks); err != nil {
		return nil, fmt.Errorf("jwks parse: %w", err)
	}

	c.keys = make(map[string]*rsa.PublicKey, len(jwks.Keys))
	for _, k := range jwks.Keys {
		nb, err1 := base64.RawURLEncoding.DecodeString(k.N)
		eb, err2 := base64.RawURLEncoding.DecodeString(k.E)
		if err1 != nil || err2 != nil {
			continue
		}
		eInt := 0
		for _, b := range eb {
			eInt = eInt<<8 | int(b)
		}
		c.keys[k.Kid] = &rsa.PublicKey{
			N: new(big.Int).SetBytes(nb),
			E: eInt,
		}
	}
	c.fetched = time.Now()

	key := c.keys[kid]
	if key == nil {
		return nil, fmt.Errorf("jwks: kid %q not found", kid)
	}
	return key, nil
}

// ─── JWT verification ─────────────────────────────────────────────────────────

type ClerkClaims struct {
	jwt.RegisteredClaims
}

// VerifyClerkToken parses and verifies a Clerk-issued JWT.
// Returns the Clerk user ID (sub claim) on success.
func VerifyClerkToken(tokenStr string) (clerkUserID string, err error) {
	token, err := jwt.ParseWithClaims(tokenStr, &ClerkClaims{}, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodRSA); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", t.Header["alg"])
		}
		kid, _ := t.Header["kid"].(string)
		return clerkJWKS.get(kid)
	})
	if err != nil {
		return "", fmt.Errorf("clerk jwt: %w", err)
	}
	claims, ok := token.Claims.(*ClerkClaims)
	if !ok || !token.Valid {
		return "", fmt.Errorf("clerk jwt: invalid token")
	}
	return claims.Subject, nil
}

// ─── Clerk users API ──────────────────────────────────────────────────────────

type ClerkUser struct {
	ID             string `json:"id"`
	FirstName      string `json:"first_name"`
	LastName       string `json:"last_name"`
	EmailAddresses []struct {
		EmailAddress string `json:"email_address"`
		Primary      bool   `json:"_json_primary_email_address_id"` // unused
	} `json:"email_addresses"`
	PrimaryEmailAddressID string `json:"primary_email_address_id"`
}

func (u *ClerkUser) PrimaryEmail() string {
	for _, e := range u.EmailAddresses {
		if e.EmailAddress != "" {
			return e.EmailAddress
		}
	}
	return ""
}

func (u *ClerkUser) DisplayName() string {
	full := strings.TrimSpace(u.FirstName + " " + u.LastName)
	if full != "" {
		return full
	}
	return u.PrimaryEmail()
}

// FetchClerkUser calls GET /v1/users/{id} using CLERK_SECRET_KEY.
func FetchClerkUser(clerkUserID string) (*ClerkUser, error) {
	secret := os.Getenv("CLERK_SECRET_KEY")
	if secret == "" {
		return nil, fmt.Errorf("CLERK_SECRET_KEY not set")
	}
	req, _ := http.NewRequest("GET", "https://api.clerk.com/v1/users/"+clerkUserID, nil)
	req.Header.Set("Authorization", "Bearer "+secret)

	resp, err := httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("clerk users api: %w", err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("clerk users api %d: %s", resp.StatusCode, body)
	}
	var u ClerkUser
	if err := json.Unmarshal(body, &u); err != nil {
		return nil, fmt.Errorf("clerk users api parse: %w", err)
	}
	return &u, nil
}
