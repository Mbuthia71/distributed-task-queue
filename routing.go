package taskqueue

import (
	"context"
	"database/sql"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
	"sync"
	"time"
)

// RoutingRule represents a dynamic routing rule stored in the database.
type RoutingRule struct {
	ID            string    `db:"id"`
	DeploymentID  string    `db:"deployment_id"`
	OrgID         string    `db:"org_id"`
	Domain        string    `db:"domain"` // e.g., "myapp.savannahcloud.com" or "custom.example.com"
	InternalPort  int       `db:"internal_port"` // e.g., 9100-9999 where the container runs
	InternalHost  string    `db:"internal_host"` // e.g., "localhost" or container IP
	Status        string    `db:"status"` // active, inactive, suspended
	CreatedAt     time.Time `db:"created_at"`
	UpdatedAt     time.Time `db:"updated_at"`
}

// DynamicRouter manages routing rules and proxies requests to the correct backend.
type DynamicRouter struct {
	db              *sql.DB
	routeCache      map[string]*RoutingRule // domain -> RoutingRule
	cacheMutex      sync.RWMutex
	reverseProxies  map[string]*httputil.ReverseProxy // domain -> ReverseProxy
	proxiesMutex    sync.RWMutex
	cacheRefreshTTL time.Duration
	lastCacheRefresh time.Time
}

// NewDynamicRouter creates a new dynamic router.
func NewDynamicRouter(db *sql.DB) *DynamicRouter {
	return &DynamicRouter{
		db:              db,
		routeCache:      make(map[string]*RoutingRule),
		reverseProxies:  make(map[string]*httputil.ReverseProxy),
		cacheRefreshTTL: 5 * time.Minute,
	}
}

// RegisterRoute registers a new routing rule in the database.
func (dr *DynamicRouter) RegisterRoute(ctx context.Context, rule *RoutingRule) error {
	query := `
		INSERT INTO routing_rules (id, deployment_id, org_id, domain, internal_port, internal_host, status, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
		ON CONFLICT (domain) DO UPDATE
		SET internal_port = $5, internal_host = $6, status = $7, updated_at = NOW()
	`
	_, err := dr.db.ExecContext(ctx, query,
		rule.ID, rule.DeploymentID, rule.OrgID, rule.Domain, rule.InternalPort, rule.InternalHost, rule.Status)
	if err != nil {
		slog.Error("failed to register routing rule", "domain", rule.Domain, "error", err)
		return err
	}

	// Invalidate cache
	dr.invalidateCache()
	slog.Info("routing rule registered", "domain", rule.Domain, "port", rule.InternalPort)
	return nil
}

// GetRoute retrieves a routing rule for a given domain.
func (dr *DynamicRouter) GetRoute(ctx context.Context, domain string) (*RoutingRule, error) {
	// Check cache first
	dr.cacheMutex.RLock()
	if rule, ok := dr.routeCache[domain]; ok {
		dr.cacheMutex.RUnlock()
		return rule, nil
	}
	dr.cacheMutex.RUnlock()

	// Refresh cache if needed
	if time.Since(dr.lastCacheRefresh) > dr.cacheRefreshTTL {
		if err := dr.RefreshRouteCache(ctx); err != nil {
			slog.Error("failed to refresh route cache", "error", err)
		}
	}

	// Try cache again
	dr.cacheMutex.RLock()
	defer dr.cacheMutex.RUnlock()
	if rule, ok := dr.routeCache[domain]; ok {
		return rule, nil
	}

	// Query database directly
	query := `
		SELECT id, deployment_id, org_id, domain, internal_port, internal_host, status, created_at, updated_at
		FROM routing_rules
		WHERE domain = $1 AND status = 'active'
	`
	var rule RoutingRule
	err := dr.db.QueryRowContext(ctx, query, domain).Scan(
		&rule.ID, &rule.DeploymentID, &rule.OrgID, &rule.Domain, &rule.InternalPort, &rule.InternalHost, &rule.Status, &rule.CreatedAt, &rule.UpdatedAt)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("no active route found for domain: %s", domain)
		}
		return nil, err
	}

	return &rule, nil
}

// RefreshRouteCache loads all active routing rules into memory cache.
func (dr *DynamicRouter) RefreshRouteCache(ctx context.Context) error {
	query := `
		SELECT id, deployment_id, org_id, domain, internal_port, internal_host, status, created_at, updated_at
		FROM routing_rules
		WHERE status = 'active'
	`
	rows, err := dr.db.QueryContext(ctx, query)
	if err != nil {
		return err
	}
	defer rows.Close()

	newCache := make(map[string]*RoutingRule)
	for rows.Next() {
		var rule RoutingRule
		if err := rows.Scan(
			&rule.ID, &rule.DeploymentID, &rule.OrgID, &rule.Domain, &rule.InternalPort, &rule.InternalHost, &rule.Status, &rule.CreatedAt, &rule.UpdatedAt); err != nil {
			slog.Error("failed to scan routing rule", "error", err)
			continue
		}
		newCache[rule.Domain] = &rule
	}

	dr.cacheMutex.Lock()
	dr.routeCache = newCache
	dr.lastCacheRefresh = time.Now()
	dr.cacheMutex.Unlock()

	slog.Info("route cache refreshed", "rule_count", len(newCache))
	return rows.Err()
}

