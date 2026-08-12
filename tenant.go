package taskqueue

import (
	"context"
	"errors"
	"net/http"
	"strings"
)

// TenantStore manages orgs, users, API keys, invites, and metrics.
type TenantStore interface {
	CreateOrg(org Org) error
	GetOrgBySlug(slug string) (Org, error)
	GetOrgByID(id string) (Org, error)
	UpdateOrgEmailDomain(orgID, domain string, verified bool) error

	CreateUser(user User) error
	GetUserByEmail(email string) (User, error)
	GetUserByID(id string) (User, error)
	ListOrgMembers(orgID string) ([]User, error)
	RemoveOrgMember(userID, orgID string) error

	CreateAPIKey(key APIKey) error
	GetAPIKeyByHash(hash string) (APIKey, error)
	ListAPIKeys(orgID string) ([]APIKey, error)
	DeleteAPIKey(id, orgID string) error
	TouchAPIKey(id string) error

	CreateInvite(inv Invite) error
	GetInviteByToken(token string) (Invite, error)
	AcceptInvite(token, userID string) error

	AppendJobLog(l JobLog) error
	GetJobLogs(jobID string) ([]JobLog, error)

	GetUsageStats(orgID string) (UsageStats, error)
}

// ctxKey is an unexported type for context keys in this package.
type ctxKey string

const (
	ctxClaims ctxKey = "claims"
	ctxOrgID  ctxKey = "org_id"
	ctxAPIKey ctxKey = "api_key"
)

var ErrUnauthorized = errors.New("unauthorized")

// ClaimsFromCtx extracts JWT claims stored by JWTMiddleware.
func ClaimsFromCtx(ctx context.Context) (*Claims, bool) {
	c, ok := ctx.Value(ctxClaims).(*Claims)
	return c, ok
}

// OrgIDFromCtx returns the resolved org ID (set by either JWTMiddleware or APIKeyMiddleware).
func OrgIDFromCtx(ctx context.Context) (string, bool) {
	id, ok := ctx.Value(ctxOrgID).(string)
	return id, ok && id != ""
}

// APIKeyFromCtx extracts the API key stored by APIKeyMiddleware.
func APIKeyFromCtx(ctx context.Context) (*APIKey, bool) {
	k, ok := ctx.Value(ctxAPIKey).(*APIKey)
	return k, ok
}

// JWTMiddleware validates the Bearer token and injects Claims + OrgID into context.
func JWTMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		raw := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		if raw == "" {
			writeErr(w, http.StatusUnauthorized, "missing token")
			return
		}
		claims, err := ParseToken(raw)
		if err != nil {
			writeErr(w, http.StatusUnauthorized, "invalid token")
			return
		}
		ctx := context.WithValue(r.Context(), ctxClaims, claims)
		ctx = context.WithValue(ctx, ctxOrgID, claims.OrgID)
		next(w, r.WithContext(ctx))
	}
}

// APIKeyMiddleware resolves the org from the X-API-Key header (or Bearer token
// that looks like a raw hex key rather than a JWT).
func APIKeyMiddleware(ts TenantStore, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		raw := r.Header.Get("X-API-Key")
		if raw == "" {
			raw = strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		}
		if raw == "" {
			writeErr(w, http.StatusUnauthorized, "missing API key")
			return
		}

		hash, err := HashAPIKey(raw)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, "hash error")
			return
		}
		key, err := ts.GetAPIKeyByHash(hash)
		if err != nil {
			writeErr(w, http.StatusUnauthorized, "invalid API key")
			return
		}

		if key.IsExpired() {
			writeErr(w, http.StatusUnauthorized, "API key has expired")
			return
		}

		_ = ts.TouchAPIKey(key.ID)
		ctx := context.WithValue(r.Context(), ctxOrgID, key.OrgID)
		ctx = context.WithValue(ctx, ctxAPIKey, &key)
		next(w, r.WithContext(ctx))
	}
}

// AnyAuthMiddleware accepts either a valid JWT or a valid API key.
func AnyAuthMiddleware(ts TenantStore, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		authHeader := r.Header.Get("Authorization")
		apiKey := r.Header.Get("X-API-Key")

		// If X-API-Key present, use API key auth
		if apiKey != "" {
			APIKeyMiddleware(ts, next)(w, r)
			return
		}

		// If Authorization header looks like a JWT (has dots), use JWT auth
		if strings.Count(authHeader, ".") == 2 {
			raw := strings.TrimPrefix(authHeader, "Bearer ")
			claims, err := ParseToken(raw)
			if err == nil {
				ctx := context.WithValue(r.Context(), ctxClaims, claims)
				ctx = context.WithValue(ctx, ctxOrgID, claims.OrgID)
				next(w, r.WithContext(ctx))
				return
			}
		}

		// Fall back to API key via Bearer
		if authHeader != "" {
			APIKeyMiddleware(ts, next)(w, r)
			return
		}

		writeErr(w, http.StatusUnauthorized, "authentication required")
	}
}

// ScopeMiddleware validates that the API key has the required scope.
// JWT tokens always have full access (for now).
func ScopeMiddleware(requiredScope string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// JWT tokens bypass scope check (admin access)
		if _, hasClaims := ClaimsFromCtx(r.Context()); hasClaims {
			next(w, r)
			return
		}

		// Check API key scope
		key, hasKey := APIKeyFromCtx(r.Context())
		if !hasKey {
			writeErr(w, http.StatusUnauthorized, "API key required for this endpoint")
			return
		}

		if !key.HasScope(requiredScope) {
			writeErr(w, http.StatusForbidden, "API key lacks required scope: "+requiredScope)
			return
		}

		next(w, r)
	}
}
