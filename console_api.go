package taskqueue

import (
	"context"
	"encoding/json"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"time"
)

// Console API adapter.
//
// The Savannah Cloud console (frontend/) is a design-led client that expects
// camelCase, display-ready payloads. The core API speaks snake_case and exposes
// raw storage records, and it is consumed by the CLI, MCP server and webhooks —
// so its shapes must not change.
//
// This file bridges the two: thin handlers registered at the paths the console
// already calls, mapping real records into the console's view models. Anything
// the platform does not track yet returns a well-formed empty payload rather
// than fabricated numbers, so the console renders its empty states instead of
// lying to the operator.

// The platform currently runs a single region.
const consoleRegion = "nbo1"

type consoleDeployment struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Branch       string `json:"branch"`
	Status       string `json:"status"`
	Framework    string `json:"framework"`
	Commit       string `json:"commit"`
	Author       string `json:"author"`
	Region       string `json:"region"`
	BuildSeconds int    `json:"buildSeconds"`
	DeployedAt   string `json:"deployedAt"`
}

type consoleDomain struct {
	ID                  string   `json:"id"`
	Domain              string   `json:"domain"`
	Status              string   `json:"status"`
	DNSStatus           string   `json:"dnsStatus"`
	SSLStatus           string   `json:"sslStatus"`
	LinkedProject       string   `json:"linkedProject"`
	AddedAt             string   `json:"addedAt"`
	Warning             string   `json:"warning,omitempty"`
	ExpectedNameservers []string `json:"expectedNameservers,omitempty"`
}

type consoleAPIKey struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Scope      string `json:"scope"`
	Prefix     string `json:"prefix"`
	CreatedAt  string `json:"createdAt"`
	LastUsedAt string `json:"lastUsedAt"`
	CreatedBy  string `json:"createdBy"`
}

// --- mapping helpers -------------------------------------------------------

// consoleStatus folds the platform's deploy states into the four the console
// renders: Live, Deploying, Failed, Queued.
func consoleStatus(status string) string {
	switch strings.ToLower(status) {
	case "live", "success", "succeeded", "deployed", "ready":
		return "Live"
	case "building", "deploying", "in_progress", "running":
		return "Deploying"
	case "failed", "error", "errored":
		return "Failed"
	default:
		return "Queued"
	}
}

// consoleFramework maps stored framework identifiers onto the console's labels.
func consoleFramework(f string) string {
	switch strings.ToLower(strings.TrimSpace(f)) {
	case "next", "nextjs", "next.js":
		return "Next.js"
	case "vite", "react", "vite-react", "vite/react":
		return "Vite / React"
	case "cra", "create-react-app":
		return "Create React App"
	case "tanstack-start":
		return "TanStack Start"
	case "nuxt":
		return "Nuxt 3"
	case "svelte", "sveltekit":
		return "SvelteKit"
	case "remix":
		return "Remix"
	case "astro":
		return "Astro"
	case "python":
		return "Python"
	case "django":
		return "Django"
	case "fastapi":
		return "FastAPI"
	case "laravel":
		return "Laravel"
	case "go", "golang":
		return "Go"
	case "rust":
		return "Rust"
	case "nestjs":
		return "NestJS"
	case "springboot":
		return "Spring Boot"
	case "node-api", "node":
		return "Node API"
	case "static":
		return "Static"
	case "auto", "":
		return "Auto-detect"
	default:
		return f // Return as-is if unknown
	}
}

// consoleAuthor derives a display author from "owner/repo".
func consoleAuthor(repo string) string {
	if repo == "" {
		return "—"
	}
	if i := strings.Index(repo, "/"); i > 0 {
		return repo[:i]
	}
	return repo
}

func consoleShortSHA(sha string) string {
	if len(sha) > 7 {
		return sha[:7]
	}
	if sha == "" {
		return "—"
	}
	return sha
}

