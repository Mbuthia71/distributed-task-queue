package taskqueue

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"
)

const (
	sessionTTL        = 24 * time.Hour
	sessionCookieName = "sc_session"
	sessionKeyPrefix  = "sess:"
)

// ErrSessionNotFound is returned when a session ID has expired or never existed.
var ErrSessionNotFound = errors.New("session not found or expired")

// SessionData is the payload persisted in Redis for every active browser session.
type SessionData struct {
	UserID string `json:"user_id"`
	OrgID  string `json:"org_id"`
	Role   string `json:"role"`
	Email  string `json:"email"`
}

// SessionManager backs browser sessions in Redis with a sliding-window TTL.
// Every validated request automatically pushes the expiry forward, so a user
// actively working in the dashboard is never kicked out mid-session.
type SessionManager struct {
	rdb *redis.Client
	ttl time.Duration
}

// NewSessionManager creates a SessionManager using the given Redis client.
func NewSessionManager(rdb *redis.Client) *SessionManager {
	return &SessionManager{rdb: rdb, ttl: sessionTTL}
}

// Create stores a new session and returns the opaque session ID.
func (sm *SessionManager) Create(ctx context.Context, u User) (string, error) {
	sid := GenerateID()
	raw, err := json.Marshal(SessionData{
		UserID: u.ID,
		OrgID:  u.OrgID,
		Role:   u.Role,
		Email:  u.Email,
	})
	if err != nil {
		return "", err
	}
	if err := sm.rdb.SetEx(ctx, sessionKeyPrefix+sid, raw, sm.ttl).Err(); err != nil {
		return "", fmt.Errorf("session create: %w", err)
	}
	return sid, nil
}

// Get retrieves session data and slides the TTL forward by sessionTTL.
// Returns ErrSessionNotFound if the session has expired or never existed.
func (sm *SessionManager) Get(ctx context.Context, sid string) (*SessionData, error) {
	key := sessionKeyPrefix + sid
	pipe := sm.rdb.Pipeline()
	getCmd := pipe.Get(ctx, key)
	pipe.Expire(ctx, key, sm.ttl) // sliding window — extend on every use
	if _, err := pipe.Exec(ctx); err != nil && !errors.Is(err, redis.Nil) {
		return nil, fmt.Errorf("session get: %w", err)
	}
	raw, err := getCmd.Bytes()
	if errors.Is(err, redis.Nil) {
		return nil, ErrSessionNotFound
	}
	if err != nil {
		return nil, err
	}
	var d SessionData
	if err := json.Unmarshal(raw, &d); err != nil {
		return nil, err
	}
	return &d, nil
}

// Delete immediately invalidates a session (used on logout).
func (sm *SessionManager) Delete(ctx context.Context, sid string) error {
	return sm.rdb.Del(ctx, sessionKeyPrefix+sid).Err()
}

// Ping checks Redis connectivity.
func (sm *SessionManager) Ping(ctx context.Context) error {
	return sm.rdb.Ping(ctx).Err()
}

// SetCookie writes the HttpOnly session cookie to the response.
// On subsequent requests the browser re-sends this cookie automatically,
// so the JS bundle never touches the session ID.
func (sm *SessionManager) SetCookie(w http.ResponseWriter, sid string) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    sid,
		Path:     "/",
		MaxAge:   int(sm.ttl.Seconds()),
		HttpOnly: true,
		Secure:   false, // flip to true once TLS is provisioned
		SameSite: http.SameSiteNoneMode,
	})
}

// ClearCookie immediately expires the session cookie on the client.
func (sm *SessionManager) ClearCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
	})
}

// sidFromRequest pulls the session ID out of the cookie jar.
func sidFromRequest(r *http.Request) string {
	c, err := r.Cookie(sessionCookieName)
	if err != nil {
		return ""
	}
	return c.Value
}

// SessionMiddleware is a drop-in replacement for JWTMiddleware.
// It checks the HttpOnly session cookie first (sliding-window renewal),
// then falls back to a Bearer JWT for API-key / programmatic callers.
// Either path injects *Claims into the request context identically to the
// existing JWTMiddleware so all downstream handlers are unchanged.
func SessionMiddleware(sm *SessionManager) func(http.HandlerFunc) http.HandlerFunc {
	return func(next http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {

			// ── Path 1: HttpOnly session cookie ──────────────────────────
			if sid := sidFromRequest(r); sid != "" {
				if data, err := sm.Get(r.Context(), sid); err == nil {
					claims := &Claims{
						UserID: data.UserID,
						OrgID:  data.OrgID,
						Role:   data.Role,
					}
					// Refresh the cookie MaxAge to mirror the extended Redis TTL
					sm.SetCookie(w, sid)
					ctx := context.WithValue(r.Context(), ctxClaims, claims)
					ctx = context.WithValue(ctx, ctxOrgID, claims.OrgID)
					next(w, r.WithContext(ctx))
					return
				}
				// Stale / expired cookie — clean it up
				sm.ClearCookie(w)
			}

			// ── Path 2: Bearer JWT (API clients, dev curl, etc.) ─────────
			raw := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
			if raw != "" {
				claims, err := ParseToken(raw)
				if err == nil {
					ctx := context.WithValue(r.Context(), ctxClaims, claims)
					ctx = context.WithValue(ctx, ctxOrgID, claims.OrgID)
					next(w, r.WithContext(ctx))
					return
				}
			}

			writeErr(w, http.StatusUnauthorized, "unauthorized")
		}
	}
}
