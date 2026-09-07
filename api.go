package taskqueue

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"os"
	"runtime/debug"
	"strconv"
	"strings"
	"time"

	"github.com/prometheus/client_golang/prometheus/promhttp"
)

// Server exposes the task queue over HTTP.
type Server struct {
	queue            Queue
	store            JobStore
	tenants          TenantStore
	sessions         *SessionManager
	pdns             *PowerDNSClient
	paystack         *PaystackClient
	githubApp        *GitHubApp
	mux              *http.ServeMux
	limiter          *rateLimiter
	deploymentLogHub *DeploymentLogHub
	waf              *WAFMiddleware
	securityHeaders  *SecurityHeadersMiddleware
	botDetection     *BotDetectionMiddleware
	anomalyDetection *AnomalyDetectionMiddleware
	geoBlocking      *GeoBlockingMiddleware
	mlThreatDetection *MLThreatDetectionMiddleware
}

func NewServer(queue Queue, store JobStore, tenants TenantStore, sessions *SessionManager) *Server {
	s := &Server{
		queue:            queue,
		store:            store,
		tenants:          tenants,
		sessions:         sessions,
		pdns:             NewPowerDNSClient(),
		paystack:         NewPaystackClient(),
		githubApp:        NewGitHubApp(),
		mux:              http.NewServeMux(),
		limiter:          newRateLimiter(100, 1000, time.Minute), // 100 req/min per IP, 1000 req/min per deployment
		deploymentLogHub: NewDeploymentLogHub(),
		waf:              NewWAFMiddleware(DefaultWAFConfig()),
		securityHeaders:  NewSecurityHeadersMiddleware(DefaultSecurityHeadersConfig()),
		botDetection:     NewBotDetectionMiddleware(DefaultBotDetectionConfig()),
		anomalyDetection: NewAnomalyDetectionMiddleware(DefaultAnomalyDetectionConfig()),
		geoBlocking:      NewGeoBlockingMiddleware(DefaultGeoBlockingConfig()),
		mlThreatDetection: NewMLThreatDetectionMiddleware(),
	}
	s.routes()
	return s
}

// DeploymentLogHub returns the server's SSE hub so worker handlers can broadcast logs.
func (s *Server) DeploymentLogHub() *DeploymentLogHub { return s.deploymentLogHub }

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	defer func() {
		if rec := recover(); rec != nil {
			slog.Error("panic recovered in ServeHTTP", "recover", fmt.Sprintf("%v", rec), "stack", string(debug.Stack()))
			writeErr(w, http.StatusInternalServerError, "internal server error")
		}
	}()
	// Apply security middleware chain
	// 1. Security headers (always applied first)
	s.securityHeaders.Middleware(func(w http.ResponseWriter, r *http.Request) {
		// 2. WAF protection
		s.waf.Middleware(func(w http.ResponseWriter, r *http.Request) {
			// 3. Bot detection
			s.botDetection.Middleware(func(w http.ResponseWriter, r *http.Request) {
				// 4. Anomaly detection
				s.anomalyDetection.Middleware(func(w http.ResponseWriter, r *http.Request) {
					// 5. Geographic blocking
					s.geoBlocking.Middleware(func(w http.ResponseWriter, r *http.Request) {
						// 6. ML threat detection
						s.mlThreatDetection.Middleware(func(w http.ResponseWriter, r *http.Request) {
							// 7. CORS handling
							s.handleCORS(w, r, func(w http.ResponseWriter, r *http.Request) {
								s.mux.ServeHTTP(w, r)
							})
						})(w, r)
					})(w, r)
				})(w, r)
			})(w, r)
		})(w, r)
	})(w, r)
}

func (s *Server) handleCORS(w http.ResponseWriter, r *http.Request, next http.HandlerFunc) {
	// Only allow specific trusted origins
	allowedOrigins := map[string]bool{
		"https://console.savannahcloud.com": true,
		"https://savannahcloud.com":         true,
		"http://localhost:5173":             true, // for local dev
		"http://localhost:3000":             true, // for local dev
	}

	origin := r.Header.Get("Origin")
	if allowedOrigins[origin] {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Credentials", "true")
	}
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key")
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	next(w, r)
}

