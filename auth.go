package taskqueue

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

// Org represents a tenant (company / team).
type Org struct {
	ID                  string    `json:"id"`
	Name                string    `json:"name"`
	Slug                string    `json:"slug"`
	EmailDomain         string    `json:"email_domain"`
	EmailDomainVerified bool      `json:"email_domain_verified"`
	RemoveBranding      bool      `json:"remove_branding"`
	NS1Host             string    `json:"ns1_host"`
	NS2Host             string    `json:"ns2_host"`
	CreatedAt           time.Time `json:"created_at"`
}

// User belongs to exactly one Org.
type User struct {
	ID           string    `json:"id"`
	OrgID        string    `json:"org_id"`
	Email        string    `json:"email"`
	PasswordHash string    `json:"-"`
	Role         string    `json:"role"`
	CreatedAt    time.Time `json:"created_at"`
}

// HasPermission checks if a user's role grants a specific permission
func (u User) HasPermission(permission string) bool {
	// Define role permissions
	rolePermissions := map[string][]string{
		"owner": {"*"}, // Full access
		"admin": {
			"deployments:*",
			"integrations:*",
			"api_keys:*",
			"org:*",
			"team:*",
		},
		"developer": {
			"deployments:read",
			"deployments:create",
			"deployments:update",
			"integrations:read",
		},
		"viewer": {
			"deployments:read",
			"integrations:read",
		},
	}

	permissions, exists := rolePermissions[u.Role]
	if !exists {
		return false
	}

	// Check for wildcard permission
	for _, p := range permissions {
		if p == "*" {
			return true
		}
		// Check for resource wildcard (e.g., "deployments:*")
		if strings.HasSuffix(p, ":*") {
			resource := strings.TrimSuffix(p, ":*")
			if strings.HasPrefix(permission, resource+":") {
				return true
			}
		}
		// Exact match
		if p == permission {
			return true
		}
	}

	return false
}

// CanManageDeployment checks if user can manage deployments
func (u User) CanManageDeployment() bool {
	return u.HasPermission("deployments:create") || u.HasPermission("deployments:update") || u.HasPermission("deployments:delete")
}

// CanManageTeam checks if user can manage team members
func (u User) CanManageTeam() bool {
	return u.HasPermission("team:*") || u.HasPermission("team:invite") || u.HasPermission("team:remove")
}

// CanManageIntegrations checks if user can manage integrations
func (u User) CanManageIntegrations() bool {
	return u.HasPermission("integrations:*") || u.HasPermission("integrations:create") || u.HasPermission("integrations:update")
}

// APIKey is a pre-hashed key scoped to an Org.
// The raw key is returned once at creation and never stored.
type APIKey struct {
	ID          string     `json:"id"`
	OrgID       string     `json:"org_id"`
	Name        string     `json:"name"`
	Prefix      string     `json:"prefix"`
	KeyHash     string     `json:"-"`
	Scopes      []string   `json:"scopes"` // e.g. ["email","sms","deployments","dns"] or ["*"]
	CreatedAt   time.Time  `json:"created_at"`
	LastUsedAt  *time.Time `json:"last_used_at,omitempty"`
	ExpiresAt   *time.Time `json:"expires_at,omitempty"`
}

// HasScope reports whether the key grants access to the given service.
func (k APIKey) HasScope(service string) bool {
	for _, s := range k.Scopes {
		if s == "*" || s == service {
			return true
		}
	}
	return false
}

// IsExpired reports whether the key has passed its expiration time.
func (k APIKey) IsExpired() bool {
	if k.ExpiresAt == nil {
		return false
	}
	return time.Now().After(*k.ExpiresAt)
}

// Claims are embedded in JWT tokens.
type Claims struct {
	UserID string `json:"user_id"`
	OrgID  string `json:"org_id"`
	Role   string `json:"role"`
	jwt.RegisteredClaims
}

func jwtSecret() []byte {
	s := os.Getenv("JWT_SECRET")
	if s == "" {
		s = "changeme-set-JWT_SECRET-in-production"
	}
	return []byte(s)
}