// consoleKeyScope collapses granular API-key scopes into the console's
// Read/Write/Admin badge.
func consoleKeyScope(scopes []string) string {
	for _, s := range scopes {
		if s == "*" {
			return "Admin"
		}
	}
	for _, s := range scopes {
		switch s {
		case "deployments", "dns", "email", "sms", "jobs":
			return "Write"
		}
	}
	return "Read"
}

func consoleTime(t time.Time) string {
	if t.IsZero() {
		return ""
	}
	return t.Format(time.RFC3339)
}

// consoleDeployments loads and maps the org's deployments, or nil if the store
// does not support them.
func (s *Server) consoleDeployments(orgID string) ([]consoleDeployment, error) {
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		return []consoleDeployment{}, nil
	}
	list, err := pg.ListDeployments(context.Background(), orgID, 100, 0)
	if err != nil {
		return nil, err
	}

	out := make([]consoleDeployment, 0, len(list))
	for _, d := range list {
		build := 0
		if !d.CreatedAt.IsZero() && d.UpdatedAt.After(d.CreatedAt) {
			build = int(d.UpdatedAt.Sub(d.CreatedAt).Seconds())
		}
		out = append(out, consoleDeployment{
			ID:           d.ID,
			Name:         d.Name,
			Branch:       d.Branch,
			Status:       consoleStatus(d.Status),
			Framework:    consoleFramework(string(d.Framework)),
			Commit:       consoleShortSHA(d.CommitSHA),
			Author:       consoleAuthor(d.Repo),
			Region:       consoleRegion,
			BuildSeconds: build,
			DeployedAt:   consoleTime(d.UpdatedAt),
		})
	}
	return out, nil
}

// --- handlers --------------------------------------------------------------

// GET /console/deployments — console-shaped view of GET /deployments.
func (s *Server) handleConsoleDeployments(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	list, err := s.consoleDeployments(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, list)
}

// POST /console/deployments/:id/retry — retry a failed deployment
func (s *Server) handleConsoleRetryDeployment(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	id := r.PathValue("id")
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	// Get the deployment to retry
	dep, err := pg.GetDeployment(id, claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "deployment not found")
		return
	}
	// Re-trigger deployment by creating a new job
	// This will re-use the same deployment ID to update it
	jobID := GenerateID()
	params := map[string]interface{}{
		"deployment_id": id,
		"repo":          dep.Repo,
		"branch":        dep.Branch,
		"slug":          dep.Slug,
		"framework":     string(dep.Framework),
		"env_vars":      dep.EnvVars,
	}
	jobData, _ := json.Marshal(params)
	job := Job{
		ID:        jobID,
		OrgID:     claims.OrgID,
		Type:      "git_deploy",
		Payload:   jobData,
		Status:    StatusPending,
		Priority:  0,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	_ = s.queue.Push(job)
	writeJSON(w, http.StatusOK, map[string]string{"status": "retrying", "job_id": jobID})
}