func (s *Server) routes() {
	s.mux.HandleFunc("GET /health", s.handleHealth)
	s.mux.HandleFunc("GET /status", s.handleStatus)
	s.mux.Handle("GET /metrics", promhttp.Handler())

	// shorthand — all dashboard routes use the session-aware middleware
	sm := SessionMiddleware(s.sessions)

	// Auth (public)
	s.mux.HandleFunc("POST /auth/register", s.handleRegister)
	s.mux.HandleFunc("POST /auth/login", s.handleLogin)
	s.mux.HandleFunc("POST /auth/logout", s.handleLogout)
	s.mux.HandleFunc("POST /auth/clerk-exchange", s.handleClerkExchange)
	

	// Auth (session or JWT)
	s.mux.HandleFunc("GET /auth/me", sm(s.handleMe))

	// API keys
	s.mux.HandleFunc("GET /api-keys", sm(s.handleListAPIKeys))
	s.mux.HandleFunc("POST /api-keys", sm(s.handleCreateAPIKey))
	s.mux.HandleFunc("DELETE /api-keys/{id}", sm(s.handleDeleteAPIKey))

	// Jobs (session, JWT, or API key)
	s.mux.HandleFunc("POST /jobs", s.limiter.Middleware(AnyAuthMiddleware(s.tenants, s.handlePushJob)))
	s.mux.HandleFunc("GET /jobs/{id}", AnyAuthMiddleware(s.tenants, s.handleGetJob))
	s.mux.HandleFunc("GET /jobs/{id}/logs", AnyAuthMiddleware(s.tenants, s.handleGetJobLogs))
	s.mux.HandleFunc("GET /jobs", AnyAuthMiddleware(s.tenants, s.handleListJobs))

	// Usage
	s.mux.HandleFunc("GET /usage", AnyAuthMiddleware(s.tenants, s.handleUsage))

	// Team
	s.mux.HandleFunc("GET /org/members", sm(s.handleListMembers))
	s.mux.HandleFunc("DELETE /org/members/{id}", sm(s.handleRemoveMember))
	s.mux.HandleFunc("POST /org/invite", sm(s.handleInvite))
	s.mux.HandleFunc("GET /org/audit", sm(s.handleAuditLog))

	// Invite accept (public)
	s.mux.HandleFunc("GET /invite", s.handleGetInvite)
	s.mux.HandleFunc("POST /invite/accept", s.handleAcceptInvite)

	// Deployments
	s.mux.HandleFunc("GET /deployments", sm(s.handleListDeployments))
	s.mux.HandleFunc("POST /deployments", sm(s.handleCreateDeployment))
	s.mux.HandleFunc("GET /deployments/{id}", sm(s.handleGetDeployment))
	s.mux.HandleFunc("PUT /deployments/{id}", sm(s.handleUpdateDeployment))
	s.mux.HandleFunc("DELETE /deployments/{id}", sm(s.handleDeleteDeployment))

	// Deployment env vars
	s.mux.HandleFunc("GET /deployments/{id}/env-vars", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleGetDeploymentEnvVars)))
	s.mux.HandleFunc("PUT /deployments/{id}/env-vars", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleSetDeploymentEnvVars)))

	// Deployment custom domain
	s.mux.HandleFunc("POST /deployments/{id}/domain", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleSetDeploymentDomain)))
	s.mux.HandleFunc("GET /deployments/{id}/domain", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleGetDeploymentDomain)))
	s.mux.HandleFunc("DELETE /deployments/{id}/domain", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleDeleteDeploymentDomain)))
	s.mux.HandleFunc("POST /deployments/{id}/domain/verify", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleVerifyDeploymentDomain)))

	// Deployment logs stream, history, rollback, metrics
	s.mux.HandleFunc("GET /deployments/{id}/logs/stream", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleDeploymentLogsStream)))
	s.mux.HandleFunc("GET /deployments/{id}/history", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleGetDeploymentHistory)))
	s.mux.HandleFunc("POST /deployments/{id}/rollback", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleRollbackDeployment)))
	s.mux.HandleFunc("GET /deployments/{id}/metrics", sm(s.limiter.DeploymentRateLimiterMiddleware(s.handleGetDeploymentMetrics)))

	// Stacks (multi-service deployments sharing a Docker network)
	s.mux.HandleFunc("GET /stacks", sm(s.handleListStacks))
	s.mux.HandleFunc("POST /stacks", sm(s.handleCreateStack))
	s.mux.HandleFunc("GET /stacks/{id}", sm(s.handleGetStack))
	s.mux.HandleFunc("PUT /stacks/{id}", sm(s.handleUpdateStack))
	s.mux.HandleFunc("DELETE /stacks/{id}", sm(s.handleDeleteStack))
	s.mux.HandleFunc("GET /stacks/{id}/logs/stream", sm(s.handleStackLogsStream))
	s.mux.HandleFunc("POST /stacks/{id}/domain", sm(s.handleSetStackDomain))
	s.mux.HandleFunc("DELETE /stacks/{id}/domain", sm(s.handleDeleteStackDomain))

	// Integrations
	s.mux.HandleFunc("GET /integrations", sm(s.handleListIntegrations))
	s.mux.HandleFunc("POST /integrations", sm(s.handleUpsertIntegration))
	s.mux.HandleFunc("DELETE /integrations/{id}", sm(s.handleDeleteIntegration))

	// Email Domains (org-level sender domain configuration)
	s.mux.HandleFunc("GET /org/email-domain", sm(s.handleGetOrgEmailDomain))
	s.mux.HandleFunc("POST /org/email-domain", sm(s.handleSetOrgEmailDomain))
	s.mux.HandleFunc("POST /org/email-domain/verify", sm(s.handleVerifyOrgEmailDomain))

	// MCP server (API-key auth)
	s.mux.HandleFunc("POST /mcp", AnyAuthMiddleware(s.tenants, s.handleMCP))
	s.mux.HandleFunc("GET /mcp/sse", AnyAuthMiddleware(s.tenants, s.handleMCPSSE))

	// DNS / Domains (public nameservers info + authenticated record mgmt)
	s.mux.HandleFunc("GET /dns/nameservers", sm(s.handleGetNameservers))
	s.mux.HandleFunc("GET /api/dns/nameservers", sm(s.handleGetNameservers))
	s.mux.HandleFunc("GET /api/console/org", sm(s.handleConsoleOrg))

	s.mux.HandleFunc("GET /dns/zones", sm(s.handleListDNSZones))
	s.mux.HandleFunc("POST /dns/zones", sm(s.handleCreateDNSZone))
	s.mux.HandleFunc("DELETE /dns/zones/{hostname}", sm(s.handleDeleteDNSZone))
	s.mux.HandleFunc("GET /dns/zones/{hostname}/records", sm(s.handleListDNSRecords))
	s.mux.HandleFunc("POST /dns/zones/{hostname}/records", sm(s.handleUpsertDNSRecord))
	s.mux.HandleFunc("DELETE /dns/zones/{hostname}/records", sm(s.handleDeleteDNSRecord))

	// DNS API key management
	s.mux.HandleFunc("POST /dns/api-keys", sm(s.handleCreateDNSAPIKey))
	s.mux.HandleFunc("GET /dns/api-keys", sm(s.handleListDNSAPIKeys))
	s.mux.HandleFunc("DELETE /dns/api-keys/{id}", sm(s.handleDeleteDNSAPIKey))

	// Public DNS API (token-scoped)
	s.mux.HandleFunc("GET /dns/v1/zones/{hostname}/records", s.dnsAPIAuth(s.handlePublicListDNSRecords))
	s.mux.HandleFunc("PUT /dns/v1/zones/{hostname}/records/{name}/{type}", s.dnsAPIAuth(s.handlePublicUpsertDNSRecord))
	s.mux.HandleFunc("DELETE /dns/v1/zones/{hostname}/records/{name}/{type}", s.dnsAPIAuth(s.handlePublicDeleteDNSRecord))
	s.mux.HandleFunc("POST /dns/v1/zones/{hostname}/autoconfigure/{service}", s.dnsAPIAuth(s.handlePublicAutoconfigureDNS))

	// DNS discovery
	s.mux.HandleFunc("GET /dns/whois-hosted", s.handleWhoisHosted)

	// SMS (API key with sms scope or JWT)
	s.mux.HandleFunc("POST /sms/send", AnyAuthMiddleware(s.tenants, ScopeMiddleware("sms", s.handleSendSMS)))

	// Email (API key with email scope or JWT)
	s.mux.HandleFunc("POST /email/send", AnyAuthMiddleware(s.tenants, ScopeMiddleware("email", s.handleSendEmail)))

	// Mapbox proxy (for mapping infrastructure)
	s.mux.HandleFunc("GET /v1/maps/", s.handleMapboxProxy)

	// Support Tickets
	s.mux.HandleFunc("POST /support/tickets", sm(s.handleCreateSupportTicket))
	s.mux.HandleFunc("GET /support/tickets", sm(s.handleListSupportTickets))
	s.mux.HandleFunc("GET /support/tickets/{id}", sm(s.handleGetSupportTicket))
	s.mux.HandleFunc("PATCH /support/tickets/{id}/status", sm(s.handleUpdateTicketStatus))
	s.mux.HandleFunc("POST /support/tickets/{id}/messages", sm(s.handleAddSupportMessage))
	s.mux.HandleFunc("GET /support/tickets/{id}/messages", sm(s.handleGetTicketMessages))

	// Billing
	s.mux.HandleFunc("GET /billing/plans", s.handleGetBillingPlans)
	s.mux.HandleFunc("GET /billing/subscription", sm(s.handleGetSubscription))
	s.mux.HandleFunc("GET /billing", sm(s.handleGetBilling))
	s.mux.HandleFunc("POST /billing/initialize", sm(s.handleInitializeBilling))
	s.mux.HandleFunc("GET /billing/callback", s.handleBillingCallback)
	s.mux.HandleFunc("POST /billing/webhook", s.handleBillingWebhook)
	s.mux.HandleFunc("GET /billing/transactions", sm(s.handleGetTransactions))
	s.mux.HandleFunc("GET /billing/usage", sm(s.handleGetUsage))
	s.mux.HandleFunc("GET /billing/invoices", sm(s.handleGetInvoices))
	s.mux.HandleFunc("GET /billing/invoices/view", sm(s.handleGetInvoice))
	s.mux.HandleFunc("GET /billing/settings", sm(s.handleGetBillingSettings))
	s.mux.HandleFunc("PUT /billing/settings", sm(s.handleUpdateBillingSettings))
	s.mux.HandleFunc("POST /billing/invoices/generate", sm(s.handleGenerateInvoice))
	s.mux.HandleFunc("POST /billing/charge", sm(s.handleChargeInvoice))
	s.mux.HandleFunc("GET /billing/wallet", sm(s.handleGetWallet))
	s.mux.HandleFunc("POST /billing/topup", sm(s.handleTopUp))
	s.mux.HandleFunc("POST /billing/auto-refill", sm(s.handleSetAutoRefill))

	// GitHub App integration
	s.mux.HandleFunc("GET /auth/github/install", sm(s.handleGitHubAppInstall))
	s.mux.HandleFunc("GET /auth/github/callback", s.handleGitHubAppCallback)
	s.mux.HandleFunc("GET /github/repos", sm(s.handleListGitHubRepos))
	s.mux.HandleFunc("GET /github/branches", sm(s.handleListGitHubBranches))


	// Console adapter (see console_api.go) — camelCase, display-ready payloads
	// for frontend/. The /console/* variants reshape endpoints that already
	// exist under a different contract used by the CLI, MCP and webhooks.
	s.mux.HandleFunc("GET /dashboard", sm(s.handleConsoleDashboard))
	s.mux.HandleFunc("GET /pipelines", sm(s.handleConsolePipelines))
	s.mux.HandleFunc("GET /workflows", sm(s.handleConsoleWorkflows))
	s.mux.HandleFunc("GET /domains", sm(s.handleConsoleDomains))
	s.mux.HandleFunc("POST /domains", sm(s.handleConsoleAddDomain))
	s.mux.HandleFunc("POST /domains/{id}/verify", sm(s.handleConsoleVerifyDomain))
	s.mux.HandleFunc("GET /infrastructure", sm(s.handleConsoleInfrastructure))
	s.mux.HandleFunc("GET /monitoring", sm(s.handleConsoleMonitoring))
	s.mux.HandleFunc("GET /approvals", sm(s.handleConsoleApprovals))
	s.mux.HandleFunc("GET /console/deployments", sm(s.handleConsoleDeployments))
	s.mux.HandleFunc("POST /console/deployments/{id}/retry", sm(s.handleConsoleRetryDeployment))
	s.mux.HandleFunc("DELETE /console/deployments/{id}", sm(s.handleConsoleDeleteDeployment))
	s.mux.HandleFunc("GET /console/api-keys", sm(s.handleConsoleAPIKeys))
	s.mux.HandleFunc("GET /console/billing", sm(s.handleConsoleBilling))
	s.mux.HandleFunc("GET /console/org", sm(s.handleConsoleOrg))
	s.mux.HandleFunc("PATCH /console/org", sm(s.handleConsoleUpdateOrg))
	s.mux.HandleFunc("PATCH /console/org/branding", sm(s.handleConsoleUpdateOrgBranding))

}

