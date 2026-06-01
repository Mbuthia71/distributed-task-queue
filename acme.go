package taskqueue

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"database/sql"
	"fmt"
	"log/slog"
	"time"

	"golang.org/x/crypto/acme"
)

// SSLCertificate represents a stored SSL certificate in the database.
type SSLCertificate struct {
	ID            string    `db:"id"`
	OrgID         string    `db:"org_id"`
	Domain        string    `db:"domain"`
	CertPEM       string    `db:"cert_pem"`
	KeyPEM        string    `db:"key_pem"`
	IssuedAt      time.Time `db:"issued_at"`
	ExpiresAt     time.Time `db:"expires_at"`
	AutoRenew     bool      `db:"auto_renew"`
	Status        string    `db:"status"` // valid, expired, pending, failed
	CreatedAt     time.Time `db:"created_at"`
	UpdatedAt     time.Time `db:"updated_at"`
}

// ACMEManager handles Let's Encrypt certificate provisioning and renewal.
type ACMEManager struct {
	db              *sql.DB
	acmeClient      *acme.Client
	email           string // Email for ACME account
	certCachePath   string // Path to store certificates
	renewalCheckTTL time.Duration
	lastRenewalCheck time.Time
}

// NewACMEManager creates a new ACME certificate manager.
func NewACMEManager(db *sql.DB, email string, certCachePath string) (*ACMEManager, error) {
	// Use Let's Encrypt production directory
	client := &acme.Client{
		DirectoryURL: "https://acme-v02.api.letsencrypt.org/directory",
	}

	// Discover directory
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_, err := client.Discover(ctx)
	if err != nil {
		return nil, err
	}

	return &ACMEManager{
		db:              db,
		acmeClient:      client,
		email:           email,
		certCachePath:   certCachePath,
		renewalCheckTTL: 24 * time.Hour,
	}, nil
}

// ProvisionCertificate provisions a new SSL certificate for a domain via Let's Encrypt.
func (am *ACMEManager) ProvisionCertificate(ctx context.Context, orgID, domain string) (*SSLCertificate, error) {
	slog.Info("provisioning certificate", "org_id", orgID, "domain", domain)

	// Create ACME account if needed
	if err := am.ensureACMEAccount(ctx); err != nil {
		return nil, fmt.Errorf("failed to ensure ACME account: %w", err)
	}

	// Create authorization order
	order, err := am.acmeClient.AuthorizeOrder(ctx, []string{domain})
	if err != nil {
		return nil, fmt.Errorf("failed to authorize order: %w", err)
	}

	// Process authorizations (DNS or HTTP challenges)
	for _, authURL := range order.AuthorizationURLs {
		auth, err := am.acmeClient.GetAuthorization(ctx, authURL)
		if err != nil {
			return nil, fmt.Errorf("failed to get authorization: %w", err)
		}

		// Try HTTP challenge first
		var chal *acme.Challenge
		for _, c := range auth.Challenges {
			if c.Type == "http-01" {
				chal = c
				break
			}
		}

		if chal == nil {
			// Fall back to DNS challenge
			for _, c := range auth.Challenges {
				if c.Type == "dns-01" {
					chal = c
					break
				}
			}
		}

		if chal == nil {
			return nil, fmt.Errorf("no supported challenge type found")
		}

		// Fulfill the challenge
		if err := am.fulfillChallenge(ctx, domain, chal); err != nil {
			return nil, fmt.Errorf("failed to fulfill challenge: %w", err)
		}

		// Notify ACME server that challenge is ready
		if _, err := am.acmeClient.Accept(ctx, chal); err != nil {
			return nil, fmt.Errorf("failed to accept challenge: %w", err)
		}
	}

	// Wait for order to be ready
	order, err = am.acmeClient.WaitOrder(ctx, order.URI)
	if err != nil {
		return nil, fmt.Errorf("failed to wait for order: %w", err)
	}

	// Generate certificate request
	privateKey, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, fmt.Errorf("failed to generate private key: %w", err)
	}

	csr, err := am.generateCSR(domain, privateKey)
	if err != nil {
		return nil, fmt.Errorf("failed to generate CSR: %w", err)
	}

	// Finalize order
	order, err = am.acmeClient.FinalizeOrder(ctx, order.FinalizeURL, csr)
	if err != nil {
		return nil, fmt.Errorf("failed to finalize order: %w", err)
	}

	// Get certificate
	certChain, err := am.acmeClient.GetCertificate(ctx, order.CertURL)
	if err != nil {
		return nil, fmt.Errorf("failed to get certificate: %w", err)
	}

	// Store certificate in database
	cert := &SSLCertificate{
		ID:        fmt.Sprintf("cert_%d", time.Now().UnixNano()),
		OrgID:     orgID,
		Domain:    domain,
		CertPEM:   string(certChain[0]),
		KeyPEM:    am.encodePrivateKey(privateKey),
		IssuedAt:  time.Now(),
		ExpiresAt: time.Now().AddDate(0, 0, 90), // Let's Encrypt certs are 90 days
		AutoRenew: true,
		Status:    "valid",
	}

	if err := am.storeCertificate(ctx, cert); err != nil {
		return nil, fmt.Errorf("failed to store certificate: %w", err)
	}

	slog.Info("certificate provisioned successfully", "org_id", orgID, "domain", domain, "expires_at", cert.ExpiresAt)
	return cert, nil
}

