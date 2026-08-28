package taskqueue

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha512"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"
)

const paystackBase = "https://api.paystack.co"

// ---------------------------------------------------------------------------
// Plan definitions
// ---------------------------------------------------------------------------

type BillingPlan struct {
	ID            string         `json:"id"`
	Name          string         `json:"name"`
	Amount        int            `json:"amount"` // price in KES cents
	Currency      string         `json:"currency"`
	Interval      string         `json:"interval"`
	Features      []string       `json:"features"`
	Quotas        map[string]int `json:"quotas"`
	BandwidthGB   int            `json:"bandwidthGb"`
	CustomDomains int            `json:"customDomains"`
	BuildMinutes  int            `json:"buildMinutes"`
	Seats         int            `json:"seats"`
}

var billingPlans = []BillingPlan{
	{
		ID: "starter", Name: "Starter", Amount: 0, Currency: "KES", Interval: "monthly",
		Features:      []string{"Savannah badge", "3 deployments", "100 build minutes", "5 GB bandwidth", "1 seat", "Community support"},
		Quotas:        map[string]int{"build_minutes": 100, "bandwidth_gb": 5, "deployments": 3, "seats": 1, "custom_domains": 0, "sms_count": 0, "email_count": 100},
		BandwidthGB:   5,
		CustomDomains: 0,
		BuildMinutes:  100,
		Seats:         1,
	},
	{
		ID: "pro", Name: "Pro", Amount: 300000, Currency: "KES", Interval: "monthly",
		Features:      []string{"No Savannah badge", "20 deployments", "1,000 build minutes", "100 GB bandwidth", "3 seats", "3 custom domains", "Email support"},
		Quotas:        map[string]int{"build_minutes": 1000, "bandwidth_gb": 100, "deployments": 20, "seats": 3, "custom_domains": 3, "sms_count": 0, "email_count": 10000},
		BandwidthGB:   100,
		CustomDomains: 3,
		BuildMinutes:  1000,
		Seats:         3,
	},
	{
		ID: "scale", Name: "Scale", Amount: 950000, Currency: "KES", Interval: "monthly",
		Features:      []string{"No Savannah badge", "100 deployments", "5,000 build minutes", "1 TB bandwidth", "10 seats", "20 custom domains", "Priority support"},
		Quotas:        map[string]int{"build_minutes": 5000, "bandwidth_gb": 1024, "deployments": 100, "seats": 10, "custom_domains": 20, "sms_count": 0, "email_count": 100000},
		BandwidthGB:   1024,
		CustomDomains: 20,
		BuildMinutes:  5000,
		Seats:         10,
	},
}

func getPlan(id string) *BillingPlan {
	for i := range billingPlans {
		if billingPlans[i].ID == id {
			return &billingPlans[i]
		}
	}
	return nil
}

// ---------------------------------------------------------------------------
// Paystack HTTP client
// ---------------------------------------------------------------------------

type PaystackClient struct {
	secretKey string
	http      *http.Client
}

func NewPaystackClient() *PaystackClient {
	return &PaystackClient{
		secretKey: os.Getenv("PAYSTACK_SECRET_KEY"),
		http:      &http.Client{Timeout: 30 * time.Second},
	}
}

func (c *PaystackClient) available() bool { return c.secretKey != "" }

func (c *PaystackClient) do(method, path string, body interface{}) ([]byte, int, error) {
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req, err := http.NewRequest(method, paystackBase+path, &buf)
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Authorization", "Bearer "+c.secretKey)
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return b, resp.StatusCode, nil
}

type psInitResponse struct {
	Status bool `json:"status"`
	Data   struct {
		AuthorizationURL string `json:"authorization_url"`
		AccessCode       string `json:"access_code"`
		Reference        string `json:"reference"`
	} `json:"data"`
	Message string `json:"message"`
}