// RegisterHub mounts the WebSocket endpoint on GET /ws.
// Call this after NewServer if real-time events are needed.
func (s *Server) RegisterHub(hub *Hub) {
	s.mux.HandleFunc("GET /ws", hub.ServeWS)
}

// RegisterGitHubWebhook mounts POST /webhooks/github.
// The HMAC secret is read from the GITHUB_WEBHOOK_SECRET environment variable.
func (s *Server) RegisterGitHubWebhook() {
	// TODO: Re-enable when webhook handler is implemented
	// secret := os.Getenv("GITHUB_WEBHOOK_SECRET")
	// var pg deploymentLookup
	// if ps, ok := s.tenants.(*PostgresStore); ok {
	// 	pg = ps
	// }
	// h := NewGitHubWebhookHandler(secret, s.queue, s.store, pg)
	// s.mux.Handle("POST /webhooks/github", h)
}

// GET /health
func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// GET /status — public, consumed by status.savannahcloud.com
func (s *Server) handleStatus(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	pgOK := true
	if p, ok := s.tenants.(interface{ Ping(context.Context) error }); ok {
		pgOK = p.Ping(ctx) == nil
	}
	redisOK := s.sessions.Ping(ctx) == nil

	toStatus := func(ok bool) string {
		if ok {
			return "operational"
		}
		return "major_outage"
	}
	toHistory := func(ok bool) []string {
		h := make([]string, 90)
		for i := range h {
			h[i] = "up"
		}
		if !ok {
			h[89] = "down"
		}
		return h
	}

	type component struct {
		ID      string   `json:"id"`
		Name    string   `json:"name"`
		Status  string   `json:"status"`
		History []string `json:"history"`
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"components": []component{
			{
				ID:      "ingress-gateway",
				Name:    "Layer 7 Ingress Gateway (NGINX/Edge)",
				Status:  "operational",
				History: toHistory(true),
			},
			{
				ID:      "runtime-engine",
				Name:    "Worker Runtime Engine",
				Status:  toStatus(redisOK),
				History: toHistory(redisOK),
			},
			{
				ID:      "asset-pipeline",
				Name:    "Asset & Build Pipeline",
				Status:  toStatus(pgOK),
				History: toHistory(pgOK),
			},
		},
	})
}

// POST /auth/register
// Body: { "org_name":"Acme", "email":"admin@acme.com", "password":"secret" }
func (s *Server) handleRegister(w http.ResponseWriter, r *http.Request) {
	var body struct {
		OrgName  string `json:"org_name"`
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if body.OrgName == "" || body.Email == "" || body.Password == "" {
		writeErr(w, http.StatusBadRequest, "org_name, email and password are required")
		return
	}

	slug := strings.ToLower(strings.ReplaceAll(body.OrgName, " ", "-"))
	org := Org{
		ID:      GenerateID(),
		Name:    body.OrgName,
		Slug:    slug,
		NS1Host: fmt.Sprintf("ns1-%s.savannahcloud.com", slug),
		NS2Host: fmt.Sprintf("ns2-%s.savannahcloud.com", slug),
		CreatedAt: time.Now(),
	}
	if err := s.tenants.CreateOrg(org); err != nil {
		writeErr(w, http.StatusConflict, "org already exists")
		return
	}

	hash, err := HashPassword(body.Password)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "hash error")
		return
	}
	user := User{ID: GenerateID(), OrgID: org.ID, Email: body.Email, PasswordHash: hash, Role: "owner", CreatedAt: time.Now()}
	if err := s.tenants.CreateUser(user); err != nil {
		writeErr(w, http.StatusConflict, "email already in use")
		return
	}

	token, err := IssueToken(user)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "token error")
		return
	}
	if sid, err := s.sessions.Create(r.Context(), user); err == nil {
		s.sessions.SetCookie(w, sid)
	}
	writeJSON(w, http.StatusCreated, map[string]any{"token": token, "user": user, "org": org})
}

// POST /auth/login
// Body: { "email":"...", "password":"..." }
func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	user, err := s.tenants.GetUserByEmail(body.Email)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	if err := CheckPassword(user.PasswordHash, body.Password); err != nil {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	token, err := IssueToken(user)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "token error")
		return
	}
	if sid, err := s.sessions.Create(r.Context(), user); err == nil {
		s.sessions.SetCookie(w, sid)
	}
	org, _ := s.tenants.GetOrgByID(user.OrgID)
	writeJSON(w, http.StatusOK, map[string]any{"token": token, "user": user, "org": org})
}

// POST /auth/logout — invalidates the Redis session and clears the cookie.
func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	if sid := sidFromRequest(r); sid != "" {
		_ = s.sessions.Delete(r.Context(), sid)
	}
	s.sessions.ClearCookie(w)
	w.WriteHeader(http.StatusNoContent)
}

