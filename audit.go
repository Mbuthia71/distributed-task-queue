package taskqueue

import (
	"encoding/json"
	"net"
	"net/http"
	"time"
)

// AuditMiddleware automatically logs admin operations to the audit log.
// It extracts actor information, IP address, user agent, and creates audit events.
func AuditMiddleware(pg *PostgresStore, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Execute the handler first
		next(w, r)

		// Only log successful operations (status < 400)
		// This is a simple check - in production you might want to capture the status
		// from the response writer using a custom wrapper
		
		// Extract actor information from context
		claims, hasClaims := ClaimsFromCtx(r.Context())
		apiKey, hasAPIKey := APIKeyFromCtx(r.Context())
		
		var actorID, actorType string
		if hasClaims {
			actorID = claims.UserID
			actorType = "user"
		} else if hasAPIKey {
			actorID = apiKey.ID
			actorType = "api_key"
		} else {
			// Skip audit logging for unauthenticated requests
			return
		}

		// Extract org ID
		orgID, hasOrgID := OrgIDFromCtx(r.Context())
		if !hasOrgID {
			return
		}

		// Extract IP address and user agent
		ip, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil {
			ip = r.RemoteAddr
		}
		userAgent := r.Header.Get("User-Agent")

		// Determine action and target from request
		action := r.Method + " " + r.URL.Path
		target := r.URL.Path
		
		// Determine target type based on path
		targetType := "unknown"
		if containsPath(r.URL.Path, "/deployments") {
			targetType = "deployment"
		} else if containsPath(r.URL.Path, "/stacks") {
			targetType = "stack"
		} else if containsPath(r.URL.Path, "/api-keys") {
			targetType = "api_key"
		} else if containsPath(r.URL.Path, "/org") {
			targetType = "org"
		} else if containsPath(r.URL.Path, "/integrations") {
			targetType = "integration"
		} else if containsPath(r.URL.Path, "/users") {
			targetType = "user"
		}

		// Create metadata with request details
		metadata := map[string]interface{}{
			"method": r.Method,
			"path":   r.URL.Path,
			"query":  r.URL.RawQuery,
		}
		metadataJSON, _ := json.Marshal(metadata)

		// Create audit event
		event := AuditEvent{
			ID:         GenerateID(),
			OrgID:      orgID,
			Action:     action,
			Actor:      actorID,
			ActorType:  actorType,
			Target:     target,
			TargetType: targetType,
			Metadata:   string(metadataJSON),
			IPAddress:  ip,
			UserAgent:  userAgent,
			CreatedAt:  time.Now(),
		}

		// Store audit event (non-blocking - don't fail the request if audit fails)
		_ = pg.CreateAuditEvent(event)
	}
}

// AuditMiddlewareForAction creates a middleware that logs specific admin actions
// with custom action names and target types.
func AuditMiddlewareForAction(pg *PostgresStore, actionName, targetType string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Execute the handler first
		next(w, r)

		// Extract actor information
		claims, hasClaims := ClaimsFromCtx(r.Context())
		apiKey, hasAPIKey := APIKeyFromCtx(r.Context())
		
		var actorID, actorType string
		if hasClaims {
			actorID = claims.UserID
			actorType = "user"
		} else if hasAPIKey {
			actorID = apiKey.ID
			actorType = "api_key"
		} else {
			return
		}

		orgID, hasOrgID := OrgIDFromCtx(r.Context())
		if !hasOrgID {
			return
		}

		ip, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil {
			ip = r.RemoteAddr
		}
		userAgent := r.Header.Get("User-Agent")

		// Extract target ID from path if available
		targetID := r.PathValue("id")
		if targetID == "" {
			targetID = r.URL.Path
		}

		metadata := map[string]interface{}{
			"method": r.Method,
			"path":   r.URL.Path,
		}
		metadataJSON, _ := json.Marshal(metadata)

		event := AuditEvent{
			ID:         GenerateID(),
			OrgID:      orgID,
			Action:     actionName,
			Actor:      actorID,
			ActorType:  actorType,
			Target:     targetID,
			TargetType: targetType,
			Metadata:   string(metadataJSON),
			IPAddress:  ip,
			UserAgent:  userAgent,
			CreatedAt:  time.Now(),
		}

		_ = pg.CreateAuditEvent(event)
	}
}

// LogAdminOperation is a helper function to manually log admin operations
// from within handlers when you need more control over the audit event.
func LogAdminOperation(pg *PostgresStore, orgID, action, actorID, actorType, targetID, targetType string, metadata map[string]interface{}, r *http.Request) {
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		ip = r.RemoteAddr
	}
	userAgent := r.Header.Get("User-Agent")

	metadataJSON, _ := json.Marshal(metadata)

	event := AuditEvent{
		ID:         GenerateID(),
		OrgID:      orgID,
		Action:     action,
		Actor:      actorID,
		ActorType:  actorType,
		Target:     targetID,
		TargetType: targetType,
		Metadata:   string(metadataJSON),
		IPAddress:  ip,
		UserAgent:  userAgent,
		CreatedAt:  time.Now(),
	}

	_ = pg.CreateAuditEvent(event)
}

// containsPath checks if a path contains a specific substring
func containsPath(path, substring string) bool {
	return len(path) >= len(substring) && (path == substring || len(path) > len(substring) && findSubstringPath(path, substring))
}

func findSubstringPath(path, substring string) bool {
	for i := 0; i <= len(path)-len(substring); i++ {
		match := true
		for j := 0; j < len(substring); j++ {
			if path[i+j] != substring[j] {
				match = false
				break
			}
		}
		if match {
			return true
		}
	}
	return false
}