func (c *PaystackClient) InitializeTransaction(email string, amountKES int, reference, callbackURL, planID string) (*psInitResponse, error) {
	payload := map[string]interface{}{
		"email":        email,
		"amount":       amountKES * 100, // Paystack uses kobo/cents; KES has no subunit but API still multiplies by 100
		"currency":     "KES",
		"reference":    reference,
		"callback_url": callbackURL,
		"metadata": map[string]string{
			"plan_id": planID,
		},
	}
	b, status, err := c.do("POST", "/transaction/initialize", payload)
	if err != nil {
		return nil, err
	}
	if status >= 400 {
		return nil, fmt.Errorf("paystack initialize: status %d: %s", status, string(b))
	}
	var r psInitResponse
	return &r, json.Unmarshal(b, &r)
}

type psCustomer struct {
	Email        string `json:"email"`
	CustomerCode string `json:"customer_code"`
}

type psAuthorization struct {
	AuthorizationCode string `json:"authorization_code"`
	CardType          string `json:"card_type"`
	Last4             string `json:"last4"`
	ExpMonth          string `json:"exp_month"`
	ExpYear           string `json:"exp_year"`
}

type psVerifyResponse struct {
	Status bool `json:"status"`
	Data   struct {
		Status        string            `json:"status"`
		Reference     string            `json:"reference"`
		Amount        int               `json:"amount"`
		Currency      string            `json:"currency"`
		Customer      psCustomer        `json:"customer"`
		Authorization psAuthorization   `json:"authorization"`
		Metadata      map[string]string `json:"metadata"`
	} `json:"data"`
}

type psChargeResponse struct {
	Status  bool   `json:"status"`
	Message string `json:"message"`
	Data    struct {
		Status    string `json:"status"`
		Reference string `json:"reference"`
		Amount    int    `json:"amount"`
	} `json:"data"`
}

func (c *PaystackClient) VerifyTransaction(reference string) (*psVerifyResponse, error) {
	b, status, err := c.do("GET", "/transaction/verify/"+reference, nil)
	if err != nil {
		return nil, err
	}
	if status >= 400 {
		return nil, fmt.Errorf("paystack verify: status %d", status)
	}
	var r psVerifyResponse
	return &r, json.Unmarshal(b, &r)
}

func (c *PaystackClient) ChargeAuthorization(email, authorizationCode string, amountKES int) (*psChargeResponse, error) {
	payload := map[string]interface{}{
		"email":              email,
		"authorization_code": authorizationCode,
		"amount":             amountKES * 100,
		"currency":           "KES",
	}
	b, status, err := c.do("POST", "/transaction/charge_authorization", payload)
	if err != nil {
		return nil, err
	}
	if status >= 400 {
		return nil, fmt.Errorf("paystack charge: status %d: %s", status, string(b))
	}
	var r psChargeResponse
	return &r, json.Unmarshal(b, &r)
}

func verifyPaystackWebhookSig(secret, body string, sig string) bool {
	mac := hmac.New(sha512.New, []byte(secret))
	mac.Write([]byte(body))
	return hex.EncodeToString(mac.Sum(nil)) == sig
}

// ---------------------------------------------------------------------------
// Billing HTTP handlers
// ---------------------------------------------------------------------------

// GET /billing/plans  — public
func (s *Server) handleGetBillingPlans(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, billingPlans)
}

// GET /billing/subscription  — current org plan
func (s *Server) handleGetSubscription(w http.ResponseWriter, r *http.Request) {
	orgID, ok := dnsOrgID(r, w)
	if !ok {
		return
	}
	pg, _ := s.tenants.(*PostgresStore)
	sub, err := pg.GetSubscription(orgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if sub == nil {
		sub = &Subscription{OrgID: orgID, PlanID: "starter", Status: "active"}
	}
	plan, _ := pg.GetPlan(sub.PlanID)
	if plan == nil {
		plan = getPlan(sub.PlanID)
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"subscription": sub, "plan": plan})
}