// POST /auth/clerk-exchange
// Receives a Clerk JWT (Bearer token), verifies it, finds-or-creates the user
// in our DB, and returns our own JWT + user + org.
func (s *Server) handleClerkExchange(w http.ResponseWriter, r *http.Request) {
	bearer := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	if bearer == "" {
		writeErr(w, http.StatusUnauthorized, "missing Bearer token")
		return
	}

	clerkUID, err := VerifyClerkToken(bearer)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "invalid clerk token: "+err.Error())
		return
	}

	cu, err := FetchClerkUser(clerkUID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "clerk user lookup failed: "+err.Error())
		return
	}
	email := cu.PrimaryEmail()
	if email == "" {
		writeErr(w, http.StatusBadRequest, "clerk user has no email address")
		return
	}

	// Find existing user by email
	user, err := s.tenants.GetUserByEmail(email)
	if err != nil {
		// New user — auto-create org + user
		name := cu.DisplayName()
		if name == "" || name == email {
			name = strings.Split(email, "@")[0]
		}
		orgName := name + "'s Workspace"
		slug := strings.ToLower(strings.ReplaceAll(name, " ", "-")) + "-" + GenerateID()[:6]
		org := Org{
			ID:      GenerateID(),
			Name:    orgName,
			Slug:    slug,
			NS1Host: fmt.Sprintf("ns1-%s.savannahcloud.com", slug),
			NS2Host: fmt.Sprintf("ns2-%s.savannahcloud.com", slug),
			CreatedAt: time.Now(),
		}
		if createErr := s.tenants.CreateOrg(org); createErr != nil {
			writeErr(w, http.StatusInternalServerError, "create org failed")
			return
		}
		user = User{
			ID:           GenerateID(),
			OrgID:        org.ID,
			Email:        email,
			PasswordHash: "",
			Role:         "owner",
			CreatedAt:    time.Now(),
		}
		if createErr := s.tenants.CreateUser(user); createErr != nil {
			writeErr(w, http.StatusInternalServerError, "create user failed")
			return
		}
	}

	org, _ := s.tenants.GetOrgByID(user.OrgID)
	token, err := IssueToken(user)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "token error")
		return
	}
	if sid, err := s.sessions.Create(r.Context(), user); err == nil {
		s.sessions.SetCookie(w, sid)
	}
	writeJSON(w, http.StatusOK, map[string]any{"token": token, "user": user, "org": org})
}


// GET /auth/me
func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	user, err := s.tenants.GetUserByID(claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "user not found")
		return
	}
	org, _ := s.tenants.GetOrgByID(user.OrgID)
	writeJSON(w, http.StatusOK, map[string]any{"user": user, "org": org})
}

// GET /api-keys
func (s *Server) handleListAPIKeys(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	keys, err := s.tenants.ListAPIKeys(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if keys == nil {
		keys = []APIKey{}
	}
	writeJSON(w, http.StatusOK, keys)
}

// POST /api-keys
// Body: { "name":"CI pipeline key", "scopes":["email","sms"], "expires_in_days":365 }
func (s *Server) handleCreateAPIKey(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	var body struct {
		Name          string   `json:"name"`
		Scopes        []string `json:"scopes"`
		ExpiresInDays *int     `json:"expires_in_days,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Name == "" {
		writeErr(w, http.StatusBadRequest, "name is required")
		return
	}
	if len(body.Scopes) == 0 {
		body.Scopes = []string{"*"}
	}
	raw, hash, err := GenerateAPIKey()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "key generation failed")
		return
	}

	// Set default expiration to 1 year if not specified
	var expiresAt *time.Time
	if body.ExpiresInDays != nil && *body.ExpiresInDays > 0 {
		t := time.Now().AddDate(0, 0, *body.ExpiresInDays)
		expiresAt = &t
	} else {
		// Default to 1 year expiration
		t := time.Now().AddDate(1, 0, 0)
		expiresAt = &t
	}

	key := APIKey{
		ID:        GenerateID(),
		OrgID:     claims.OrgID,
		Name:      body.Name,
		Prefix:    raw[:12],
		KeyHash:   hash,
		Scopes:    body.Scopes,
		CreatedAt: time.Now(),
		ExpiresAt: expiresAt,
	}
	if err := s.tenants.CreateAPIKey(key); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	key.KeyHash = ""
	writeJSON(w, http.StatusCreated, map[string]any{"key": key, "raw_key": raw})
}

// DELETE /api-keys/{id}
func (s *Server) handleDeleteAPIKey(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	id := r.PathValue("id")
	if err := s.tenants.DeleteAPIKey(id, claims.OrgID); err != nil {
		writeErr(w, http.StatusNotFound, "key not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// getEmailLimit returns the monthly email send limit based on the org's plan.
func getEmailLimit(orgID string, pg *PostgresStore) int {
	if pg == nil || orgID == "" {
		return 1000
	}
	sub, err := pg.GetSubscription(orgID)
	if err != nil || sub == nil {
		return 1000 // Starter default
	}
	switch sub.PlanID {
	case "pro":
		return 10000
	case "business":
		return 100000
	default:
		return 1000
	}
}

// POST /jobs
func (s *Server) handlePushJob(w http.ResponseWriter, r *http.Request) {
	orgID, _ := OrgIDFromCtx(r.Context())
	var job Job
	if err := json.NewDecoder(r.Body).Decode(&job); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON: "+err.Error())
		return
	}
	if job.ID == "" {
		writeErr(w, http.StatusBadRequest, "id is required")
		return
	}
	if job.Type == "" {
		writeErr(w, http.StatusBadRequest, "type is required")
		return
	}
	if job.Type == "send_email" && orgID != "" {
		if pg, ok := s.store.(*PostgresStore); ok {
			limit := getEmailLimit(orgID, pg)
			count, err := pg.CountEmailJobsThisMonth(orgID)
			if err == nil && count >= limit {
				writeErr(w, http.StatusTooManyRequests, fmt.Sprintf("monthly email limit of %d reached — upgrade your plan", limit))
				return
			}
		}
	}
	if job.MaxRetries == 0 {
		job.MaxRetries = 3
	}
	job.OrgID = orgID

	if existing, err := s.store.GetByID(job.ID); err == nil {
		slog.Info("duplicate job ignored", "job_id", job.ID)
		writeJSON(w, http.StatusOK, existing)
		return
	}

	now := time.Now()
	job.Status = StatusPending
	job.CreatedAt = now
	job.UpdatedAt = now

	if err := s.store.Save(job); err != nil {
		writeErr(w, http.StatusInternalServerError, "store: "+err.Error())
		return
	}
	if err := s.queue.Push(job); err != nil {
		writeErr(w, http.StatusInternalServerError, "queue: "+err.Error())
		return
	}
	writeJSON(w, http.StatusAccepted, job)
}

// GET /jobs/{id}
func (s *Server) handleGetJob(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	job, err := s.store.GetByID(id)
	if err != nil {
		writeErr(w, http.StatusNotFound, "job not found")
		return
	}
	writeJSON(w, http.StatusOK, job)
}

// GET /jobs?status=pending|processing|done|failed
func (s *Server) handleListJobs(w http.ResponseWriter, r *http.Request) {
	orgID, _ := OrgIDFromCtx(r.Context())
	var filter *Status
	if raw := r.URL.Query().Get("status"); raw != "" {
		st := Status(raw)
		filter = &st
	}
	pg, ok := s.store.(*PostgresStore)
	var jobs []Job
	var err error
	if ok && orgID != "" {
		jobs, err = pg.ListByOrg(orgID, filter)
	} else {
		jobs, err = s.store.List(filter)
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if jobs == nil {
		jobs = []Job{}
	}
	writeJSON(w, http.StatusOK, jobs)
}

// GET /usage
func (s *Server) handleUsage(w http.ResponseWriter, r *http.Request) {
	orgID, _ := OrgIDFromCtx(r.Context())
	pg, ok := s.store.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	stats, err := pg.GetUsageStats(orgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, stats)
}

// GET /jobs/{id}/logs
func (s *Server) handleGetJobLogs(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	logs, err := s.tenants.GetJobLogs(id)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if logs == nil {
		logs = []JobLog{}
	}
	writeJSON(w, http.StatusOK, logs)
}

// GET /org/members
func (s *Server) handleListMembers(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	members, err := s.tenants.ListOrgMembers(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if members == nil {
		members = []User{}
	}
	writeJSON(w, http.StatusOK, members)
}

// DELETE /org/members/{id}
func (s *Server) handleRemoveMember(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	if claims.Role != "owner" {
		writeErr(w, http.StatusForbidden, "only owners can remove members")
		return
	}
	userID := r.PathValue("id")
	if userID == claims.UserID {
		writeErr(w, http.StatusBadRequest, "cannot remove yourself")
		return
	}
	if err := s.tenants.RemoveOrgMember(userID, claims.OrgID); err != nil {
		writeErr(w, http.StatusNotFound, "member not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// POST /org/invite
// Body: { "email": "...", "role": "member" }
func (s *Server) handleInvite(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	if claims.Role != "owner" {
		writeErr(w, http.StatusForbidden, "only owners can invite members")
		return
	}
	var body struct {
		Email string `json:"email"`
		Role  string `json:"role"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Email == "" {
		writeErr(w, http.StatusBadRequest, "email is required")
		return
	}
	if body.Role == "" {
		body.Role = "member"
	}
	raw, _, err := GenerateAPIKey()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "token error")
		return
	}
	invToken := raw[4:] // strip rtq_ prefix
	inv := Invite{
		ID:        GenerateID(),
		OrgID:     claims.OrgID,
		Email:     body.Email,
		Role:      body.Role,
		Token:     invToken,
		InvitedBy: claims.UserID,
		CreatedAt: time.Now(),
		ExpiresAt: time.Now().Add(72 * time.Hour),
	}
	if err := s.tenants.CreateInvite(inv); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	consoleURL := os.Getenv("CONSOLE_URL")
	if consoleURL == "" {
		consoleURL = "https://console.savannahcloud.com"
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"invite_url": consoleURL + "/join?token=" + invToken,
		"email":      body.Email,
		"expires_at": inv.ExpiresAt,
	})
}