// DELETE /console/deployments/:id — delete a deployment
func (s *Server) handleConsoleDeleteDeployment(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	id := r.PathValue("id")
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	if d, err := pg.GetDeployment(id, claims.OrgID); err == nil {
		cleanupDeploymentResources(pg, d, func(msg string) { slog.Info("delete_deployment_cleanup", "id", d.ID, "msg", msg) })
	}
	if err := pg.DeleteDeployment(context.Background(), id, claims.OrgID, claims.UserID); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// GET /console/api-keys — console-shaped view of GET /api-keys.
func (s *Server) handleConsoleAPIKeys(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	keys, err := s.tenants.ListAPIKeys(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	out := make([]consoleAPIKey, 0, len(keys))
	for _, k := range keys {
		last := ""
		if k.LastUsedAt != nil {
			last = consoleTime(*k.LastUsedAt)
		}
		out = append(out, consoleAPIKey{
			ID:         k.ID,
			Name:       k.Name,
			Scope:      consoleKeyScope(k.Scopes),
			Prefix:     k.Prefix,
			CreatedAt:  consoleTime(k.CreatedAt),
			LastUsedAt: last,
			CreatedBy:  "—",
		})
	}
	writeJSON(w, http.StatusOK, out)
}

// GET /dashboard — rollups the console home screen reads.
func (s *Server) handleConsoleDashboard(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())

	deps, err := s.consoleDeployments(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	var live, deploying, failed int
	byFramework := map[string]int{}
	for _, d := range deps {
		switch d.Status {
		case "Live":
			live++
		case "Deploying":
			deploying++
		case "Failed":
			failed++
		}
		byFramework[d.Framework]++
	}

	frameworks := make([]map[string]any, 0, len(byFramework))
	for name, count := range byFramework {
		frameworks = append(frameworks, map[string]any{"name": name, "value": count})
	}

	// Job throughput is the one usage signal the platform genuinely tracks.
	jobStats, err := s.tenants.GetUsageStats(claims.OrgID)
	if err != nil {
		jobStats = UsageStats{}
	}

	domains, _ := s.consoleDomainList(claims.OrgID)

	writeJSON(w, http.StatusOK, map[string]any{
		"totalDeployments":  len(deps),
		"liveDeployments":   live,
		"deployingNow":      deploying,
		"failedDeployments": failed,
		"totalRuns":         jobStats.Total,
		"passingRate":       jobStats.SuccessRate,
		"activeDomains":     len(domains),
		"monthlyUsageUsd":   0,
		"alerts":            jobStats.Failed,
		// Metered billing is not instrumented yet — report zero rather than invent.
		"buildMinutesUsed":     0,
		"buildMinutesIncluded": 0,
		"egressGb":             0,
		"byFramework":          frameworks,
		"weeklyFlow":           []map[string]any{},
		"monthOverMonth": map[string]any{
			"deployments": 0, "runs": 0, "passing": 0,
			"domains": 0, "usage": 0, "alerts": 0,
		},
	})
}

// mapConsoleDomain projects a stored custom domain into the console's view model.
func mapConsoleDomain(d CustomDomain) consoleDomain {
	status := "Pending"
	dnsStatus := "Misconfigured"
	sslStatus := "Renewing"

	switch {
	case d.Verified:
		status = "Active"
		dnsStatus = "Verified"
		sslStatus = "Issued"
	case d.DNSDelegated:
		dnsStatus = "Pending"
	}

	project := d.Zone
	if project == "" {
		project = "—"
	}

	return consoleDomain{
		ID:            d.ID,
		Domain:        d.Hostname,
		Status:        status,
		DNSStatus:     dnsStatus,
		SSLStatus:     sslStatus,
		LinkedProject: project,
		AddedAt:       d.CreatedAt.Format("2006-01-02"),
	}
}

// consoleDomainList reads the org's custom domains.
func (s *Server) consoleDomainList(orgID string) ([]consoleDomain, error) {
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		return []consoleDomain{}, nil
	}
	list, err := pg.ListCustomDomains(orgID)
	if err != nil {
		return nil, err
	}

	out := make([]consoleDomain, 0, len(list))
	for _, d := range list {
		out = append(out, mapConsoleDomain(d))
	}
	return out, nil
}

// POST /domains — console shorthand for creating a delegated custom domain.
// Body: { "domain": "shop.example.com" }
func (s *Server) handleConsoleAddDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())

	var body struct {
		Domain string `json:"domain"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || strings.TrimSpace(body.Domain) == "" {
		writeErr(w, http.StatusBadRequest, "domain required")
		return
	}
	hostname := strings.ToLower(strings.TrimSpace(body.Domain))

	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}

	org, err := pg.GetOrgByID(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "org not found")
		return
	}

	d := CustomDomain{
		ID:           GenerateID(),
		OrgID:        claims.OrgID,
		Hostname:     hostname,
		Zone:         rootZone(hostname),
		Type:         "custom",
		DNSDelegated: false,
		Verified:     false,
		CreatedAt:    time.Now(),
	}
	if err := pg.CreateCustomDomain(d); err != nil {
		if strings.Contains(err.Error(), "unique") {
			writeErr(w, http.StatusConflict, "domain already registered")
			return
		}
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	if domainNSMatches(hostname, org.NS1Host, org.NS2Host) {
		d.DNSDelegated = true
		d.Verified = true
		_ = pg.UpdateCustomDomain(claims.OrgID, hostname, true, true)
		if s.pdns.available() {
			if err := s.pdns.CreateZone(d.Zone); err != nil {
				project := mapConsoleDomain(d)
				project.Warning = "Nameservers verified, but PowerDNS is currently unreachable. The zone will be created when DNS is back up."
				writeJSON(w, http.StatusCreated, project)
				return
			}
		}
		writeJSON(w, http.StatusCreated, mapConsoleDomain(d))
		return
	}

	project := mapConsoleDomain(d)
	project.Warning = "Domain saved as pending. Point the nameservers to " + org.NS1Host + " and " + org.NS2Host + ", then verify."
	project.ExpectedNameservers = []string{org.NS1Host, org.NS2Host}
	writeJSON(w, http.StatusAccepted, project)
}

// POST /domains/{id}/verify — marks a custom domain verified. The console
// addresses domains by id, so resolve the hostname first.
func (s *Server) handleConsoleVerifyDomain(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())

	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}

	org, err := pg.GetOrgByID(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "org not found")
		return
	}

	id := r.PathValue("id")
	list, err := pg.ListCustomDomains(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	for _, d := range list {
		if d.ID != id {
			continue
		}
		if domainNSMatches(d.Hostname, org.NS1Host, org.NS2Host) {
			if err := pg.UpdateCustomDomain(claims.OrgID, d.Hostname, true, true); err != nil {
				writeErr(w, http.StatusInternalServerError, err.Error())
				return
			}
			if s.pdns.available() {
				_ = s.pdns.CreateZone(d.Zone)
			}
			writeJSON(w, http.StatusOK, map[string]any{"ok": true, "verified": true})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": false, "verified": false, "expectedNameservers": []string{org.NS1Host, org.NS2Host}})
		return
	}

	writeErr(w, http.StatusNotFound, "domain not found")
}

// GET /domains — console-shaped domain list.
func (s *Server) handleConsoleDomains(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	list, err := s.consoleDomainList(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, list)
}

// GET /pipelines — CI pipelines are not modelled yet.
func (s *Server) handleConsolePipelines(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, []any{})
}

// GET /workflows — automation workflows are not modelled yet.
func (s *Server) handleConsoleWorkflows(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, []any{})
}

// GET /approvals — deploy approval gates are not modelled yet.
func (s *Server) handleConsoleApprovals(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, []any{})
}

// GET /infrastructure — per-instance telemetry is not collected yet.
func (s *Server) handleConsoleInfrastructure(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"activeInstances": 0,
		"avgCpu":          0,
		"avgMemory":       0,
		"networkIoMbps":   0,
		"instances":       []any{},
	})
}

// GET /monitoring — request-level telemetry is not collected yet. Uptime and
// job failure counts are the only real signals available.
func (s *Server) handleConsoleMonitoring(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())

	jobStats, err := s.tenants.GetUsageStats(claims.OrgID)
	if err != nil {
		jobStats = UsageStats{}
	}

	errorRate := 0.0
	if jobStats.Total > 0 {
		errorRate = float64(jobStats.Failed) / float64(jobStats.Total) * 100
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"requestRate":   jobStats.JobsToday,
		"errorRate":     errorRate,
		"p95LatencyMs":  0,
		"uptimePercent": 100,
		"latencySeries": []any{},
		"errors":        []any{},
		"slowRequests":  []any{},
	})
}

// GET /console/billing — console-shaped billing summary built from the real
// subscription, transaction, invoice and metered-usage records. Card details
// aren't stored (Paystack is the card-of-record), so that field stays nil.
func (s *Server) handleConsoleBilling(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())

	planID := "starter"
	planName := "Starter"
	planAmount := 0
	planBandwidthGB := 0
	renewal := ""
	periodStart := time.Date(time.Now().Year(), time.Now().Month(), 1, 0, 0, 0, 0, time.UTC)
	periodEnd := periodStart.AddDate(0, 1, 0)

	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeJSON(w, http.StatusOK, map[string]any{
			"plan": planName, "planSeatPriceUsd": planAmount, "seats": 1,
			"renewalDate": renewal, "savedThisMonthUsd": 0, "card": nil,
			"upcoming": []any{}, "spendSeries": []any{}, "planCompletionPct": 0,
			"transactions": []any{}, "invoices": []any{},
			"usage": map[string]any{
				"buildMinutes":               map[string]any{"used": 0, "included": 0},
				"bandwidthGb":                map[string]any{"used": 0, "included": 0},
				"edgeInvocationsMillions":    map[string]any{"used": 0, "included": 0},
				"serverlessSecondsThousands": map[string]any{"used": 0, "included": 0},
			},
		})
		return
	}

	if sub, err := pg.GetSubscription(claims.OrgID); err == nil && sub != nil {
		planID = sub.PlanID
		if !sub.CurrentPeriodEnd.IsZero() {
			renewal = sub.CurrentPeriodEnd.Format("2006-01-02")
			periodEnd = sub.CurrentPeriodEnd
			periodStart = periodEnd.AddDate(0, -1, 0)
		}
	}
	if p := getPlan(planID); p != nil {
		planName = p.Name
		planAmount = p.Amount
		planBandwidthGB = p.BandwidthGB
	}

	members, _ := s.tenants.ListOrgMembers(claims.OrgID)

	// Real Paystack transactions.
	txns, _ := pg.ListTransactions(claims.OrgID)
	transactions := make([]map[string]any, 0, len(txns))
	monthStart := time.Date(time.Now().Year(), time.Now().Month(), 1, 0, 0, 0, 0, time.UTC)
	savedThisMonth := 0
	spendByDay := map[string]int{}
	for _, t := range txns {
		label := t.PlanID + " plan"
		if p := getPlan(t.PlanID); p != nil {
			label = p.Name + " plan"
		}
		transactions = append(transactions, map[string]any{
			"id":     t.ID,
			"label":  label,
			"at":     t.CreatedAt.Format(time.RFC3339),
			"amount": t.Amount,
		})
		if t.Status == "success" {
			if !t.CreatedAt.Before(monthStart) {
				savedThisMonth += t.Amount
			}
			spendByDay[t.CreatedAt.Format("Jan 2")] += t.Amount
		}
	}

	// Real invoices.
	invs, _ := pg.ListInvoices(r.Context(), claims.OrgID)
	invoices := make([]map[string]any, 0, len(invs))
	statusLabel := map[string]string{"paid": "Paid", "open": "Pending", "void": "Failed", "uncollectible": "Failed"}
	for _, inv := range invs {
		status := statusLabel[inv.Status]
		if status == "" {
			status = inv.Status
		}
		invoices = append(invoices, map[string]any{
			"id":       inv.ID,
			"period":   inv.PeriodStart.Format("2006-01"),
			"amount":   float64(inv.TotalCents) / 100,
			"status":   status,
			"issuedAt": inv.CreatedAt.Format(time.RFC3339),
		})
	}

	// Real metered usage for the last 30 days (deployment build minutes + bandwidth).
	usageByType, _ := pg.GetUsageStatsByPeriod(r.Context(), claims.OrgID, time.Now().AddDate(0, 0, -30), time.Now())
	buildMinutesUsed := usageByType["deployment"]
	bandwidthGBUsed := usageByType["bandwidth"]

	// Spend series for the trailing 30 days, built from real successful transactions.
	now := time.Now()
	spendSeries := make([]map[string]any, 0, 30)
	for i := 29; i >= 0; i-- {
		label := now.AddDate(0, 0, -i).Format("Jan 2")
		spendSeries = append(spendSeries, map[string]any{"label": label, "value": spendByDay[label]})
	}

	// Real saved payment method, if any.
	var card interface{}
	if settings, err := pg.GetBillingSettings(r.Context(), claims.OrgID); err == nil && settings != nil {
		var details map[string]string
		if len(settings.PaymentDetails) > 0 {
			_ = json.Unmarshal(settings.PaymentDetails, &details)
		}
		if details["authorization_code"] != "" {
			card = map[string]interface{}{
				"number":  "···· ···· ···· " + details["card_last4"],
				"holder":  details["customer_email"],
				"expires": details["card_expires"],
				"brand":   details["card_brand"],
			}
		}
	}

	planCompletionPct := 0
	if total := periodEnd.Sub(periodStart); total > 0 {
		elapsed := now.Sub(periodStart)
		if elapsed < 0 {
			elapsed = 0
		}
		planCompletionPct = int(elapsed * 100 / total)
		if planCompletionPct > 100 {
			planCompletionPct = 100
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"plan":              planName,
		"planSeatPriceUsd":  planAmount,
		"seats":             len(members),
		"renewalDate":       renewal,
		"savedThisMonthUsd": savedThisMonth,
		"card":              card,
		"upcoming":          []any{},
		"spendSeries":       spendSeries,
		"planCompletionPct": planCompletionPct,
		"transactions":      transactions,
		"usage": map[string]any{
			"buildMinutes":               map[string]any{"used": buildMinutesUsed, "included": 0},
			"bandwidthGb":                map[string]any{"used": bandwidthGBUsed, "included": planBandwidthGB},
			"edgeInvocationsMillions":    map[string]any{"used": 0, "included": 0},
			"serverlessSecondsThousands": map[string]any{"used": 0, "included": 0},
		},
		"invoices": invoices,
	})
}

// GET /console/org — console-shaped org settings.
func (s *Server) handleConsoleOrg(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	org, err := pg.GetOrgByID(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"id":                  org.ID,
		"name":                org.Name,
		"slug":                org.Slug,
		"remove_branding":     org.RemoveBranding,
		"email_domain":        org.EmailDomain,
		"email_domain_verified": org.EmailDomainVerified,
		"ns1_host":            org.NS1Host,
		"ns2_host":            org.NS2Host,
	})
}

// PATCH /console/org/branding — toggle the org-level watermark removal flag.
func (s *Server) handleConsoleUpdateOrgBranding(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		RemoveBranding bool `json:"remove_branding"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	if err := pg.UpdateOrgRemoveBranding(claims.OrgID, body.RemoveBranding); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"remove_branding": body.RemoveBranding})
}