// IssueToken creates a signed JWT for the given user.
func IssueToken(u User) (string, error) {
	claims := Claims{
		UserID: u.ID,
		OrgID:  u.OrgID,
		Role:   u.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(30 * 24 * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(jwtSecret())
}

// ParseToken validates a JWT and returns its claims.
func ParseToken(tokenStr string) (*Claims, error) {
	token, err := jwt.ParseWithClaims(tokenStr, &Claims{}, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", t.Header["alg"])
		}
		return jwtSecret(), nil
	})
	if err != nil {
		return nil, err
	}
	claims, ok := token.Claims.(*Claims)
	if !ok || !token.Valid {
		return nil, errors.New("invalid token")
	}
	return claims, nil
}

// HashPassword returns a bcrypt hash of the plain-text password.
func HashPassword(plain string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(plain), bcrypt.DefaultCost)
	return string(b), err
}

// CheckPassword compares a plain-text password against a bcrypt hash.
func CheckPassword(hash, plain string) error {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(plain))
}

// GenerateAPIKey returns a random 32-byte hex key and its bcrypt hash.
// The raw key is shown to the user once; the bcrypt hash is persisted for lookup.
func GenerateAPIKey() (raw, hash string, err error) {
	b := make([]byte, 32)
	if _, err = rand.Read(b); err != nil {
		return
	}
	raw = "rtq_" + hex.EncodeToString(b)
	hash, err = HashAPIKey(raw)
	return
}

// HashAPIKey returns the bcrypt hash of a raw API key.
// This uses bcrypt with default cost (10) for secure key storage.
func HashAPIKey(raw string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(raw), bcrypt.DefaultCost)
	return string(b), err
}

// VerifyAPIKey checks if a raw key matches a bcrypt hash.
func VerifyAPIKey(raw, hash string) error {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(raw))
}

// GenerateID returns a random 16-byte hex string suitable as a primary key.
func GenerateID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// Invite is a pending org member invitation.
type Invite struct {
	ID         string     `json:"id"`
	OrgID      string     `json:"org_id"`
	Email      string     `json:"email"`
	Role       string     `json:"role"`
	Token      string     `json:"-"`
	InvitedBy  string     `json:"invited_by"`
	CreatedAt  time.Time  `json:"created_at"`
	ExpiresAt  time.Time  `json:"expires_at"`
	AcceptedAt *time.Time `json:"accepted_at,omitempty"`
}

// JobLog is a single log line emitted during job execution.
type JobLog struct {
	ID        string    `json:"id"`
	JobID     string    `json:"job_id"`
	Timestamp time.Time `json:"timestamp"`
	Level     string    `json:"level"`
	Message   string    `json:"message"`
}

// UsageStats summarises an org's job activity.
type UsageStats struct {
	Total       int     `json:"total"`
	Pending     int     `json:"pending"`
	Processing  int     `json:"processing"`
	Done        int     `json:"done"`
	Failed      int     `json:"failed"`
	SuccessRate float64 `json:"success_rate"`
	JobsToday   int     `json:"jobs_today"`
	JobsWeek    int     `json:"jobs_week"`
}

// AuditEvent represents an administrative action performed in the system.
type AuditEvent struct {
	ID          string    `json:"id"`
	OrgID       string    `json:"org_id"`
	Action      string    `json:"action"`
	Actor       string    `json:"actor"`
	ActorType   string    `json:"actor_type"`
	Target      string    `json:"target"`
	TargetType  string    `json:"target_type"`
	Metadata    string    `json:"metadata"`
	IPAddress   string    `json:"ip_address"`
	UserAgent   string    `json:"user_agent"`
	CreatedAt   time.Time `json:"created_at"`
}

// DeploymentMetrics represents resource usage metrics for a deployment.
type DeploymentMetrics struct {
	ID             string    `json:"id"`
	DeploymentID   string    `json:"deployment_id"`
	OrgID          string    `json:"org_id"`
	CPUPercent     float64   `json:"cpu_percent"`
	MemoryMB       int       `json:"memory_mb"`
	MemoryPercent  float64   `json:"memory_percent"`
	DiskMB         int       `json:"disk_mb"`
	NetworkInMB    int       `json:"network_in_mb"`
	NetworkOutMB   int       `json:"network_out_mb"`
	Timestamp      time.Time `json:"timestamp"`
}