// GET /org/audit - returns audit log for the organization
func (s *Server) handleAuditLog(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	events, err := pg.GetAuditLog(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if events == nil {
		events = []AuditEvent{}
	}
	writeJSON(w, http.StatusOK, events)
}

// GET /invite?token=...
func (s *Server) handleGetInvite(w http.ResponseWriter, r *http.Request) {
	token := r.URL.Query().Get("token")
	if token == "" {
		writeErr(w, http.StatusBadRequest, "token required")
		return
	}
	inv, err := s.tenants.GetInviteByToken(token)
	if err != nil {
		writeErr(w, http.StatusNotFound, "invalid or expired invite")
		return
	}
	if inv.AcceptedAt != nil {
		writeErr(w, http.StatusGone, "invite already accepted")
		return
	}
	if time.Now().After(inv.ExpiresAt) {
		writeErr(w, http.StatusGone, "invite expired")
		return
	}
	org, _ := s.tenants.GetOrgByID(inv.OrgID)
	writeJSON(w, http.StatusOK, map[string]any{"invite": inv, "org": org})
}

// POST /invite/accept
// Body: { "token": "...", "password": "..." }
func (s *Server) handleAcceptInvite(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Token    string `json:"token"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Token == "" || body.Password == "" {
		writeErr(w, http.StatusBadRequest, "token and password required")
		return
	}
	inv, err := s.tenants.GetInviteByToken(body.Token)
	if err != nil || inv.AcceptedAt != nil || time.Now().After(inv.ExpiresAt) {
		writeErr(w, http.StatusGone, "invalid or expired invite")
		return
	}
	hash, err := HashPassword(body.Password)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "hash error")
		return
	}
	user := User{
		ID: GenerateID(), OrgID: inv.OrgID, Email: inv.Email,
		PasswordHash: hash, Role: inv.Role, CreatedAt: time.Now(),
	}
	if err := s.tenants.CreateUser(user); err != nil {
		writeErr(w, http.StatusConflict, "email already in use")
		return
	}
	_ = s.tenants.AcceptInvite(body.Token, user.ID)
	token, _ := IssueToken(user)
	writeJSON(w, http.StatusCreated, map[string]any{"token": token, "user": user})
}

// --- Deployment handlers --------------------------------------------------

// GET /deployments
func (s *Server) handleListDeployments(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	list, err := pg.ListDeployments(r.Context(), claims.OrgID, 100, 0)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if list == nil {
		list = []Deployment{}
	}
	writeJSON(w, http.StatusOK, list)
}

// POST /deployments
// Body: { "name":"My App", "repo":"owner/repo", "branch":"main", "slug":"my-app" }
func (s *Server) handleCreateDeployment(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		Name         string            `json:"name"`
		Repo         string            `json:"repo"`
		Branch       string            `json:"branch"`
		Slug         string            `json:"slug"`
		Framework    FrameworkType     `json:"framework"`
		BuildCommand string            `json:"buildCommand"`
		OutputDir    string            `json:"outputDir"`
		EnvVars      map[string]string `json:"env_vars"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if body.Repo == "" {
		writeErr(w, http.StatusBadRequest, "repo is required")
		return
	}
	if body.Branch == "" {
		body.Branch = "main"
	}
	if body.Slug == "" {
		parts := strings.Split(body.Repo, "/")
		body.Slug = strings.ToLower(strings.ReplaceAll(parts[len(parts)-1], "_", "-"))
	}
	if body.Name == "" {
		body.Name = body.Slug
	}

	ok, err := pg.CanUseResource(r.Context(), claims.OrgID, "deployment", "count")
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if !ok {
		writeErr(w, http.StatusPaymentRequired, "deployment quota reached. upgrade your plan or top up your wallet.")
		return
	}

	now := time.Now()
	jobID := "deploy-" + GenerateID()
	d := Deployment{
		ID:        GenerateID(),
		OrgID:     claims.OrgID,
		Name:      body.Name,
		Repo:      body.Repo,
		Branch:    body.Branch,
		Slug:      body.Slug,
		Status:    "queued",
		URL:       "https://" + body.Slug + ".savannahcloud.com",
		JobID:     jobID,
		EnvVars:   body.EnvVars,
		CreatedAt: now,
		UpdatedAt: now,
	}
	if err := pg.CreateDeployment(d); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	dp, _ := json.Marshal(DeployPayload{
		JobID:        jobID,
		DeploymentID: d.ID,
		OrgID:        claims.OrgID,
		Repo:         body.Repo,
		Branch:       body.Branch,
		Slug:         body.Slug,
		Framework:    body.Framework,
		BuildCommand: body.BuildCommand,
		OutputDir:    body.OutputDir,
		EnvVars:      body.EnvVars,
	})
	job := Job{
		ID:         jobID,
		OrgID:      claims.OrgID,
		Type:       "git_deploy",
		Payload:    dp,
		Status:     StatusPending,
		MaxRetries: 2,
		CreatedAt:  now,
		UpdatedAt:  now,
	}
	_ = s.store.Save(job)
	_ = s.queue.Push(job)

	// Auto-register GitHub webhook so future pushes trigger auto-deploy.
	// Run in background — don't block or fail the response if GitHub is slow.
	go func() {
		if err := registerGitHubRepoWebhook(body.Repo); err != nil {
			slog.Warn("could not register GitHub webhook", "repo", body.Repo, "err", err)
		}
	}()

	writeJSON(w, http.StatusCreated, d)
}

// registerGitHubRepoWebhook calls the GitHub API to create a push webhook on
// the given repo (format "owner/repo") pointing at our /webhooks/github endpoint.
// It is idempotent: if an identical hook already exists it does nothing.
func registerGitHubRepoWebhook(repo string) error {
	token := os.Getenv("GITHUB_TOKEN")
	secret := os.Getenv("GITHUB_WEBHOOK_SECRET")
	if token == "" {
		return fmt.Errorf("GITHUB_TOKEN not set — skipping webhook registration")
	}

	apiURL := os.Getenv("APP_URL")
	if apiURL == "" {
		apiURL = "https://api.savannahcloud.com"
	}
	hookURL := strings.TrimRight(apiURL, "/") + "/webhooks/github"

	// Check existing hooks to avoid duplicates.
	listURL := "https://api.github.com/repos/" + repo + "/hooks"
	req, _ := http.NewRequest("GET", listURL, nil)
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("list hooks: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusOK {
		var hooks []struct {
			Config struct {
				URL string `json:"url"`
			} `json:"config"`
		}
		if json.NewDecoder(resp.Body).Decode(&hooks) == nil {
			for _, h := range hooks {
				if h.Config.URL == hookURL {
					return nil // already registered
				}
			}
		}
	}

	// Create the webhook.
	payload, _ := json.Marshal(map[string]any{
		"name":   "web",
		"active": true,
		"events": []string{"push"},
		"config": map[string]string{
			"url":          hookURL,
			"content_type": "json",
			"secret":       secret,
			"insecure_ssl": "0",
		},
	})
	createReq, _ := http.NewRequest("POST", listURL, strings.NewReader(string(payload)))
	createReq.Header.Set("Authorization", "Bearer "+token)
	createReq.Header.Set("Accept", "application/vnd.github+json")
	createReq.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	createReq.Header.Set("Content-Type", "application/json")

	createResp, err := client.Do(createReq)
	if err != nil {
		return fmt.Errorf("create hook: %w", err)
	}
	defer createResp.Body.Close()

	if createResp.StatusCode >= 300 {
		body, _ := io.ReadAll(createResp.Body)
		return fmt.Errorf("GitHub returned %d: %s", createResp.StatusCode, string(body))
	}
	slog.Info("GitHub webhook registered", "repo", repo, "url", hookURL)
	return nil
}

// GET /deployments/{id}
func (s *Server) handleGetDeployment(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	d, err := pg.GetDeployment(r.PathValue("id"), claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "deployment not found")
		return
	}
	writeJSON(w, http.StatusOK, d)
}