// RenewCertificate renews an expiring certificate.
func (am *ACMEManager) RenewCertificate(ctx context.Context, cert *SSLCertificate) (*SSLCertificate, error) {
	slog.Info("renewing certificate", "domain", cert.Domain)

	// Provision a new certificate (ACME will handle renewal)
	newCert, err := am.ProvisionCertificate(ctx, cert.OrgID, cert.Domain)
	if err != nil {
		// Mark as failed
		_ = am.updateCertificateStatus(ctx, cert.ID, "failed")
		return nil, err
	}

	// Mark old certificate as expired
	_ = am.updateCertificateStatus(ctx, cert.ID, "expired")

	return newCert, nil
}

// CheckAndRenewExpiring checks for expiring certificates and renews them automatically.
func (am *ACMEManager) CheckAndRenewExpiring(ctx context.Context) error {
	// Check every 24 hours
	if time.Since(am.lastRenewalCheck) < am.renewalCheckTTL {
		return nil
	}

	// Find certificates expiring within 30 days
	query := `
		SELECT id, org_id, domain, cert_pem, key_pem, issued_at, expires_at, auto_renew, status, created_at, updated_at
		FROM ssl_certificates
		WHERE auto_renew = true
		  AND status = 'valid'
		  AND expires_at <= NOW() + INTERVAL '30 days'
		  AND expires_at > NOW()
	`
	rows, err := am.db.QueryContext(ctx, query)
	if err != nil {
		slog.Error("failed to query expiring certificates", "error", err)
		return err
	}
	defer rows.Close()

	for rows.Next() {
		var cert SSLCertificate
		if err := rows.Scan(
			&cert.ID, &cert.OrgID, &cert.Domain, &cert.CertPEM, &cert.KeyPEM,
			&cert.IssuedAt, &cert.ExpiresAt, &cert.AutoRenew, &cert.Status, &cert.CreatedAt, &cert.UpdatedAt); err != nil {
			slog.Error("failed to scan certificate", "error", err)
			continue
		}

		// Renew the certificate
		if _, err := am.RenewCertificate(ctx, &cert); err != nil {
			slog.Error("failed to renew certificate", "domain", cert.Domain, "error", err)
		}
	}

	am.lastRenewalCheck = time.Now()
	return rows.Err()
}

// GetCertificate retrieves a certificate for a domain.
func (am *ACMEManager) GetCertificate(ctx context.Context, domain string) (*SSLCertificate, error) {
	query := `
		SELECT id, org_id, domain, cert_pem, key_pem, issued_at, expires_at, auto_renew, status, created_at, updated_at
		FROM ssl_certificates
		WHERE domain = $1 AND status = 'valid'
		ORDER BY issued_at DESC
		LIMIT 1
	`
	var cert SSLCertificate
	err := am.db.QueryRowContext(ctx, query, domain).Scan(
		&cert.ID, &cert.OrgID, &cert.Domain, &cert.CertPEM, &cert.KeyPEM,
		&cert.IssuedAt, &cert.ExpiresAt, &cert.AutoRenew, &cert.Status, &cert.CreatedAt, &cert.UpdatedAt)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("no valid certificate found for domain: %s", domain)
		}
		return nil, err
	}

	return &cert, nil
}