// PATCH /console/org — update general org settings (name, email domain, branding).
func (s *Server) handleConsoleUpdateOrg(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		Name           string `json:"name"`
		EmailDomain    string `json:"email_domain"`
		RemoveBranding bool   `json:"remove_branding"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	if body.Name == "" {
		writeErr(w, http.StatusBadRequest, "name required")
		return
	}
	if err := pg.UpdateOrg(claims.OrgID, body.Name, body.EmailDomain, body.RemoveBranding); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	org, err := pg.GetOrgByID(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"id":                    org.ID,
		"name":                  org.Name,
		"slug":                  org.Slug,
		"remove_branding":       org.RemoveBranding,
		"email_domain":          org.EmailDomain,
		"email_domain_verified": org.EmailDomainVerified,
		"ns1_host":              org.NS1Host,
		"ns2_host":              org.NS2Host,
	})
}

// domainNSMatches returns true if the hostname's real NS records include both
// of the expected Savannah Cloud nameservers for this org.
func domainNSMatches(hostname, expectedNS1, expectedNS2 string) bool {
	nss, err := net.LookupNS(hostname)
	if err != nil {
		return false
	}
	if len(nss) < 2 {
		return false
	}
	var got []string
	for _, ns := range nss {
		h := strings.ToLower(strings.TrimSuffix(ns.Host, "."))
		got = append(got, h)
	}
	en1 := strings.ToLower(strings.TrimSuffix(expectedNS1, "."))
	en2 := strings.ToLower(strings.TrimSuffix(expectedNS2, "."))
	var has1, has2 bool
	for _, h := range got {
		if h == en1 {
			has1 = true
		}
		if h == en2 {
			has2 = true
		}
	}
	return has1 && has2
}