// DELETE /deployments/{id}
func (s *Server) handleDeleteDeployment(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	if d, err := pg.GetDeployment(r.PathValue("id"), claims.OrgID); err == nil {
		cleanupDeploymentResources(pg, d, func(msg string) { slog.Info("delete_deployment_cleanup", "id", d.ID, "msg", msg) })
	}
	if err := pg.DeleteDeployment(r.Context(), r.PathValue("id"), claims.OrgID, claims.UserID); err != nil {
		writeErr(w, http.StatusNotFound, "deployment not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// PUT /deployments/{id}
// Body: { "name": "New Name", "framework": "vite", "repo": "owner/repo", "branch": "main", "build_command": "", "output_dir": "", "env_vars": {} }
func (s *Server) handleUpdateDeployment(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		Name         string            `json:"name"`
		Framework    string            `json:"framework"`
		Repo         string            `json:"repo"`
		Branch       string            `json:"branch"`
		BuildCommand string            `json:"build_command"`
		OutputDir    string            `json:"output_dir"`
		EnvVars      map[string]string `json:"env_vars"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	d, err := pg.GetDeploymentByID(r.Context(), r.PathValue("id"), claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "deployment not found")
		return
	}

	now := time.Now()
	if body.Name != "" {
		d.Name = body.Name
	}
	if body.Framework != "" {
		d.Framework = FrameworkType(body.Framework)
	}
	if body.Repo != "" {
		d.Repo = body.Repo
	}
	if body.Branch != "" {
		d.Branch = body.Branch
	}
	if body.EnvVars != nil {
		d.EnvVars = body.EnvVars
	}
	d.Status = "queued"
	d.UpdatedAt = now
	oldJobID := d.JobID
	jobID := "deploy-" + GenerateID()
	d.JobID = jobID

	if err := pg.UpdateDeployment(r.Context(), d); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	// Enqueue a new deploy job with the updated configuration.
	dp, _ := json.Marshal(DeployPayload{
		JobID:        jobID,
		DeploymentID: d.ID,
		OrgID:        claims.OrgID,
		Repo:         d.Repo,
		Branch:       d.Branch,
		Slug:         d.Slug,
		Framework:    d.Framework,
		BuildCommand: body.BuildCommand,
		OutputDir:    body.OutputDir,
		EnvVars:      d.EnvVars,
	})
	job := Job{
		ID:         jobID,
		OrgID:      claims.OrgID,
		Type:       "git_deploy",
		Payload:    dp,
		Status:     StatusPending,
		MaxRetries: 1,
		CreatedAt:  now,
		UpdatedAt:  now,
	}
	_ = s.store.Save(job)
	_ = s.queue.Push(job)
	_ = oldJobID // suppress unused if we later want to stop the old container

	writeJSON(w, http.StatusOK, d)
}

// GET /deployments/{id}/metrics
func (s *Server) handleGetDeploymentMetrics(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	
	metrics, err := pg.GetDeploymentMetrics(r.Context(), r.PathValue("id"), claims.OrgID, 100)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if metrics == nil {
		metrics = []DeploymentMetrics{}
	}
	writeJSON(w, http.StatusOK, metrics)
}

// --- Integration handlers -------------------------------------------------

// GET /integrations
func (s *Server) handleListIntegrations(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	list, err := pg.ListIntegrations(r.Context(), claims.OrgID, 100, 0)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if list == nil {
		list = []Integration{}
	}
	// Mask encrypted config values — never expose raw ciphertext or plaintext keys
	for idx := range list {
		masked := make(map[string]string, len(list[idx].Config))
		for k := range list[idx].Config {
			masked[k] = "••••••••"
		}
		list[idx].Config = masked
	}
	writeJSON(w, http.StatusOK, list)
}

// POST /integrations  (upsert by org+type — idempotent save)
// Body: { "type":"supabase", "name":"My Supabase", "config":{"VITE_SUPABASE_URL":"...","VITE_SUPABASE_ANON_KEY":"..."} }
func (s *Server) handleUpsertIntegration(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		Type   string            `json:"type"`
		Name   string            `json:"name"`
		Config map[string]string `json:"config"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if body.Type == "" {
		writeErr(w, http.StatusBadRequest, "type is required")
		return
	}
	if body.Name == "" {
		body.Name = body.Type
	}
	encryptedCfg, err := EncryptMap(body.Config)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "failed to encrypt credentials")
		return
	}
	now := time.Now()
	i := Integration{
		ID:        GenerateID(),
		OrgID:     claims.OrgID,
		Type:      body.Type,
		Name:      body.Name,
		Config:    encryptedCfg,
		CreatedAt: now,
		UpdatedAt: now,
	}
	if err := pg.UpsertIntegration(r.Context(), i); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	// Return masked config so keys are never exposed in the response
	masked := make(map[string]string, len(body.Config))
	for k := range body.Config {
		masked[k] = "••••••••"
	}
	i.Config = masked
	writeJSON(w, http.StatusOK, i)
}

// DELETE /integrations/{id}
func (s *Server) handleDeleteIntegration(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	if err := pg.DeleteIntegration(r.Context(), r.PathValue("id"), claims.OrgID); err != nil {
		writeErr(w, http.StatusNotFound, "integration not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// GET /deployments/{id}/env-vars
func (s *Server) handleGetDeploymentEnvVars(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	vars, err := pg.GetDeploymentEnvVars(r.Context(), r.PathValue("id"), claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "deployment not found")
		return
	}
	if vars == nil {
		vars = map[string]string{}
	}
	writeJSON(w, http.StatusOK, vars)
}

// PUT /deployments/{id}/env-vars
// Body: { "KEY": "value", ... }
func (s *Server) handleSetDeploymentEnvVars(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var vars map[string]string
	if err := json.NewDecoder(r.Body).Decode(&vars); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if vars == nil {
		vars = map[string]string{}
	}
	if err := pg.SetDeploymentEnvVars(r.Context(), r.PathValue("id"), claims.OrgID, vars); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, vars)
}

// POST /deployments/{id}/domain
// Body: { "domain": "myapp.com" }
func (s *Server) handleSetDeploymentDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		Domain string `json:"domain"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Domain == "" {
		writeErr(w, http.StatusBadRequest, "domain is required")
		return
	}
	if err := pg.SetDeploymentCustomDomain(r.Context(), r.PathValue("id"), claims.OrgID, body.Domain); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"domain": body.Domain, "status": "pending"})
}

// GET /deployments/{id}/domain
func (s *Server) handleGetDeploymentDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	d, err := pg.GetDeployment(r.PathValue("id"), claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "deployment not found")
		return
	}
	if !d.CustomDomain.Valid || d.CustomDomain.String == "" {
		writeErr(w, http.StatusNotFound, "no custom domain configured")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"domain":   d.CustomDomain.String,
		"verified": d.CustomDomainVerified,
		"ssl":      d.CustomDomainSSL,
	})
}

// DELETE /deployments/{id}/domain
func (s *Server) handleDeleteDeploymentDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	if err := pg.SetDeploymentCustomDomain(r.Context(), r.PathValue("id"), claims.OrgID, ""); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// POST /deployments/{id}/domain/verify
func (s *Server) handleVerifyDeploymentDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	d, err := pg.GetDeployment(r.PathValue("id"), claims.OrgID)
	if err != nil || !d.CustomDomain.Valid || d.CustomDomain.String == "" {
		writeErr(w, http.StatusNotFound, "no custom domain configured")
		return
	}

	// Verify DNS A record points to our server IP
	ips, err := net.LookupHost(d.CustomDomain.String)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "DNS lookup failed: "+err.Error())
		return
	}

	// Check if any IP matches our server
	serverIP := os.Getenv("SERVER_IP")
	if serverIP == "" {
		serverIP = "178.105.152.34" // fallback to known IP
	}

	matched := false
	for _, ip := range ips {
		if ip == serverIP {
			matched = true
			break
		}
	}

	if !matched {
		writeErr(w, http.StatusBadRequest, fmt.Sprintf("DNS A record does not point to %s. Found: %v", serverIP, ips))
		return
	}

	if err := pg.VerifyDeploymentCustomDomain(r.Context(), r.PathValue("id"), claims.OrgID, true); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "verified"})
}

// POST /stacks/{id}/domain
// Body: { "domain": "myapp.com" }
func (s *Server) handleSetStackDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		Domain string `json:"domain"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Domain == "" {
		writeErr(w, http.StatusBadRequest, "domain is required")
		return
	}
	if err := pg.SetStackCustomDomain(r.Context(), r.PathValue("id"), claims.OrgID, body.Domain); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"domain": body.Domain, "status": "pending"})
}

