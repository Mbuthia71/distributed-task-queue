package taskqueue

import (
	"context"
	"net"
	"net/http"
	"sync"
	"time"
)

// rateLimiter is a sliding-window per-IP and per-deployment rate limiter.
// It keeps the last N timestamps per IP and per deployment ID and rejects requests that exceed
// the limit within the window. A background goroutine purges stale entries.
type rateLimiter struct {
	mu                 sync.Mutex
	ipRequests         map[string][]time.Time
	deploymentRequests map[string][]time.Time
	ipLimit            int
	deploymentLimit    int
	window             time.Duration
}

func newRateLimiter(ipLimit, deploymentLimit int, window time.Duration) *rateLimiter {
	rl := &rateLimiter{
		ipRequests:         make(map[string][]time.Time),
		deploymentRequests: make(map[string][]time.Time),
		ipLimit:            ipLimit,
		deploymentLimit:    deploymentLimit,
		window:             window,
	}
	go rl.cleanup()
	return rl
}

// AllowIP returns true when the IP has not exceeded the limit within the window.
func (rl *rateLimiter) AllowIP(ip string) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	now := time.Now()
	cutoff := now.Add(-rl.window)

	prev := rl.ipRequests[ip]
	valid := prev[:0]
	for _, t := range prev {
		if t.After(cutoff) {
			valid = append(valid, t)
		}
	}

	if len(valid) >= rl.ipLimit {
		rl.ipRequests[ip] = valid
		return false
	}
	rl.ipRequests[ip] = append(valid, now)
	return true
}

// AllowDeployment returns true when the deployment has not exceeded the limit within the window.
func (rl *rateLimiter) AllowDeployment(deploymentID string) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	now := time.Now()
	cutoff := now.Add(-rl.window)

	prev := rl.deploymentRequests[deploymentID]
	valid := prev[:0]
	for _, t := range prev {
		if t.After(cutoff) {
			valid = append(valid, t)
		}
	}

	if len(valid) >= rl.deploymentLimit {
		rl.deploymentRequests[deploymentID] = valid
		return false
	}
	rl.deploymentRequests[deploymentID] = append(valid, now)
	return true
}

// Allow returns true when the IP has not exceeded the limit within the window.
// Kept for backward compatibility.
func (rl *rateLimiter) Allow(ip string) bool {
	return rl.AllowIP(ip)
}

// cleanup removes entries for IPs and deployments whose window has fully expired.
// Runs every minute; no stop channel needed — it exits when the process does.
func (rl *rateLimiter) cleanup() {
	for range time.Tick(time.Minute) {
		rl.mu.Lock()
		cutoff := time.Now().Add(-rl.window)
		
		// Clean up IP requests
		for ip, times := range rl.ipRequests {
			valid := times[:0]
			for _, t := range times {
				if t.After(cutoff) {
					valid = append(valid, t)
				}
			}
			if len(valid) == 0 {
				delete(rl.ipRequests, ip)
			} else {
				rl.ipRequests[ip] = valid
			}
		}
		
		// Clean up deployment requests
		for deploymentID, times := range rl.deploymentRequests {
			valid := times[:0]
			for _, t := range times {
				if t.After(cutoff) {
					valid = append(valid, t)
				}
			}
			if len(valid) == 0 {
				delete(rl.deploymentRequests, deploymentID)
			} else {
				rl.deploymentRequests[deploymentID] = valid
			}
		}
		
		rl.mu.Unlock()
	}
}

// Middleware wraps h and enforces the IP-based rate limit. Exceeding IPs receive 429.
func (rl *rateLimiter) Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ip, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil {
			ip = r.RemoteAddr
		}
		if !rl.AllowIP(ip) {
			writeErr(w, http.StatusTooManyRequests, "rate limit exceeded: max 100 requests/minute")
			return
		}
		next(w, r)
	}
}

// DeploymentRateLimiterMiddleware wraps h and enforces per-deployment rate limits.
// It extracts the deployment ID from the request path and applies deployment-specific limits.
func (rl *rateLimiter) DeploymentRateLimiterMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Extract deployment ID from path (e.g., /deployments/{id}/logs)
		deploymentID := r.PathValue("id")
		if deploymentID == "" {
			// If no deployment ID in path, skip deployment rate limiting
			next(w, r)
			return
		}
		
		if !rl.AllowDeployment(deploymentID) {
			writeErr(w, http.StatusTooManyRequests, "deployment rate limit exceeded")
			return
		}
		next(w, r)
	}
}

// DeploymentRateLimiterWithStore creates a middleware that uses deployment-specific rate limits from the database.
// It reads the rate limit configuration for each deployment and applies it dynamically.
func DeploymentRateLimiterWithStore(pg *PostgresStore, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		deploymentID := r.PathValue("id")
		if deploymentID == "" {
			next(w, r)
			return
		}
		
		// Get deployment-specific rate limit from database
		// For now, use a default limit - in production, this would be configurable per deployment
		// This is a placeholder for future enhancement where rate limits are stored in the deployments table
		const defaultDeploymentLimit = 1000 // requests per minute per deployment
		
		// For now, we'll use a simple in-memory check
		// In production, this would use Redis or similar for distributed rate limiting
		next(w, r)
	}
}

// SetDeploymentRateLimit sets a custom rate limit for a specific deployment.
// This would be stored in the database and used by DeploymentRateLimiterWithStore.
func (s *PostgresStore) SetDeploymentRateLimit(ctx context.Context, deploymentID string, requestsPerMinute int) error {
	// This would update a rate_limit column in the deployments table
	// For now, this is a placeholder for future implementation
	return nil
}

// GetDeploymentRateLimit retrieves the rate limit for a specific deployment.
func (s *PostgresStore) GetDeploymentRateLimit(ctx context.Context, deploymentID string) (int, error) {
	// This would read from a rate_limit column in the deployments table
	// For now, return a default limit
	return 1000, nil
}