// GET /billing  — full billing data including usage and invoices
func (s *Server) handleGetBilling(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	
	sub, err := pg.GetSubscription(claims.OrgID)
	if err != nil || sub == nil {
		sub = &Subscription{OrgID: claims.OrgID, PlanID: "starter", Status: "active"}
	}
	
	usage, err := pg.GetUsageStats(claims.OrgID)
	if err != nil {
		usage = UsageStats{}
	}
	
	// Get transactions for invoices
	txns, err := pg.ListTransactions(claims.OrgID)
	if err != nil {
		txns = []BillingTransaction{}
	}
	
	// Convert transactions to invoices format
	var invoices []map[string]interface{}
	for _, txn := range txns {
		invoices = append(invoices, map[string]interface{}{
			"id":         txn.ID,
			"period":     txn.CreatedAt.Format("2006-01"),
			"amount":     txn.Amount,
			"status":     txn.Status,
			"issuedAt":   txn.CreatedAt.Format(time.RFC3339),
		})
	}

	plan, _ := pg.GetPlan(sub.PlanID)
	if plan == nil {
		plan = getPlan(sub.PlanID)
	}
	planPrice := 0
	if plan != nil {
		planPrice = plan.Amount
	}

	renewalDate := time.Now().AddDate(0, 1, 0)
	if sub.PeriodEnd != (time.Time{}) {
		renewalDate = sub.PeriodEnd
	} else if sub.CurrentPeriodEnd != (time.Time{}) {
		renewalDate = sub.CurrentPeriodEnd
	}

	// Gather this month's usage by resource type
	now := time.Now()
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	periodEnd := periodStart.AddDate(0, 1, 0).Add(-time.Second)
	usageByType, _ := pg.GetUsageStatsByPeriod(r.Context(), claims.OrgID, periodStart, periodEnd)
	quota := func(k string, d int) int {
		if plan == nil || plan.Quotas == nil {
			return d
		}
		if v, ok := plan.Quotas[k]; ok {
			return v
		}
		return d
	}
	used := func(k string) float64 {
		if v, ok := usageByType[k]; ok {
			return v
		}
		return 0
	}

	// Generate spend series for the chart (last 30 days)
	var spendSeries []map[string]interface{}
	for i := 29; i >= 0; i-- {
		day := now.AddDate(0, 0, -i)
		spendSeries = append(spendSeries, map[string]interface{}{
			"label": day.Format("Jan 2"),
			"value": float64(used("build_minutes")) / 30, // Distribute evenly for now
		})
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

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"plan":              sub.PlanID,
		"plan_name":         func() string { if plan != nil { return plan.Name }; return "Starter" }(),
		"plan_price_cents":  planPrice,
		"wallet_cents":      sub.WalletCents,
		"seats":             quota("seats", 1),
		"renewalDate":       renewalDate,
		"planSeatPriceUsd":  planPrice,
		"planCompletionPct": 100,
		"savedThisMonthUsd": float64(usage.Done) * 0.5,
		"spendSeries":       spendSeries,
		"card":              card,
		"upcoming": []map[string]interface{}{
			{
				"id":     "upcoming-1",
				"label":  "Plan renewal",
				"detail": "Monthly subscription",
				"amount": planPrice,
				"dueAt":  renewalDate.Format(time.RFC3339),
			},
		},
		"transactions": []map[string]interface{}{},
		"usage": map[string]interface{}{
			"buildMinutes": map[string]interface{}{
				"used":     used("build_minutes"),
				"included": quota("build_minutes", 0),
			},
			"bandwidthGb": map[string]interface{}{
				"used":     used("bandwidth"),
				"included": quota("bandwidth_gb", 0),
			},
			"deployments": map[string]interface{}{
				"used":     used("deployment"),
				"included": quota("deployments", 0),
			},
			"emails": map[string]interface{}{
				"used":     used("email"),
				"included": quota("email_count", 0),
			},
			"sms": map[string]interface{}{
				"used":     used("sms"),
				"included": quota("sms_count", 0),
			},
		},
		"invoices": invoices,
	})
}