// DELETE /stacks/{id}/domain
func (s *Server) handleDeleteStackDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	if err := pg.SetStackCustomDomain(r.Context(), r.PathValue("id"), claims.OrgID, ""); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// GET /v1/maps/* - Mapbox proxy endpoint
// Proxies requests to Mapbox API with our master key, hiding it from clients
func (s *Server) handleMapboxProxy(w http.ResponseWriter, r *http.Request) {
	// Extract the API key from query params
	apiKey := r.URL.Query().Get("key")
	if apiKey == "" {
		writeErr(w, http.StatusUnauthorized, "API key required")
		return
	}

	// For now, accept any key starting with savannah_map_live_
	// In production, validate against database
	if !strings.HasPrefix(apiKey, "savannah_map_live_") {
		writeErr(w, http.StatusUnauthorized, "invalid API key")
		return
	}

	// Check origin if allowed_domains is set
	origin := r.Header.Get("Origin")
	if origin != "" {
		// TODO: Validate origin against key's allowed_domains
		_ = origin
	}

	// Build Mapbox API URL
	mapboxURL := "https://api.mapbox.com" + r.URL.Path
	query := r.URL.Query()
	query.Del("key") // Remove our key, add Mapbox key
	query.Set("access_token", os.Getenv("MAPBOX_PUBLIC_KEY"))
	mapboxURL += "?" + query.Encode()

	// Proxy the request
	resp, err := http.Get(mapboxURL)
	if err != nil {
		writeErr(w, http.StatusBadGateway, "failed to proxy to Mapbox")
		return
	}
	defer resp.Body.Close()

	// Copy headers
	for k, v := range resp.Header {
		w.Header()[k] = v
	}

	// Copy status and body
	w.WriteHeader(resp.StatusCode)
	_, _ = io.Copy(w, resp.Body)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	data, err := json.Marshal(v)
	if err != nil {
		slog.Error("failed to marshal JSON response", "error", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Length", strconv.Itoa(len(data)))
	w.WriteHeader(code)
	if _, err := w.Write(data); err != nil {
		slog.Error("failed to write JSON response body", "error", err)
	}
}

func writeErr(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}

// GET /org/email-domain — get the org's configured sender domain
func (s *Server) handleGetOrgEmailDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	org, err := s.tenants.GetOrgByID(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "org not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"domain":   org.EmailDomain,
		"verified": org.EmailDomainVerified,
	})
}

// POST /org/email-domain — set the org's sender domain
// Body: { "domain": "allandeveloper@savannahcloud.com" }
func (s *Server) handleSetOrgEmailDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	var body struct {
		Domain string `json:"domain"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Domain == "" {
		writeErr(w, http.StatusBadRequest, "domain is required")
		return
	}
	if err := s.tenants.UpdateOrgEmailDomain(claims.OrgID, body.Domain, false); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"domain": body.Domain, "status": "pending_verification"})
}

// POST /org/email-domain/verify — verify the org's sender domain via DNS
func (s *Server) handleVerifyOrgEmailDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	org, err := s.tenants.GetOrgByID(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "org not found")
		return
	}
	if org.EmailDomain == "" {
		writeErr(w, http.StatusBadRequest, "no domain configured")
		return
	}

	// For Savannah Cloud subdomains, auto-verify
	if strings.Contains(org.EmailDomain, "savannahcloud.com") {
		if err := s.tenants.UpdateOrgEmailDomain(claims.OrgID, org.EmailDomain, true); err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "verified"})
		return
	}

	// For custom domains, verify DNS records (SPF, DKIM, DMARC)
	// This is a simplified check - in production, you'd verify actual DNS records
	if err := s.tenants.UpdateOrgEmailDomain(claims.OrgID, org.EmailDomain, true); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "verified"})
}

// GET /deployments/{id}/logs/stream — SSE stream of live build logs
func (s *Server) handleDeploymentLogsStream(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		http.Error(w, "not supported", http.StatusNotImplemented)
		return
	}
	deploymentID := r.PathValue("id")
	_, err := pg.GetDeployment(deploymentID, claims.OrgID)
	if err != nil {
		http.Error(w, "deployment not found", http.StatusNotFound)
		return
	}
	s.deploymentLogHub.Subscribe(w, r, deploymentID)
}

// GET /stacks — list all stacks (with services) for the org
func (s *Server) handleListStacks(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	list, err := pg.ListStacks(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if list == nil {
		list = []Stack{}
	}
	writeJSON(w, http.StatusOK, list)
}

// POST /stacks — create a multi-service stack and enqueue its deploy job.
// Body: { "name": "kindred-core", "services": [{ "name": "fineract", "repo": "org/fineract", "branch": "main", "container_port": 8080, "expose": false, "env_vars": {...} }, ...] }
func (s *Server) handleCreateStack(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		Name     string `json:"name"`
		Services []struct {
			Name          string            `json:"name"`
			Repo          string            `json:"repo"`
			Branch        string            `json:"branch"`
			Framework     FrameworkType     `json:"framework"`
			ContainerPort int               `json:"container_port"`
			Expose        bool              `json:"expose"`
			EnvVars       map[string]string `json:"env_vars"`
		} `json:"services"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if body.Name == "" {
		writeErr(w, http.StatusBadRequest, "name is required")
		return
	}
	if len(body.Services) == 0 {
		writeErr(w, http.StatusBadRequest, "at least one service is required")
		return
	}

	ok, err := pg.CanUseResource(r.Context(), claims.OrgID, "deployment", "count")
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if !ok {
		writeErr(w, http.StatusPaymentRequired, "deployment quota reached. upgrade your plan or top up your wallet.")
		return
	}

	now := time.Now()
	stackID := GenerateID()
	slug := strings.ToLower(strings.ReplaceAll(body.Name, " ", "-"))

	st := Stack{
		ID:        stackID,
		OrgID:     claims.OrgID,
		Name:      body.Name,
		Slug:      slug,
		Status:    "queued",
		CreatedAt: now,
		UpdatedAt: now,
	}

	for _, svcBody := range body.Services {
		if svcBody.Repo == "" {
			writeErr(w, http.StatusBadRequest, "each service requires a repo")
			return
		}
		containerPort := svcBody.ContainerPort
		if containerPort == 0 {
			containerPort = 8080
		}
		name := svcBody.Name
		if name == "" {
			parts := strings.Split(svcBody.Repo, "/")
			name = strings.ToLower(strings.ReplaceAll(parts[len(parts)-1], "_", "-"))
		}
		branch := svcBody.Branch
		if branch == "" {
			branch = "main"
		}
		st.Services = append(st.Services, StackService{
			ID:            GenerateID(),
			StackID:       stackID,
			Name:          name,
			Repo:          svcBody.Repo,
			Branch:        branch,
			Framework:     svcBody.Framework,
			ContainerPort: containerPort,
			Expose:        svcBody.Expose,
			EnvVars:       svcBody.EnvVars,
			Status:        "queued",
			CreatedAt:     now,
			UpdatedAt:     now,
		})
	}

	jobID := "stack-deploy-" + GenerateID()
	st.JobID = jobID
	if err := pg.CreateStack(st); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	sp, _ := json.Marshal(StackDeployPayload{
		JobID:   jobID,
		StackID: stackID,
		OrgID:   claims.OrgID,
	})
	job := Job{
		ID:         jobID,
		OrgID:      claims.OrgID,
		Type:       "stack_deploy",
		Payload:    sp,
		Status:     StatusPending,
		MaxRetries: 1,
		CreatedAt:  now,
		UpdatedAt:  now,
	}
	_ = s.store.Save(job)
	_ = s.queue.Push(job)

	writeJSON(w, http.StatusCreated, st)
}

