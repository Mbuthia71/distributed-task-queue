package taskqueue

import (
	"net/http"
)

// RequirePermission middleware checks if the user has the required permission
func RequirePermission(permission string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		claims, hasClaims := ClaimsFromCtx(r.Context())
		
		if !hasClaims {
			writeErr(w, http.StatusUnauthorized, "authentication required")
			return
		}

		// Create a User object from claims to check permissions
		user := User{
			ID:    claims.UserID,
			OrgID: claims.OrgID,
			Role:  claims.Role,
		}

		if !user.HasPermission(permission) {
			writeErr(w, http.StatusForbidden, "insufficient permissions")
			return
		}

		next(w, r)
	}
}

// RequireRole middleware checks if the user has one of the required roles
func RequireRole(roles []string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		claims, hasClaims := ClaimsFromCtx(r.Context())
		
		if !hasClaims {
			writeErr(w, http.StatusUnauthorized, "authentication required")
			return
		}

		// Check if user's role is in the allowed roles
		allowed := false
		for _, role := range roles {
			if claims.Role == role {
				allowed = true
				break
			}
		}

		if !allowed {
			writeErr(w, http.StatusForbidden, "insufficient role permissions")
			return
		}

		next(w, r)
	}
}

// RequireOwnerOrAdmin middleware checks if user is owner or admin
func RequireOwnerOrAdmin(next http.HandlerFunc) http.HandlerFunc {
	return RequireRole([]string{"owner", "admin"}, next)
}

// RequireAdminOnly middleware checks if user is admin only
func RequireAdminOnly(next http.HandlerFunc) http.HandlerFunc {
	return RequireRole([]string{"admin"}, next)
}

// RequireOwnerOnly middleware checks if user is owner only
func RequireOwnerOnly(next http.HandlerFunc) http.HandlerFunc {
	return RequireRole([]string{"owner"}, next)
}
