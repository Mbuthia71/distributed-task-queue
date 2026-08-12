package taskqueue

import (
	"context"
	"log/slog"
	"time"
)

// BillingScheduler handles automated monthly billing
type BillingScheduler struct {
	pg       *PostgresStore
	interval time.Duration
	stopChan chan struct{}
}

// NewBillingScheduler creates a new billing scheduler
func NewBillingScheduler(pg *PostgresStore) *BillingScheduler {
	return &BillingScheduler{
		pg:       pg,
		interval: 1 * time.Hour, // Check every hour
		stopChan: make(chan struct{}),
	}
}

// Start begins the billing scheduler
func (bs *BillingScheduler) Start() {
	slog.Info("billing_scheduler_started")
	
	go func() {
		ticker := time.NewTicker(bs.interval)
		defer ticker.Stop()
		
		for {
			select {
			case <-ticker.C:
				bs.checkAndRunBilling()
			case <-bs.stopChan:
				slog.Info("billing_scheduler_stopped")
				return
			}
		}
	}()
}

// Stop stops the billing scheduler
func (bs *BillingScheduler) Stop() {
	close(bs.stopChan)
}

// checkAndRunBilling checks if it's time to run monthly billing
func (bs *BillingScheduler) checkAndRunBilling() {
	now := time.Now()
	
	// Check if it's the first day of the month (run billing for previous month)
	if now.Day() == 1 && now.Hour() == 0 {
		slog.Info("running_monthly_billing", "month", now.Month()-1, "year", now.Year())
		
		// Calculate previous month
		prevMonth := now.Month() - 1
		prevYear := now.Year()
		if prevMonth == 0 {
			prevMonth = 12
			prevYear = now.Year() - 1
		}
		
		// Run billing for previous month
		if err := RunMonthlyBilling(bs.pg); err != nil {
			slog.Error("monthly_billing_failed", "error", err)
		}
	}
}

// RunBillingForMonth manually triggers billing for a specific month
func (bs *BillingScheduler) RunBillingForMonth(year int, month time.Month) error {
	slog.Info("manual_billing_trigger", "year", year, "month", month)
	return RunMonthlyBillingForMonth(bs.pg, year, month)
}

// RunMonthlyBillingForMonth runs billing for a specific month for all organizations
func RunMonthlyBillingForMonth(pg *PostgresStore, year int, month time.Month) error {
	ctx := context.Background()
	
	// Get all organizations
	orgs, err := pg.ListOrgs(ctx)
	if err != nil {
		return err
	}
	
	for _, org := range orgs {
		invoice, err := pg.GenerateMonthlyInvoice(ctx, org.ID, year, month)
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
		
		slog.Info("billing_complete", "org_id", org.ID, "invoice_id", invoice.ID)
	}
	
	return nil
}