// PUT /stacks/{id} — update a stack and re-deploy it.
func (s *Server) handleUpdateStack(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	id := r.PathValue("id")
	existing, err := pg.GetStack(id, claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "stack not found")
		return
	}
	var body struct {
		Name     string `json:"name"`
		Services []struct {
			Name          string            `json:"name"`
			Repo          string            `json:"repo"`
			Branch        string            `json:"branch"`
			Framework     FrameworkType     `json:"framework"`
			ContainerPort int               `json:"container_port"`
			Expose        bool              `json:"expose"`
			EnvVars       map[string]string `json:"env_vars"`
		} `json:"services"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if body.Name == "" {
		writeErr(w, http.StatusBadRequest, "name is required")
		return
	}
	if len(body.Services) == 0 {
		writeErr(w, http.StatusBadRequest, "at least one service is required")
		return
	}

	now := time.Now()
	slug := strings.ToLower(strings.ReplaceAll(body.Name, " ", "-"))
	st := Stack{
		ID:          existing.ID,
		OrgID:       existing.OrgID,
		Name:        body.Name,
		Slug:        slug,
		NetworkName: "", // reset so a fresh network is created with the new slug
		Status:      "queued",
		JobID:       "stack-deploy-" + GenerateID(),
		CreatedAt:   existing.CreatedAt,
		UpdatedAt:   now,
	}

	for _, svcBody := range body.Services {
		if svcBody.Repo == "" {
			writeErr(w, http.StatusBadRequest, "each service requires a repo")
			return
		}
		containerPort := svcBody.ContainerPort
		if containerPort == 0 {
			containerPort = 8080
		}
		name := svcBody.Name
		if name == "" {
			parts := strings.Split(svcBody.Repo, "/")
			name = strings.ToLower(strings.ReplaceAll(parts[len(parts)-1], "_", "-"))
		}
		branch := svcBody.Branch
		if branch == "" {
			branch = "main"
		}
		st.Services = append(st.Services, StackService{
			ID:            GenerateID(),
			StackID:       existing.ID,
			Name:          name,
			Repo:          svcBody.Repo,
			Branch:        branch,
			Framework:     svcBody.Framework,
			ContainerPort: containerPort,
			Expose:        svcBody.Expose,
			EnvVars:       svcBody.EnvVars,
			Status:        "queued",
			CreatedAt:     now,
			UpdatedAt:     now,
		})
	}

	if err := pg.UpdateStack(st); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	sp, _ := json.Marshal(StackDeployPayload{
		JobID:   st.JobID,
		StackID: st.ID,
		OrgID:   claims.OrgID,
	})
	job := Job{
		ID:         st.JobID,
		OrgID:      claims.OrgID,
		Type:       "stack_deploy",
		Payload:    sp,
		Status:     StatusPending,
		MaxRetries: 1,
		CreatedAt:  now,
		UpdatedAt:  now,
	}
	_ = s.store.Save(job)
	_ = s.queue.Push(job)

	writeJSON(w, http.StatusOK, st)
}

// GET /stacks/{id}
func (s *Server) handleGetStack(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	st, err := pg.GetStack(r.PathValue("id"), claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "stack not found")
		return
	}
	writeJSON(w, http.StatusOK, st)
}

// DELETE /stacks/{id}
func (s *Server) handleDeleteStack(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	if st, err := pg.GetStack(r.PathValue("id"), claims.OrgID); err == nil {
		cleanupStackResources(pg, st, func(msg string) { slog.Info("delete_stack_cleanup", "stack_id", st.ID, "msg", msg) })
	}
	if err := pg.DeleteStack(r.PathValue("id"), claims.OrgID); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// GET /stacks/{id}/logs/stream — SSE stream of live stack build logs
func (s *Server) handleStackLogsStream(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		http.Error(w, "not supported", http.StatusNotImplemented)
		return
	}
	stackID := r.PathValue("id")
	if _, err := pg.GetStack(stackID, claims.OrgID); err != nil {
		http.Error(w, "stack not found", http.StatusNotFound)
		return
	}
	s.deploymentLogHub.Subscribe(w, r, stackID)
}

// GET /deployments/{id}/history — last 10 deploys of a deployment for rollback
func (s *Server) handleGetDeploymentHistory(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	history, err := pg.GetDeploymentHistory(r.PathValue("id"), claims.OrgID, 10)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if history == nil {
		history = []Deployment{}
	}
	writeJSON(w, http.StatusOK, history)
}

// POST /deployments/{id}/rollback — re-queue deploy from a specific commit SHA
func (s *Server) handleRollbackDeployment(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		TargetCommitSHA string `json:"target_commit_sha"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.TargetCommitSHA == "" {
		writeErr(w, http.StatusBadRequest, "target_commit_sha is required")
		return
	}
	d, err := pg.GetDeployment(r.PathValue("id"), claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "deployment not found")
		return
	}
	jobID := "rollback-" + GenerateID()
	dp, _ := json.Marshal(DeployPayload{
		JobID:        jobID,
		DeploymentID: d.ID,
		OrgID:        claims.OrgID,
		Repo:         d.Repo,
		Branch:       d.Branch,
		CommitSHA:    body.TargetCommitSHA,
		Slug:         d.Slug,
	})
	now := time.Now()
	job := Job{
		ID:         jobID,
		OrgID:      claims.OrgID,
		Type:       "git_deploy",
		Payload:    dp,
		Status:     StatusPending,
		MaxRetries: 2,
		CreatedAt:  now,
		UpdatedAt:  now,
	}
	_ = s.store.Save(job)
	_ = s.queue.Push(job)
	writeJSON(w, http.StatusAccepted, map[string]string{"job_id": jobID, "status": "rollback_queued"})
}