// POST /billing/initialize  — start Paystack checkout
// Body: { "plan_id": "pro" }
func (s *Server) handleInitializeBilling(w http.ResponseWriter, r *http.Request) {
	orgID, ok := dnsOrgID(r, w)
	if !ok {
		return
	}
	var body struct {
		PlanID string `json:"plan_id"`
		Email  string `json:"email"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.PlanID == "" {
		writeErr(w, http.StatusBadRequest, "plan_id required")
		return
	}

	pg, _ := s.tenants.(*PostgresStore)
	var plan *BillingPlan
	isCardSetup := body.PlanID == "card_setup"
	if isCardSetup {
		plan = &BillingPlan{ID: "card_setup", Name: "Card Setup", Amount: 100, Currency: "KES", Interval: "monthly"}
	} else {
		plan, _ = pg.GetPlan(body.PlanID)
		if plan == nil {
			plan = getPlan(body.PlanID)
		}
		if plan == nil {
			writeErr(w, http.StatusBadRequest, "unknown plan")
			return
		}
	}
	if plan.Amount == 0 {
		_ = pg.UpsertSubscription(Subscription{
			ID: GenerateID(), OrgID: orgID, PlanID: "starter", Status: "active",
			CreatedAt: time.Now(), UpdatedAt: time.Now(),
		})
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "plan": "starter"})
		return
	}
	if !s.paystack.available() {
		writeErr(w, http.StatusServiceUnavailable, "billing not configured")
		return
	}
	claims, _ := ClaimsFromCtx(r.Context())
	email := claims.UserID
	user, err := pg.GetUserByID(claims.UserID)
	if err == nil {
		email = user.Email
	}
	if body.Email != "" {
		email = body.Email
	}

	reference := "sc_" + GenerateID()
	callbackURL := os.Getenv("APP_URL") + "/billing/callback"

	// plan.Amount is in KES cents; Paystack expects KES (not cents) for its amount field
	amountKES := plan.Amount / 100

	_ = pg.CreateTransaction(BillingTransaction{
		ID: GenerateID(), OrgID: orgID, PlanID: body.PlanID,
		Amount: amountKES, Currency: "KES", Status: "pending",
		PSReference: reference, CreatedAt: time.Now(),
	})

	res, err := s.paystack.InitializeTransaction(email, amountKES, reference, callbackURL, body.PlanID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{
		"authorization_url": res.Data.AuthorizationURL,
		"reference":         reference,
	})
}

// GET /billing/callback?reference=xxx  — Paystack redirects here after payment
func (s *Server) handleBillingCallback(w http.ResponseWriter, r *http.Request) {
	reference := r.URL.Query().Get("reference")
	if reference == "" || !s.paystack.available() {
		http.Redirect(w, r, "https://console.savannahcloud.com/billing?status=error", http.StatusFound)
		return
	}
	res, err := s.paystack.VerifyTransaction(reference)
	if err != nil || res.Data.Status != "success" {
		http.Redirect(w, r, "https://console.savannahcloud.com/billing?status=failed", http.StatusFound)
		return
	}
	pg, _ := s.tenants.(*PostgresStore)
	tx, _ := pg.GetTransactionByReference(reference)
	if tx == nil {
		http.Redirect(w, r, "https://console.savannahcloud.com/billing?status=failed", http.StatusFound)
		return
	}

	_ = pg.UpdateTransactionStatus(reference, "success")

	// Card setup / save payment method: store authorization and add refund to wallet.
	if tx.PlanID == "card_setup" {
		settings, _ := pg.GetBillingSettings(r.Context(), tx.OrgID)
		if settings == nil {
			settings = &BillingSettings{ID: GenerateID(), OrgID: tx.OrgID, BillingModel: "subscription", PaymentMethod: "paystack"}
		}
		details := map[string]string{
			"authorization_code": res.Data.Authorization.AuthorizationCode,
			"card_brand":         res.Data.Authorization.CardType,
			"card_last4":         res.Data.Authorization.Last4,
			"card_expires":       res.Data.Authorization.ExpMonth + "/" + res.Data.Authorization.ExpYear,
			"customer_code":      res.Data.Customer.CustomerCode,
			"customer_email":     res.Data.Customer.Email,
		}
		b, _ := json.Marshal(details)
		settings.PaymentDetails = b
		_ = pg.UpdateBillingSettings(r.Context(), *settings)
		_ = pg.AddToWallet(r.Context(), tx.OrgID, tx.Amount*100, tx.PSReference)
	} else if tx.PlanID != "" {
		// Plan payment: credit the wallet with the full amount, then it is consumed by the monthly plan charge
		_ = pg.AddToWallet(r.Context(), tx.OrgID, tx.Amount*100, tx.PSReference)
	}

	now := time.Now()
	periodEnd := now.AddDate(0, 1, 0)
	_ = pg.UpsertSubscription(Subscription{
		ID:               GenerateID(),
		OrgID:            tx.OrgID,
		PlanID:           tx.PlanID,
		Status:           "active",
		PSCustomerCode:   res.Data.Customer.CustomerCode,
		PeriodStart:      now,
		PeriodEnd:        periodEnd,
		CurrentPeriodEnd: periodEnd,
		CreatedAt:        now,
		UpdatedAt:        now,
	})
	http.Redirect(w, r, "https://console.savannahcloud.com/billing?status=success", http.StatusFound)
}

// POST /billing/webhook  — Paystack sends events here
func (s *Server) handleBillingWebhook(w http.ResponseWriter, r *http.Request) {
	sig := r.Header.Get("X-Paystack-Signature")
	bodyBytes, err := io.ReadAll(r.Body)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	if s.paystack.available() && !verifyPaystackWebhookSig(s.paystack.secretKey, string(bodyBytes), sig) {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	var event struct {
		Event string          `json:"event"`
		Data  json.RawMessage `json:"data"`
	}
	if err := json.Unmarshal(bodyBytes, &event); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	pg, _ := s.tenants.(*PostgresStore)
	switch event.Event {
	case "charge.success":
		var d struct {
			Reference string `json:"reference"`
		}
		if json.Unmarshal(event.Data, &d) == nil && d.Reference != "" {
			_ = pg.UpdateTransactionStatus(d.Reference, "success")
			if tx, err := pg.GetTransactionByReference(d.Reference); err == nil && tx != nil {
				_ = pg.UpsertSubscription(Subscription{
					ID: GenerateID(), OrgID: tx.OrgID, PlanID: tx.PlanID, Status: "active",
					CurrentPeriodEnd: time.Now().AddDate(0, 1, 0),
					CreatedAt: time.Now(), UpdatedAt: time.Now(),
				})
			}
		}
	case "subscription.disable":
		var d struct {
			CustomerCode string `json:"customer_code"`
		}
		if json.Unmarshal(event.Data, &d) == nil {
			_ = pg.DisableSubscriptionByCustomer(d.CustomerCode)
		}
	}
	w.WriteHeader(http.StatusOK)
}

// GET /billing/transactions
func (s *Server) handleGetTransactions(w http.ResponseWriter, r *http.Request) {
	orgID, ok := dnsOrgID(r, w)
	if !ok {
		return
	}
	pg, _ := s.tenants.(*PostgresStore)
	txns, err := pg.ListTransactions(orgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, txns)
}

// GET /billing/usage - Get usage statistics for the current month
func (s *Server) handleGetUsage(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	
	now := time.Now()
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	periodEnd := periodStart.AddDate(0, 1, 0).Add(-time.Second)
	
	usage, err := pg.GetUsageStatsByPeriod(r.Context(), claims.OrgID, periodStart, periodEnd)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"period_start": periodStart,
		"period_end":   periodEnd,
		"usage":        usage,
	})
}

// GET /billing/invoices - Get all invoices for the organization
func (s *Server) handleGetInvoices(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	
	invoices, err := pg.ListInvoices(r.Context(), claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	
	writeJSON(w, http.StatusOK, invoices)
}

// GET /billing/invoices/:id - Get a specific invoice
func (s *Server) handleGetInvoice(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	invoiceID := r.URL.Query().Get("id")
	if invoiceID == "" {
		writeErr(w, http.StatusBadRequest, "invoice id required")
		return
	}
	
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	
	invoice, err := pg.GetInvoiceByID(r.Context(), invoiceID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "invoice not found")
		return
	}
	
	// Verify the invoice belongs to the user's org
	if invoice.OrgID != claims.OrgID {
		writeErr(w, http.StatusForbidden, "access denied")
		return
	}
	
	writeJSON(w, http.StatusOK, invoice)
}

// GET /billing/settings - Get billing settings
func (s *Server) handleGetBillingSettings(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	
	settings, err := pg.GetBillingSettings(r.Context(), claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	
	writeJSON(w, http.StatusOK, settings)
}

// PUT /billing/settings - Update billing settings
func (s *Server) handleUpdateBillingSettings(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	
	var settings BillingSettings
	if err := json.NewDecoder(r.Body).Decode(&settings); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request body")
		return
	}
	
	settings.OrgID = claims.OrgID
	if settings.ID == "" {
		settings.ID = GenerateID()
	}
	
	if err := pg.UpdateBillingSettings(r.Context(), settings); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	
	writeJSON(w, http.StatusOK, settings)
}

// POST /billing/invoices/generate - Manually trigger invoice generation for a specific month
func (s *Server) handleGenerateInvoice(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	
	var body struct {
		Year  int    `json:"year"`
		Month string `json:"month"` // "1", "2", etc.
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request body")
		return
	}
	
	if body.Year == 0 || body.Month == "" {
		now := time.Now()
		body.Year = now.Year()
		body.Month = now.AddDate(0, -1, 0).Format("1") // Previous month
	}
	
	month := time.Month(1)
	switch body.Month {
	case "1": month = time.January
	case "2": month = time.February
	case "3": month = time.March
	case "4": month = time.April
	case "5": month = time.May
	case "6": month = time.June
	case "7": month = time.July
	case "8": month = time.August
	case "9": month = time.September
	case "10": month = time.October
	case "11": month = time.November
	case "12": month = time.December
	default:
		writeErr(w, http.StatusBadRequest, "invalid month")
		return
	}
	
	invoice, err := pg.GenerateMonthlyInvoice(r.Context(), claims.OrgID, body.Year, month)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, invoice)
}

// POST /billing/charge  — charge a saved payment method for an invoice
// Body: { "invoice_id": "..." }
func (s *Server) handleChargeInvoice(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}

	var body struct {
		InvoiceID string `json:"invoice_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.InvoiceID == "" {
		writeErr(w, http.StatusBadRequest, "invoice_id required")
		return
	}

	settings, err := pg.GetBillingSettings(r.Context(), claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	var details map[string]string
	_ = json.Unmarshal(settings.PaymentDetails, &details)
	authCode := details["authorization_code"]
	email := details["customer_email"]
	if authCode == "" || email == "" {
		writeErr(w, http.StatusBadRequest, "no saved payment method")
		return
	}

	invoice, err := pg.GetInvoiceByID(r.Context(), body.InvoiceID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "invoice not found")
		return
	}
	if invoice.OrgID != claims.OrgID {
		writeErr(w, http.StatusForbidden, "access denied")
		return
	}
	if invoice.Status == "paid" {
		writeJSON(w, http.StatusOK, map[string]string{"status": "already_paid"})
		return
	}
	if !s.paystack.available() {
		writeErr(w, http.StatusServiceUnavailable, "billing not configured")
		return
	}

	amountKES := invoice.TotalCents / 100
	res, err := s.paystack.ChargeAuthorization(email, authCode, amountKES)
	if err != nil {
		writeErr(w, http.StatusBadGateway, "payment failed: "+err.Error())
		return
	}
	if res.Data.Status != "success" {
		writeErr(w, http.StatusBadGateway, "payment not successful: "+res.Message)
		return
	}

	if err := pg.UpdateInvoiceStatus(r.Context(), invoice.ID, "paid"); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	_ = pg.CreateTransaction(BillingTransaction{
		ID: GenerateID(), OrgID: claims.OrgID, PlanID: "card_charge",
		Amount: amountKES, Currency: "KES", Status: "success",
		PSReference: res.Data.Reference, CreatedAt: time.Now(),
	})
	writeJSON(w, http.StatusOK, map[string]string{"status": "paid", "reference": res.Data.Reference})
}