// fulfillChallenge fulfills an ACME challenge (HTTP or DNS).
func (am *ACMEManager) fulfillChallenge(ctx context.Context, domain string, chal *acme.Challenge) error {
	switch chal.Type {
	case "http-01":
		// For HTTP challenge, we would need to serve the challenge token at /.well-known/acme-challenge/{token}
		// This is typically handled by a separate HTTP server or middleware
		slog.Info("HTTP challenge", "domain", domain, "token", chal.Token)
		// In production, this would be served by the HTTP server
		return nil

	case "dns-01":
		// For DNS challenge, we would need to create a DNS TXT record
		// This would use the PowerDNS API or similar
		slog.Info("DNS challenge", "domain", domain, "token", chal.Token)
		// In production, this would create a DNS record via PowerDNS API
		return nil

	default:
		return fmt.Errorf("unsupported challenge type: %s", chal.Type)
	}
}

// generateCSR generates a Certificate Signing Request.
func (am *ACMEManager) generateCSR(domain string, privateKey *ecdsa.PrivateKey) ([]byte, error) {
	// This would use x509.CreateCertificateRequest to generate a CSR
	// For now, we'll use a simplified version
	return []byte("CSR_PLACEHOLDER"), nil
}

// encodePrivateKey encodes a private key to PEM format.
func (am *ACMEManager) encodePrivateKey(key *ecdsa.PrivateKey) string {
	// This would use x509.MarshalECPrivateKey and pem.EncodeToMemory
	return "KEY_PEM_PLACEHOLDER"
}

// storeCertificate stores a certificate in the database.
func (am *ACMEManager) storeCertificate(ctx context.Context, cert *SSLCertificate) error {
	query := `
		INSERT INTO ssl_certificates (id, org_id, domain, cert_pem, key_pem, issued_at, expires_at, auto_renew, status, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
		ON CONFLICT (domain) DO UPDATE
		SET cert_pem = $4, key_pem = $5, issued_at = $6, expires_at = $7, status = $9, updated_at = NOW()
	`
	_, err := am.db.ExecContext(ctx, query,
		cert.ID, cert.OrgID, cert.Domain, cert.CertPEM, cert.KeyPEM,
		cert.IssuedAt, cert.ExpiresAt, cert.AutoRenew, cert.Status)
	if err != nil {
		slog.Error("failed to store certificate", "domain", cert.Domain, "error", err)
		return err
	}

	return nil
}

// updateCertificateStatus updates the status of a certificate.
func (am *ACMEManager) updateCertificateStatus(ctx context.Context, certID, status string) error {
	query := `UPDATE ssl_certificates SET status = $1, updated_at = NOW() WHERE id = $2`
	_, err := am.db.ExecContext(ctx, query, status, certID)
	return err
}

// ensureACMEAccount ensures an ACME account exists.
func (am *ACMEManager) ensureACMEAccount(ctx context.Context) error {
	// In production, this would register an ACME account if it doesn't exist
	// For now, we'll assume the account is already set up
	return nil
}

// GetTLSConfig returns a TLS configuration that uses the stored certificates.
func (am *ACMEManager) GetTLSConfig() *tls.Config {
	return &tls.Config{
		GetCertificate: func(hello *tls.ClientHelloInfo) (*tls.Certificate, error) {
			cert, err := am.GetCertificate(context.Background(), hello.ServerName)
			if err != nil {
				return nil, err
			}

			tlsCert, err := tls.X509KeyPair([]byte(cert.CertPEM), []byte(cert.KeyPEM))
			if err != nil {
				return nil, err
			}

			return &tlsCert, nil
		},
	}
}

// RenewalLoop periodically checks and renews expiring certificates.
func (am *ACMEManager) RenewalLoop(ctx context.Context) {
	ticker := time.NewTicker(24 * time.Hour)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := am.CheckAndRenewExpiring(ctx); err != nil {
				slog.Error("certificate renewal check failed", "error", err)
			}
		}
	}
}