// invalidateCache clears the route cache.
func (dr *DynamicRouter) invalidateCache() {
	dr.cacheMutex.Lock()
	dr.routeCache = make(map[string]*RoutingRule)
	dr.cacheMutex.Unlock()
}

// ServeHTTP implements http.Handler and routes requests based on domain.
func (dr *DynamicRouter) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	domain := r.Host
	// Strip port if present
	if idx := strings.LastIndex(domain, ":"); idx != -1 {
		domain = domain[:idx]
	}

	// Get routing rule
	rule, err := dr.GetRoute(r.Context(), domain)
	if err != nil {
		slog.Warn("no route found", "domain", domain, "error", err)
		http.Error(w, fmt.Sprintf("No route found for domain: %s", domain), http.StatusNotFound)
		return
	}

	// Get or create reverse proxy
	proxy := dr.getOrCreateProxy(rule)
	if proxy == nil {
		http.Error(w, "Failed to create proxy", http.StatusInternalServerError)
		return
	}

	// Proxy the request
	proxy.ServeHTTP(w, r)
}

// getOrCreateProxy gets or creates a reverse proxy for a routing rule.
func (dr *DynamicRouter) getOrCreateProxy(rule *RoutingRule) *httputil.ReverseProxy {
	dr.proxiesMutex.RLock()
	if proxy, ok := dr.reverseProxies[rule.Domain]; ok {
		dr.proxiesMutex.RUnlock()
		return proxy
	}
	dr.proxiesMutex.RUnlock()

	// Create new reverse proxy
	targetURL := fmt.Sprintf("http://%s:%d", rule.InternalHost, rule.InternalPort)
	target, err := url.Parse(targetURL)
	if err != nil {
		slog.Error("failed to parse target URL", "url", targetURL, "error", err)
		return nil
	}

	proxy := httputil.NewSingleHostReverseProxy(target)

	// Customize the proxy to handle headers properly
	originalDirector := proxy.Director
	proxy.Director = func(req *http.Request) {
		originalDirector(req)
		// Preserve original host header for backend
		req.Header.Set("X-Forwarded-For", req.RemoteAddr)
		req.Header.Set("X-Forwarded-Proto", "https")
		req.Header.Set("X-Forwarded-Host", rule.Domain)
	}

	// Cache the proxy
	dr.proxiesMutex.Lock()
	dr.reverseProxies[rule.Domain] = proxy
	dr.proxiesMutex.Unlock()

	slog.Info("created reverse proxy", "domain", rule.Domain, "target", targetURL)
	return proxy
}

// DeactivateRoute deactivates a routing rule.
func (dr *DynamicRouter) DeactivateRoute(ctx context.Context, domain string) error {
	query := `UPDATE routing_rules SET status = 'inactive', updated_at = NOW() WHERE domain = $1`
	_, err := dr.db.ExecContext(ctx, query, domain)
	if err != nil {
		slog.Error("failed to deactivate routing rule", "domain", domain, "error", err)
		return err
	}

	// Invalidate cache and remove proxy
	dr.invalidateCache()
	dr.proxiesMutex.Lock()
	delete(dr.reverseProxies, domain)
	dr.proxiesMutex.Unlock()

	slog.Info("routing rule deactivated", "domain", domain)
	return nil
}

// ListRoutes returns all active routing rules for an organization.
func (dr *DynamicRouter) ListRoutes(ctx context.Context, orgID string) ([]*RoutingRule, error) {
	query := `
		SELECT id, deployment_id, org_id, domain, internal_port, internal_host, status, created_at, updated_at
		FROM routing_rules
		WHERE org_id = $1 AND status = 'active'
		ORDER BY created_at DESC
	`
	rows, err := dr.db.QueryContext(ctx, query, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var rules []*RoutingRule
	for rows.Next() {
		var rule RoutingRule
		if err := rows.Scan(
			&rule.ID, &rule.DeploymentID, &rule.OrgID, &rule.Domain, &rule.InternalPort, &rule.InternalHost, &rule.Status, &rule.CreatedAt, &rule.UpdatedAt); err != nil {
			slog.Error("failed to scan routing rule", "error", err)
			continue
		}
		rules = append(rules, &rule)
	}

	return rules, rows.Err()
}

// HealthCheckLoop periodically checks the health of backend services and marks them as inactive if unreachable.
func (dr *DynamicRouter) HealthCheckLoop(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			dr.performHealthChecks(ctx)
		}
	}
}

// performHealthChecks checks all active routes and marks unhealthy ones as inactive.
func (dr *DynamicRouter) performHealthChecks(ctx context.Context) {
	dr.cacheMutex.RLock()
	rules := make([]*RoutingRule, 0, len(dr.routeCache))
	for _, rule := range dr.routeCache {
		rules = append(rules, rule)
	}
	dr.cacheMutex.RUnlock()

	for _, rule := range rules {
		healthURL := fmt.Sprintf("http://%s:%d/health", rule.InternalHost, rule.InternalPort)
		client := &http.Client{Timeout: 5 * time.Second}
		resp, err := client.Get(healthURL)
		if err != nil || resp.StatusCode != http.StatusOK {
			slog.Warn("health check failed", "domain", rule.Domain, "url", healthURL, "error", err)
			// Mark as inactive
			_ = dr.DeactivateRoute(ctx, rule.Domain)
		} else {
			resp.Body.Close()
		}
	}
}
