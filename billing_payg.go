package taskqueue

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log/slog"
	"math"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/jung-kurt/gofpdf"
)

// Pricing constants (in KES cents)
const (
	DeploymentBaseCostCents    = 100  // 1 KES per deployment
	DeploymentPerMinuteCents   = 1    // 0.01 KES per build minute
	SMSPerMessageCents         = 50   // 0.50 KES per SMS
	EmailPerMessageCents       = 10   // 0.10 KES per email
	BandwidthPerMBCents        = 1    // 0.01 KES per MB
	StoragePerGBPerMonthCents  = 100  // 1 KES per GB per month
)

// UsageRecord represents a single usage event
type UsageRecord struct {
	ID            string    `json:"id"`
	OrgID         string    `json:"org_id"`
	ResourceType  string    `json:"resource_type"`
	ResourceID    string    `json:"resource_id"`
	Quantity      float64   `json:"quantity"`
	Unit          string    `json:"unit"`
	CostInCents   int       `json:"cost_in_cents"`
	PeriodStart   time.Time `json:"period_start"`
	PeriodEnd     time.Time `json:"period_end"`
	CreatedAt     time.Time `json:"created_at"`
}

// Invoice represents a monthly invoice
type Invoice struct {
	ID              string    `json:"id"`
	OrgID           string    `json:"org_id"`
	InvoiceNumber   string    `json:"invoice_number"`
	PeriodStart     time.Time `json:"period_start"`
	PeriodEnd       time.Time `json:"period_end"`
	SubtotalCents   int       `json:"subtotal_cents"`
	TaxCents        int       `json:"tax_cents"`
	TotalCents      int       `json:"total_cents"`
	Currency        string    `json:"currency"`
	Status          string    `json:"status"`
	DueDate         time.Time `json:"due_date"`
	PaidAt          time.Time `json:"paid_at"`
	PDFURL          string    `json:"pdf_url"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
	LineItems       []InvoiceLineItem `json:"line_items,omitempty"`
}

// InvoiceLineItem represents a line item on an invoice
type InvoiceLineItem struct {
	ID              string  `json:"id"`
	InvoiceID       string  `json:"invoice_id"`
	Description     string  `json:"description"`
	Quantity        float64 `json:"quantity"`
	UnitPriceCents  int     `json:"unit_price_cents"`
	TotalCents      int     `json:"total_cents"`
	ResourceType    string  `json:"resource_type"`
	ResourceID      string  `json:"resource_id"`
	CreatedAt       time.Time `json:"created_at"`
}

// BillingSettings represents organization billing preferences
type BillingSettings struct {
	ID                 string          `json:"id"`
	OrgID              string          `json:"org_id"`
	BillingModel       string          `json:"billing_model"`
	PaymentMethod      string          `json:"payment_method"`
	PaymentDetails     json.RawMessage `json:"payment_details"`
	CreditBalanceCents int             `json:"credit_balance_cents"`
	BillingEmail       string          `json:"billing_email"`
	CreatedAt          time.Time       `json:"created_at"`
	UpdatedAt          time.Time       `json:"updated_at"`
}

// TrackUsage records a usage event for billing and charges the wallet for any new overage
func (pg *PostgresStore) TrackUsage(ctx context.Context, orgID, resourceType, resourceID string, quantity float64, unit string) error {
	// Calculate cost based on resource type
	costInCents := calculateCost(resourceType, quantity, unit)
	
	// Get current month period
	now := time.Now()
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	periodEnd := periodStart.AddDate(0, 1, 0).Add(-time.Second)
	
	query := `
		INSERT INTO usage_records (id, org_id, resource_type, resource_id, quantity, unit, cost_in_cents, period_start, period_end, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
		ON CONFLICT DO NOTHING
	`
	
	_, err := pg.db.ExecContext(ctx, query,
		GenerateID(), orgID, resourceType, resourceID, quantity, unit, costInCents, periodStart, periodEnd)
	
	if err != nil {
		slog.Error("track_usage", "error", err, "org_id", orgID, "resource_type", resourceType)
		return err
	}
	
	slog.Info("usage_tracked", "org_id", orgID, "resource_type", resourceType, "quantity", quantity, "cost_cents", costInCents)
	
	// Charge wallet for any new overage above the plan quota
	if err := pg.RecordOverage(ctx, orgID, resourceType, unit, quantity); err != nil {
		slog.Error("record_overage", "error", err, "org_id", orgID, "resource_type", resourceType)
	}
	
	return nil
}

// quotaKeyForResource maps a tracked resource + unit to the matching plan quota key
func quotaKeyForResource(resourceType, unit string) string {
	if resourceType == "deployment" && unit == "minutes" {
		return "build_minutes"
	}
	if resourceType == "bandwidth" && unit == "gb" {
		return "bandwidth_gb"
	}
	if resourceType == "storage" && unit == "gb" {
		return "storage_gb"
	}
	if resourceType == "sms" {
		return "sms_count"
	}
	if resourceType == "email" {
		return "email_count"
	}
	return resourceType
}

// RecordOverage deducts from the org wallet for any new usage above the plan quota
func (pg *PostgresStore) RecordOverage(ctx context.Context, orgID, resourceType, unit string, quantity float64) error {
	sub, err := pg.GetSubscription(orgID)
	if err != nil || sub == nil {
		return err
	}
	plan, err := pg.GetPlan(sub.PlanID)
	if err != nil || plan == nil {
		return err
	}
	
	quotaKey := quotaKeyForResource(resourceType, unit)
	quota := 0
	if plan.Quotas != nil {
		quota = plan.Quotas[quotaKey]
	}
	
	now := time.Now()
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	periodEnd := periodStart.AddDate(0, 1, 0).Add(-time.Second)
	
	total, err := pg.GetUsageTotalForResource(ctx, orgID, resourceType, periodStart, periodEnd)
	if err != nil {
		return err
	}
	
	previousTotal := total - quantity
	newOverage := math.Max(0, total-float64(quota))
	previousOverage := math.Max(0, previousTotal-float64(quota))
	overage := newOverage - previousOverage
	
	if overage <= 0 {
		return nil
	}
	
	cost := calculateCost(resourceType, overage, unit)
	if cost <= 0 {
		return nil
	}
	
	ref := "overage_" + GenerateID()
	slog.Info("overage_charged", "org_id", orgID, "resource_type", resourceType, "overage", overage, "cost_cents", cost)
	return pg.DeductFromWallet(ctx, orgID, cost, ref, "overage")
}

// CanUseResource returns true when the org has not exceeded the plan quota for a resource
func (pg *PostgresStore) CanUseResource(ctx context.Context, orgID, resourceType, unit string) (bool, error) {
	if resourceType != "deployment" {
		// Non-deployment usage is always allowed and charged when over quota
		return true, nil
	}
	
	sub, err := pg.GetSubscription(orgID)
	if err != nil || sub == nil {
		return true, err
	}
	plan, err := pg.GetPlan(sub.PlanID)
	if err != nil || plan == nil {
		return true, err
	}
	
	quota := 0
	if plan.Quotas != nil {
		quota = plan.Quotas["deployments"]
	}
	
	now := time.Now()
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	periodEnd := periodStart.AddDate(0, 1, 0).Add(-time.Second)
	
	total, err := pg.GetUsageTotalForResource(ctx, orgID, "deployment", periodStart, periodEnd)
	if err != nil {
		return false, err
	}
	
	if sub.Status != "active" && sub.Status != "grace_period" {
		return false, nil
	}
	
	return total < float64(quota), nil
}

// ApplyMonthlyPlanCharge charges the plan fee from the wallet and advances the billing period
func (pg *PostgresStore) ApplyMonthlyPlanCharge(ctx context.Context, orgID string) error {
	sub, err := pg.GetSubscription(orgID)
	if err != nil {
		return err
	}
	if sub == nil {
		sub = &Subscription{OrgID: orgID, PlanID: "starter", Status: "active"}
	}
	
	plan, err := pg.GetPlan(sub.PlanID)
	if err != nil {
		return err
	}
	if plan == nil {
		plan = getPlan(sub.PlanID)
	}
	
	price := 0
	if plan != nil {
		price = plan.Amount
	}
	
	now := time.Now()
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	periodEnd := periodStart.AddDate(0, 1, 0).Add(-time.Second)
	
	if sub.WalletCents >= price {
		ref := "plan_" + GenerateID()
		if err := pg.DeductFromWallet(ctx, orgID, price, ref, sub.PlanID); err != nil {
			return err
		}
		sub.WalletCents -= price
		sub.Status = "active"
	} else {
		sub.Status = "grace_period"
		periodEnd = now.AddDate(0, 0, 7)
	}
	
	sub.PeriodStart = periodStart
	sub.PeriodEnd = periodEnd
	sub.CurrentPeriodEnd = periodEnd
	sub.UpdatedAt = now
	
	return pg.UpsertSubscription(*sub)
}

// PauseOrgIfDelinquent moves grace-period orgs to paused once their grace window expires
func (pg *PostgresStore) PauseOrgIfDelinquent(ctx context.Context) error {
	_, err := pg.db.ExecContext(ctx, `
		UPDATE org_subscriptions
		SET status = 'paused', updated_at = NOW()
		WHERE status = 'grace_period' AND period_end < NOW()`)
	return err
}

// calculateCost computes the cost in cents based on resource type and quantity
func calculateCost(resourceType string, quantity float64, unit string) int {
	switch resourceType {
	case "deployment":
		// Base cost + per-minute cost
		baseCost := DeploymentBaseCostCents
		if unit == "minutes" {
			return baseCost + int(math.Ceil(quantity * DeploymentPerMinuteCents))
		}
		return baseCost
	case "sms":
		return int(math.Ceil(quantity * SMSPerMessageCents))
	case "email":
		return int(math.Ceil(quantity * EmailPerMessageCents))
	case "bandwidth":
		if unit == "mb" {
			return int(math.Ceil(quantity * BandwidthPerMBCents))
		} else if unit == "gb" {
			return int(math.Ceil(quantity * 1024 * BandwidthPerMBCents))
		}
	case "storage":
		if unit == "gb" {
			return int(math.Ceil(quantity * StoragePerGBPerMonthCents))
		}
	}
	return 0
}

// GetUsageTotalForResource returns the total quantity used for a single resource type in a period.
func (pg *PostgresStore) GetUsageTotalForResource(ctx context.Context, orgID, resourceType string, periodStart, periodEnd time.Time) (float64, error) {
	var total sql.NullFloat64
	err := pg.db.QueryRowContext(ctx, `
		SELECT COALESCE(SUM(quantity), 0)
		FROM usage_records
		WHERE org_id = $1 AND resource_type = $2 AND period_start >= $3 AND period_end <= $4`,
		orgID, resourceType, periodStart, periodEnd,
	).Scan(&total)
	if err != nil {
		return 0, err
	}
	return total.Float64, nil
}

// GetUsageStatsByPeriod retrieves usage statistics for an organization in a period
func (pg *PostgresStore) GetUsageStatsByPeriod(ctx context.Context, orgID string, periodStart, periodEnd time.Time) (map[string]float64, error) {
	query := `
		SELECT resource_type, SUM(quantity) as total_quantity, SUM(cost_in_cents) as total_cost
		FROM usage_records
		WHERE org_id = $1 AND period_start >= $2 AND period_end <= $3
		GROUP BY resource_type
	`
	
	rows, err := pg.db.QueryContext(ctx, query, orgID, periodStart, periodEnd)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	
	stats := make(map[string]float64)
	for rows.Next() {
		var resourceType string
		var totalQuantity, totalCost float64
		if err := rows.Scan(&resourceType, &totalQuantity, &totalCost); err != nil {
			continue
		}
		stats[resourceType] = totalQuantity
	}
	
	return stats, nil
}

// GenerateMonthlyInvoice creates an invoice for an organization for a given month
func (pg *PostgresStore) GenerateMonthlyInvoice(ctx context.Context, orgID string, year int, month time.Month) (*Invoice, error) {
	// Calculate period
	periodStart := time.Date(year, month, 1, 0, 0, 0, 0, time.UTC)
	periodEnd := periodStart.AddDate(0, 1, 0).Add(-time.Second)
	
	// Check if invoice already exists
	var existingID string
	checkQuery := `SELECT id FROM invoices WHERE org_id = $1 AND period_start = $2 AND period_end = $3`
	err := pg.db.QueryRowContext(ctx, checkQuery, orgID, periodStart, periodEnd).Scan(&existingID)
	if err == nil {
		// Invoice already exists, fetch it
		return pg.GetInvoiceByID(ctx, existingID)
	}
	
	// Get usage records for the period
	usageQuery := `
		SELECT resource_type, resource_id, SUM(quantity) as total_quantity, unit, SUM(cost_in_cents) as total_cost
		FROM usage_records
		WHERE org_id = $1 AND period_start = $2 AND period_end = $3
		GROUP BY resource_type, resource_id, unit
		ORDER BY resource_type
	`
	
	rows, err := pg.db.QueryContext(ctx, usageQuery, orgID, periodStart, periodEnd)
	if err != nil {
		return nil, fmt.Errorf("query usage records: %w", err)
	}
	defer rows.Close()
	
	// Build line items
	var lineItems []InvoiceLineItem
	subtotalCents := 0
	
	for rows.Next() {
		var resourceType, resourceID, unit string
		var totalQuantity, totalCost float64
		
		if err := rows.Scan(&resourceType, &resourceID, &totalQuantity, &unit, &totalCost); err != nil {
			continue
		}
		
		costCents := int(totalCost)
		subtotalCents += costCents
		
		description := buildLineItemDescription(resourceType, totalQuantity, unit)
		
		lineItems = append(lineItems, InvoiceLineItem{
			ID:             GenerateID(),
			InvoiceID:      "", // Will be set after invoice creation
			Description:    description,
			Quantity:       totalQuantity,
			UnitPriceCents: costCents / int(math.Max(1, totalQuantity)),
			TotalCents:     costCents,
			ResourceType:   resourceType,
			ResourceID:     resourceID,
			CreatedAt:      time.Now(),
		})
	}
	
	if subtotalCents == 0 {
		return nil, fmt.Errorf("no usage found for period")
	}
	
	// Calculate tax (16% VAT in Kenya)
	taxCents := int(float64(subtotalCents) * 0.16)
	totalCents := subtotalCents + taxCents
	
	// Generate invoice number
	invoiceNumber := generateInvoiceNumber(orgID, year, month)
	
	// Set due date (14 days from now)
	dueDate := time.Now().AddDate(0, 0, 14)
	
	// Create invoice
	invoiceID := GenerateID()
	invoice := &Invoice{
		ID:            invoiceID,
		OrgID:         orgID,
		InvoiceNumber: invoiceNumber,
		PeriodStart:   periodStart,
		PeriodEnd:     periodEnd,
		SubtotalCents: subtotalCents,
		TaxCents:      taxCents,
		TotalCents:    totalCents,
		Currency:      "KES",
		Status:        "pending",
		DueDate:       dueDate,
		CreatedAt:     time.Now(),
		UpdatedAt:     time.Now(),
		LineItems:     lineItems,
	}
	
	// Insert invoice
	insertInvoiceQuery := `
		INSERT INTO invoices (id, org_id, invoice_number, period_start, period_end, subtotal_cents, tax_cents, total_cents, currency, status, due_date, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
	`
	
	_, err = pg.db.ExecContext(ctx, insertInvoiceQuery,
		invoice.ID, invoice.OrgID, invoice.InvoiceNumber, invoice.PeriodStart, invoice.PeriodEnd,
		invoice.SubtotalCents, invoice.TaxCents, invoice.TotalCents, invoice.Currency, invoice.Status, invoice.DueDate)
	if err != nil {
		return nil, fmt.Errorf("insert invoice: %w", err)
	}
	
	// Insert line items
	for i := range lineItems {
		lineItems[i].InvoiceID = invoiceID
		insertLineItemQuery := `
			INSERT INTO invoice_line_items (id, invoice_id, description, quantity, unit_price_cents, total_cents, resource_type, resource_id, created_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
		`
		
		_, err = pg.db.ExecContext(ctx, insertLineItemQuery,
			lineItems[i].ID, lineItems[i].InvoiceID, lineItems[i].Description,
			lineItems[i].Quantity, lineItems[i].UnitPriceCents, lineItems[i].TotalCents,
			lineItems[i].ResourceType, lineItems[i].ResourceID)
		if err != nil {
			slog.Error("insert_line_item", "error", err)
		}
	}
	
	slog.Info("invoice_generated", "invoice_id", invoiceID, "org_id", orgID, "amount_cents", totalCents)
	return invoice, nil
}

// buildLineItemDescription creates a human-readable description for a line item
func buildLineItemDescription(resourceType string, quantity float64, unit string) string {
	switch resourceType {
	case "deployment":
		return fmt.Sprintf("Deployments (%.0f units)", quantity)
	case "sms":
		return fmt.Sprintf("SMS Messages (%.0f messages)", quantity)
	case "email":
		return fmt.Sprintf("Email Messages (%.0f emails)", quantity)
	case "bandwidth":
		return fmt.Sprintf("Bandwidth Usage (%.2f %s)", quantity, unit)
	case "storage":
		return fmt.Sprintf("Storage (%.2f %s)", quantity, unit)
	default:
		return fmt.Sprintf("%s Usage (%.2f %s)", strings.Title(resourceType), quantity, unit)
	}
}

// generateInvoiceNumber creates a unique invoice number
func generateInvoiceNumber(orgID string, year int, month time.Month) string {
	// Format: INV-YYYYMM-ORGID_SHORT
	orgShort := orgID
	if len(orgID) > 8 {
		orgShort = orgID[:8]
	}
	return fmt.Sprintf("INV-%d%02d-%s", year, month, strings.ToUpper(orgShort))
}

// GetInvoiceByID retrieves an invoice by ID
func (pg *PostgresStore) GetInvoiceByID(ctx context.Context, invoiceID string) (*Invoice, error) {
	query := `
		SELECT id, org_id, invoice_number, period_start, period_end, subtotal_cents, tax_cents, total_cents, 
		       currency, status, due_date, paid_at, pdf_url, created_at, updated_at
		FROM invoices
		WHERE id = $1
	`
	
	var invoice Invoice
	err := pg.db.QueryRowContext(ctx, query, invoiceID).Scan(
		&invoice.ID, &invoice.OrgID, &invoice.InvoiceNumber, &invoice.PeriodStart, &invoice.PeriodEnd,
		&invoice.SubtotalCents, &invoice.TaxCents, &invoice.TotalCents, &invoice.Currency, &invoice.Status,
		&invoice.DueDate, &invoice.PaidAt, &invoice.PDFURL, &invoice.CreatedAt, &invoice.UpdatedAt,
	)
	
	if err != nil {
		return nil, err
	}
	
	// Fetch line items
	lineItemsQuery := `
		SELECT id, invoice_id, description, quantity, unit_price_cents, total_cents, resource_type, resource_id, created_at
		FROM invoice_line_items
		WHERE invoice_id = $1
		ORDER BY created_at
	`
	
	rows, err := pg.db.QueryContext(ctx, lineItemsQuery, invoiceID)
	if err != nil {
		return &invoice, nil
	}
	defer rows.Close()
	
	for rows.Next() {
		var item InvoiceLineItem
		if err := rows.Scan(&item.ID, &item.InvoiceID, &item.Description, &item.Quantity,
			&item.UnitPriceCents, &item.TotalCents, &item.ResourceType, &item.ResourceID, &item.CreatedAt); err != nil {
			continue
		}
		invoice.LineItems = append(invoice.LineItems, item)
	}
	
	return &invoice, nil
}

// ListInvoices retrieves all invoices for an organization
func (pg *PostgresStore) ListInvoices(ctx context.Context, orgID string) ([]Invoice, error) {
	query := `
		SELECT id, org_id, invoice_number, period_start, period_end, subtotal_cents, tax_cents, total_cents, 
		       currency, status, due_date, paid_at, pdf_url, created_at, updated_at
		FROM invoices
		WHERE org_id = $1
		ORDER BY period_start DESC
	`
	
	rows, err := pg.db.QueryContext(ctx, query, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	
	var invoices []Invoice
	for rows.Next() {
		var invoice Invoice
		if err := rows.Scan(&invoice.ID, &invoice.OrgID, &invoice.InvoiceNumber, &invoice.PeriodStart, &invoice.PeriodEnd,
			&invoice.SubtotalCents, &invoice.TaxCents, &invoice.TotalCents, &invoice.Currency, &invoice.Status,
			&invoice.DueDate, &invoice.PaidAt, &invoice.PDFURL, &invoice.CreatedAt, &invoice.UpdatedAt); err != nil {
			continue
		}
		invoices = append(invoices, invoice)
	}
	
	return invoices, nil
}

// UpdateInvoiceStatus updates the status of an invoice
func (pg *PostgresStore) UpdateInvoiceStatus(ctx context.Context, invoiceID, status string) error {
	query := `UPDATE invoices SET status = $1, updated_at = NOW() WHERE id = $2`
	_, err := pg.db.ExecContext(ctx, query, status, invoiceID)
	return err
}

// UpdateInvoicePDFURL updates the PDF URL for an invoice
func (pg *PostgresStore) UpdateInvoicePDFURL(ctx context.Context, invoiceID, pdfURL string) error {
	query := `UPDATE invoices SET pdf_url = $1, updated_at = NOW() WHERE id = $2`
	_, err := pg.db.ExecContext(ctx, query, pdfURL, invoiceID)
	return err
}

// GetBillingSettings retrieves billing settings for an organization
func (pg *PostgresStore) GetBillingSettings(ctx context.Context, orgID string) (*BillingSettings, error) {
	query := `
		SELECT id, org_id, billing_model, payment_method, payment_details, credit_balance_cents, billing_email, created_at, updated_at
		FROM billing_settings
		WHERE org_id = $1
	`
	
	var settings BillingSettings
	err := pg.db.QueryRowContext(ctx, query, orgID).Scan(
		&settings.ID, &settings.OrgID, &settings.BillingModel, &settings.PaymentMethod,
		&settings.PaymentDetails, &settings.CreditBalanceCents, &settings.BillingEmail,
		&settings.CreatedAt, &settings.UpdatedAt,
	)
	
	if err == sql.ErrNoRows {
		// Create default settings
		settings = BillingSettings{
			ID:                 GenerateID(),
			OrgID:              orgID,
			BillingModel:       "pay_as_you_go",
			PaymentMethod:      "paystack",
			CreditBalanceCents: 0,
			CreatedAt:          time.Now(),
			UpdatedAt:          time.Now(),
		}
		
		insertQuery := `
			INSERT INTO billing_settings (id, org_id, billing_model, payment_method, payment_details, credit_balance_cents, billing_email, created_at, updated_at)
			VALUES ($1, $2, $3, $4, '{}', $5, $6, NOW(), NOW())
		`
		_, err = pg.db.ExecContext(ctx, insertQuery, settings.ID, settings.OrgID, settings.BillingModel,
			settings.PaymentMethod, settings.CreditBalanceCents, settings.BillingEmail)
		if err != nil {
			return nil, err
		}
		return &settings, nil
	}
	
	if err != nil {
		return nil, err
	}
	
	return &settings, nil
}

// UpdateBillingSettings updates billing settings for an organization
func (pg *PostgresStore) UpdateBillingSettings(ctx context.Context, settings BillingSettings) error {
	query := `
		INSERT INTO billing_settings (id, org_id, billing_model, payment_method, payment_details, credit_balance_cents, billing_email, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
		ON CONFLICT (org_id) 
		DO UPDATE SET billing_model = EXCLUDED.billing_model, payment_method = EXCLUDED.payment_method, 
		            payment_details = EXCLUDED.payment_details, credit_balance_cents = EXCLUDED.credit_balance_cents,
		            billing_email = EXCLUDED.billing_email, updated_at = NOW()
	`
	
	_, err := pg.db.ExecContext(ctx, query, settings.ID, settings.OrgID, settings.BillingModel,
		settings.PaymentMethod, settings.PaymentDetails, settings.CreditBalanceCents, settings.BillingEmail)
	return err
}

// GenerateInvoicePDF creates a PDF file for an invoice
func GenerateInvoicePDF(invoice *Invoice, orgName, orgEmail string) (string, error) {
	pdf := gofpdf.New("P", "mm", "A4", "")
	pdf.AddPage()
	pdf.SetFont("Arial", "", 12)
	
	// Colors
	pdf.SetFillColor(240, 240, 240)
	
	// Header
	pdf.SetFillColor(51, 51, 51)
	pdf.Rect(0, 0, 210, 40, "F")
	pdf.SetFillColor(255, 255, 255)
	pdf.SetTextColor(255, 255, 255)
	pdf.SetFont("Arial", "B", 24)
	pdf.Cell(190, 20, "INVOICE")
	pdf.Ln(15)
	pdf.SetFont("Arial", "", 12)
	pdf.Cell(190, 10, invoice.InvoiceNumber)
	pdf.Ln(10)
	
	// Reset text color
	pdf.SetTextColor(0, 0, 0)
	
	// Company info
	pdf.SetX(10)
	pdf.SetY(50)
	pdf.SetFont("Arial", "B", 14)
	pdf.Cell(100, 10, "Savannah Cloud")
	pdf.Ln(8)
	pdf.SetFont("Arial", "", 10)
	pdf.Cell(100, 6, "Invoice for: "+orgName)
	pdf.Ln(6)
	pdf.Cell(100, 6, "Email: "+orgEmail)
	pdf.Ln(6)
	
	// Invoice details
	pdf.SetX(110)
	pdf.SetY(50)
	pdf.SetFont("Arial", "", 10)
	pdf.Cell(90, 6, "Invoice Date: "+invoice.CreatedAt.Format("2006-01-02"))
	pdf.Ln(6)
	pdf.Cell(90, 6, "Due Date: "+invoice.DueDate.Format("2006-01-02"))
	pdf.Ln(6)
	pdf.Cell(90, 6, "Period: "+invoice.PeriodStart.Format("2006-01-02")+" to "+invoice.PeriodEnd.Format("2006-01-02"))
	pdf.Ln(6)
	
	// Line items header
	pdf.SetY(80)
	pdf.SetFillColor(51, 51, 51)
	pdf.Rect(10, 80, 190, 10, "F")
	pdf.SetTextColor(255, 255, 255)
	pdf.SetFont("Arial", "B", 10)
	pdf.Cell(100, 10, "Description")
	pdf.Cell(30, 10, "Quantity")
	pdf.Cell(30, 10, "Unit Price")
	pdf.Cell(30, 10, "Total")
	pdf.Ln(10)
	
	// Line items
	pdf.SetTextColor(0, 0, 0)
	pdf.SetFillColor(245, 245, 245)
	y := 90
	for i, item := range invoice.LineItems {
		if i%2 == 0 {
			pdf.Rect(10, float64(y), 190, 8, "F")
		}
		pdf.SetY(float64(y))
		pdf.SetFont("Arial", "", 9)
		pdf.Cell(100, 8, item.Description)
		pdf.Cell(30, 8, fmt.Sprintf("%.2f", item.Quantity))
		pdf.Cell(30, 8, formatCents(item.UnitPriceCents))
		pdf.Cell(30, 8, formatCents(item.TotalCents))
		pdf.Ln(8)
		y += 8
	}
	
	// Totals
	y += 10
	pdf.SetY(float64(y))
	pdf.SetFont("Arial", "B", 10)
	pdf.Cell(130, 8, "")
	pdf.Cell(30, 8, "Subtotal:")
	pdf.Cell(30, 8, formatCents(invoice.SubtotalCents))
	pdf.Ln(8)
	pdf.Cell(130, 8, "")
	pdf.Cell(30, 8, "VAT (16%):")
	pdf.Cell(30, 8, formatCents(invoice.TaxCents))
	pdf.Ln(8)
	pdf.SetFillColor(51, 51, 51)
	pdf.SetTextColor(255, 255, 255)
	pdf.Rect(140, float64(y+16), 60, 10, "F")
	pdf.SetY(float64(y + 16))
	pdf.Cell(130, 10, "")
	pdf.Cell(30, 10, "Total:")
	pdf.Cell(30, 10, formatCents(invoice.TotalCents))
	pdf.Ln(10)
	
	// Footer
	pdf.SetTextColor(0, 0, 0)
	pdf.SetY(-30)
	pdf.SetFont("Arial", "I", 8)
	pdf.Cell(190, 6, "Thank you for your business!")
	pdf.Ln(6)
	pdf.Cell(190, 6, "Payment can be made via Paystack or bank transfer.")
	pdf.Ln(6)
	pdf.Cell(190, 6, "For questions, contact billing@savannahcloud.com")
	
	// Save to file
	invoicesDir := "/tmp/invoices"
	os.MkdirAll(invoicesDir, 0755)
	filename := filepath.Join(invoicesDir, invoice.InvoiceNumber+".pdf")
	err := pdf.OutputFileAndClose(filename)
	if err != nil {
		return "", err
	}
	
	return filename, nil
}

// formatCents formats cents as KES currency
func formatCents(cents int) string {
	return fmt.Sprintf("KES %.2f", float64(cents)/100)
}

// SendInvoiceEmail sends an invoice email with PDF attachment
func SendInvoiceEmail(invoice *Invoice, orgName, recipientEmail string) error {
	// Generate PDF
	pdfPath, err := GenerateInvoicePDF(invoice, orgName, recipientEmail)
	if err != nil {
		return fmt.Errorf("generate pdf: %w", err)
	}
	defer os.Remove(pdfPath)
	
	// Read PDF content
	pdfContent, err := os.ReadFile(pdfPath)
	if err != nil {
		return fmt.Errorf("read pdf: %w", err)
	}
	
	// Attach PDF to email (implementation depends on email service)
	_ = pdfContent // Will be used when implementing email attachment
	
	// Create email payload
	subject := fmt.Sprintf("Invoice %s for %s", invoice.InvoiceNumber, orgName)
	body := fmt.Sprintf(`
Dear %s,

Please find attached your invoice for the period %s to %s.

Invoice Details:
- Invoice Number: %s
- Period: %s to %s
- Total Amount: %s
- Due Date: %s

You can pay this invoice via Paystack using the link below:
%s

If you have any questions, please contact us at billing@savannahcloud.com.

Thank you for your business!
Savannah Cloud Team
`, orgName, invoice.PeriodStart.Format("2006-01-02"), invoice.PeriodEnd.Format("2006-01-02"),
		invoice.InvoiceNumber, invoice.PeriodStart.Format("2006-01-02"), invoice.PeriodEnd.Format("2006-01-02"),
		formatCents(invoice.TotalCents), invoice.DueDate.Format("2006-01-02"),
		os.Getenv("APP_URL")+"/billing/invoice/"+invoice.ID)
	
	// Send email using existing email handler
	emailPayload := EmailPayload{
		To:      recipientEmail,
		Subject: subject,
		Body:    body,
		HTML:    formatEmailAsHTML(orgName, invoice),
		From:    "billing@savannahcloud.com",
	}
	
	raw, _ := json.Marshal(emailPayload)
	if err := SendEmailHandler(raw); err != nil {
		return fmt.Errorf("send email: %w", err)
	}
	
	slog.Info("invoice_email_sent", "invoice_id", invoice.ID, "to", recipientEmail)
	return nil
}

// formatEmailAsHTML creates an HTML version of the invoice email
func formatEmailAsHTML(orgName string, invoice *Invoice) string {
	return fmt.Sprintf(`
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #333; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .invoice-details { background: white; padding: 15px; margin: 20px 0; border-radius: 5px; }
        .total { font-size: 18px; font-weight: bold; color: #333; }
        .button { display: inline-block; padding: 12px 24px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Invoice %s</h1>
        </div>
        <div class="content">
            <p>Dear %s,</p>
            <p>Please find your invoice details below for the period %s to %s.</p>
            
            <div class="invoice-details">
                <p><strong>Invoice Number:</strong> %s</p>
                <p><strong>Period:</strong> %s to %s</p>
                <p><strong>Subtotal:</strong> %s</p>
                <p><strong>VAT (16%%):</strong> %s</p>
                <p class="total"><strong>Total:</strong> %s</p>
                <p><strong>Due Date:</strong> %s</p>
            </div>
            
            <a href="%s/billing/invoice/%s" class="button">Pay Invoice Now</a>
            
            <p>If you have any questions, please contact us at billing@savannahcloud.com.</p>
            
            <p>Thank you for your business!</p>
            <p>Savannah Cloud Team</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 Savannah Cloud. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
`, invoice.InvoiceNumber, orgName, invoice.PeriodStart.Format("2006-01-02"), invoice.PeriodEnd.Format("2006-01-02"),
		invoice.InvoiceNumber, invoice.PeriodStart.Format("2006-01-02"), invoice.PeriodEnd.Format("2006-01-02"),
		formatCents(invoice.SubtotalCents), formatCents(invoice.TaxCents), formatCents(invoice.TotalCents),
		invoice.DueDate.Format("2006-01-02"), os.Getenv("APP_URL"), invoice.ID)
}

// RunMonthlyBilling generates and sends invoices for all organizations
func RunMonthlyBilling(pg *PostgresStore) error {
	ctx := context.Background()
	now := time.Now()
	year := now.Year()
	month := now.Month()
	
	// Get all organizations
	orgs, err := pg.ListOrgs(ctx)
	if err != nil {
		return fmt.Errorf("list orgs: %w", err)
	}
	
	for _, org := range orgs {
		// Generate invoice for previous month
		billingMonth := month - 1
		billingYear := year
		if billingMonth == 0 {
			billingMonth = 12
			billingYear = year - 1
		}
		
		invoice, err := pg.GenerateMonthlyInvoice(ctx, org.ID, billingYear, billingMonth)
		if err != nil {
			slog.Error("generate_invoice", "org_id", org.ID, "error", err)
			continue
		}
		
		// Get billing email
		settings, err := pg.GetBillingSettings(ctx, org.ID)
		if err != nil {
			slog.Error("get_billing_settings", "org_id", org.ID, "error", err)
			continue
		}
		
		billingEmail := settings.BillingEmail
		if billingEmail == "" {
			// Fall back to org admin email
			users, err := pg.GetUsersByOrg(ctx, org.ID)
			if err == nil && len(users) > 0 {
				billingEmail = users[0].Email
			} else {
				slog.Error("no_billing_email", "org_id", org.ID)
				continue
			}
		}
		
		// Send invoice email
		if err := SendInvoiceEmail(invoice, org.Name, billingEmail); err != nil {
			slog.Error("send_invoice_email", "invoice_id", invoice.ID, "error", err)
			continue
		}
		
		// Update invoice status
		if err := pg.UpdateInvoiceStatus(ctx, invoice.ID, "sent"); err != nil {
			slog.Error("update_invoice_status", "invoice_id", invoice.ID, "error", err)
		}

		// Attempt to charge the saved payment method.
		paystack := NewPaystackClient()
		var details map[string]string
		_ = json.Unmarshal(settings.PaymentDetails, &details)
		authCode := details["authorization_code"]
		email := details["customer_email"]
		if paystack.available() && authCode != "" && email != "" && invoice.TotalCents > 0 {
			amountKES := invoice.TotalCents / 100
			res, err := paystack.ChargeAuthorization(email, authCode, amountKES)
			if err == nil && res.Data.Status == "success" {
				_ = pg.UpdateInvoiceStatus(ctx, invoice.ID, "paid")
				_ = pg.CreateTransaction(BillingTransaction{
					ID: GenerateID(), OrgID: org.ID, PlanID: "card_charge",
					Amount: amountKES, Currency: "KES", Status: "success",
					PSReference: res.Data.Reference, CreatedAt: time.Now(),
				})
				slog.Info("invoice_paid", "invoice_id", invoice.ID, "reference", res.Data.Reference)
			} else {
				slog.Error("invoice_charge_failed", "invoice_id", invoice.ID, "error", err)
			}
		}

		slog.Info("monthly_billing_complete", "org_id", org.ID, "invoice_id", invoice.ID)
	}
	
	return nil
}