// GET /billing/wallet — current wallet and subscription summary
func (s *Server) handleGetWallet(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}

	sub, _ := pg.GetSubscription(claims.OrgID)
	if sub == nil {
		sub = &Subscription{OrgID: claims.OrgID, PlanID: "starter", Status: "active"}
	}

	plan, _ := pg.GetPlan(sub.PlanID)
	if plan == nil {
		plan = getPlan(sub.PlanID)
	}

	renewalDate := time.Now().AddDate(0, 1, 0)
	if !sub.PeriodEnd.IsZero() {
		renewalDate = sub.PeriodEnd
	} else if !sub.CurrentPeriodEnd.IsZero() {
		renewalDate = sub.CurrentPeriodEnd
	}

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"wallet_cents":    sub.WalletCents,
		"plan_id":         sub.PlanID,
		"plan_name":       func() string { if plan != nil { return plan.Name }; return "Starter" }(),
		"plan_price_cents": func() int { if plan != nil { return plan.Amount }; return 0 }(),
		"period_start":    sub.PeriodStart,
		"period_end":      renewalDate,
		"status":          sub.Status,
	})
}

// POST /billing/topup — initialize a Paystack top-up
// Body: { "amount_kes": 1000 }
func (s *Server) handleTopUp(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}

	var body struct {
		AmountKES int    `json:"amount_kes"`
		Email     string `json:"email"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.AmountKES < 1 {
		writeErr(w, http.StatusBadRequest, "amount_kes required")
		return
	}

	if !s.paystack.available() {
		writeErr(w, http.StatusServiceUnavailable, "billing not configured")
		return
	}

	user, _ := pg.GetUserByID(claims.UserID)
	email := user.Email
	if body.Email != "" {
		email = body.Email
	}

	reference := "sc_topup_" + GenerateID()
	callbackURL := os.Getenv("APP_URL") + "/billing/callback"

	_ = pg.CreateTransaction(BillingTransaction{
		ID: GenerateID(), OrgID: claims.OrgID, PlanID: "topup",
		Amount: body.AmountKES, Currency: "KES", Status: "pending",
		PSReference: reference, CreatedAt: time.Now(),
	})

	res, err := s.paystack.InitializeTransaction(email, body.AmountKES, reference, callbackURL, "topup")
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{
		"authorization_url": res.Data.AuthorizationURL,
		"reference":         reference,
	})
}

// POST /billing/auto-refill — set a target balance and top-up amount
// Body: { "target_cents": 500000, "top_up_cents": 100000 }
func (s *Server) handleSetAutoRefill(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}

	var body struct {
		TargetCents int `json:"target_cents"`
		TopUpCents  int `json:"top_up_cents"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request body")
		return
	}

	sub, _ := pg.GetSubscription(claims.OrgID)
	if sub == nil {
		sub = &Subscription{OrgID: claims.OrgID, PlanID: "starter", Status: "active"}
	}
	sub.AutoRefillCents = body.TopUpCents
	_ = pg.UpsertSubscription(*sub)

	// Persist target in billing_settings for reference
	settings, _ := pg.GetBillingSettings(r.Context(), claims.OrgID)
	if settings == nil {
		settings = &BillingSettings{ID: GenerateID(), OrgID: claims.OrgID, BillingModel: "subscription", PaymentMethod: "paystack"}
	}
	details := map[string]int{"auto_refill_target_cents": body.TargetCents, "auto_refill_top_up_cents": body.TopUpCents}
	b, _ := json.Marshal(details)
	settings.PaymentDetails = b
	_ = pg.UpdateBillingSettings(r.Context(), *settings)

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"auto_refill_cents": body.TopUpCents,
		"target_cents":      body.TargetCents,
	})
}
