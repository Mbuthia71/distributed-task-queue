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

// checkAndRunBilling charges monthly plan fees at the start of the period and pauses delinquent orgs
func (bs *BillingScheduler) checkAndRunBilling() {
	now := time.Now()
	ctx := context.Background()

	if err := bs.pg.PauseOrgIfDelinquent(ctx); err != nil {
		slog.Error("pause_org_if_delinquent", "error", err)
	}

	// Charge the monthly plan fee on the first day of every month
	if now.Day() == 1 && now.Hour() == 0 {
		slog.Info("running_monthly_plan_charges", "month", now.Month(), "year", now.Year())
		orgs, err := bs.pg.ListOrgs(ctx)
		if err != nil {
			slog.Error("list_orgs_for_billing", "error", err)
			return
		}
		for _, org := range orgs {
			if err := bs.pg.ApplyMonthlyPlanCharge(ctx, org.ID); err != nil {
				slog.Error("apply_monthly_plan_charge", "org_id", org.ID, "error", err)
			}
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
