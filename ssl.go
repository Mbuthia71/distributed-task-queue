package taskqueue

import (
	"fmt"
	"os/exec"
	"strings"
	"time"
)

// SSLManager handles SSL/TLS certificate automation using Let's Encrypt
type SSLManager struct {
	email string // Email for Let's Encrypt registration
}

// NewSSLManager creates a new SSL manager
func NewSSLManager(email string) *SSLManager {
	return &SSLManager{email: email}
}

// ObtainCertificate obtains a new SSL certificate for a domain using certbot
func (sm *SSLManager) ObtainCertificate(domain string) error {
	// Check if certbot is installed
	_, err := exec.LookPath("certbot")
	if err != nil {
		return fmt.Errorf("certbot not found: %w", err)
	}

	// Use certbot to obtain certificate in standalone mode
	// This requires the domain to be pointing to the server
	cmd := exec.Command("certbot", "certonly", "--standalone",
		"--non-interactive",
		"--agree-tos",
		"--email", sm.email,
		"-d", domain)
	
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("certbot failed: %w, output: %s", err, string(output))
	}

	return nil
}

// RenewCertificate renews an existing SSL certificate
func (sm *SSLManager) RenewCertificate(domain string) error {
	cmd := exec.Command("certbot", "renew",
		"--non-interactive",
		"--cert-name", domain)
	
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("certbot renew failed: %w, output: %s", err, string(output))
	}

	return nil
}

// RenewAllCertificates renews all certificates that are due for renewal
func (sm *SSLManager) RenewAllCertificates() error {
	cmd := exec.Command("certbot", "renew", "--non-interactive")
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("certbot renew all failed: %w, output: %s", err, string(output))
	}
	return nil
}

// CheckCertificateStatus checks if a certificate exists and is valid
func (sm *SSLManager) CheckCertificateStatus(domain string) (bool, time.Time, error) {
	// Check if certificate file exists
	certPath := fmt.Sprintf("/etc/letsencrypt/live/%s/fullchain.pem", domain)
	cmd := exec.Command("test", "-f", certPath)
	err := cmd.Run()
	if err != nil {
		return false, time.Time{}, nil // Certificate doesn't exist
	}

	// Get certificate expiration date
	cmd = exec.Command("openssl", "x509", "-enddate", "-noout", "-in", certPath)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return false, time.Time{}, fmt.Errorf("failed to read certificate: %w", err)
	}

	// Parse expiration date from output: "notAfter=..."
	outputStr := string(output)
	if !strings.Contains(outputStr, "notAfter=") {
		return false, time.Time{}, fmt.Errorf("invalid certificate output")
	}

	dateStr := strings.TrimPrefix(outputStr, "notAfter=")
	dateStr = strings.TrimSpace(dateStr)
	
	// Parse the date (format: "May 15 12:00:00 2024 GMT")
	expiryDate, err := time.Parse("Jan 2 15:04:05 2006 MST", dateStr)
	if err != nil {
		return false, time.Time{}, fmt.Errorf("failed to parse expiry date: %w", err)
	}

	// Check if certificate is still valid (more than 30 days from expiry)
	validUntil := expiryDate.Add(-30 * 24 * time.Hour)
	isValid := time.Now().Before(validUntil)

	return isValid, expiryDate, nil
}

// ConfigureNginxSSL configures nginx to use SSL for a domain.
// If staticRoot is provided, it serves static files from that directory; otherwise it proxies to port.
// If apiPort > 0, an /api/ route is also configured.
func (sm *SSLManager) ConfigureNginxSSL(domain string, port int, apiPort int, staticRoot string) error {
	certPath := fmt.Sprintf("/etc/letsencrypt/live/%s/fullchain.pem", domain)
	keyPath := fmt.Sprintf("/etc/letsencrypt/live/%s/privkey.pem", domain)

	var locationBlock string
	if staticRoot != "" {
		locationBlock = fmt.Sprintf(`
    location / {
        root %s;
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "public, max-age=0, must-revalidate";
    }`, staticRoot)
	} else {
		locationBlock = fmt.Sprintf(`
    location / {
        proxy_pass http://127.0.0.1:%d;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }`, port)
	}

	apiBlock := ""
	if apiPort > 0 {
		apiBlock = fmt.Sprintf(`
    location /api/ {
        proxy_pass http://127.0.0.1:%d/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }`, apiPort)
	}

	nginxConfig := fmt.Sprintf(`
server {
    listen 443 ssl http2;
    server_name %s;

    ssl_certificate %s;
    ssl_certificate_key %s;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
%s%s
}
`, domain, certPath, keyPath, locationBlock, apiBlock)

	configPath := fmt.Sprintf("/etc/nginx/sites-available/%s-ssl.conf", domain)
	enabledPath := fmt.Sprintf("/etc/nginx/sites-enabled/%s-ssl.conf", domain)

	// These must run against the host: nginx lives on the host, not in the app
	// container. Running `nginx -t` locally always failed with
	// "executable file not found in $PATH", leaving custom domains unrouted.
	// writeHostNginxConfig also avoids the quoting corruption that
	// `echo '<config>'` caused whenever the config contained a single quote.
	if err := writeHostNginxConfig(configPath, nginxConfig); err != nil {
		return fmt.Errorf("failed to write nginx config: %w", err)
	}
	if err := symlinkHostNginxConfig(configPath, enabledPath); err != nil {
		return fmt.Errorf("failed to enable nginx site: %w", err)
	}
	if err := hostNginxReload(); err != nil {
		return fmt.Errorf("failed to reload nginx for %s: %w", domain, err)
	}

	return nil
}

// removeHostNginxVhost deletes every nginx config file associated with host
// from the HOST filesystem (not this container's — /etc/nginx isn't mounted
// into the app container, same reason the rest of this file uses a helper
// container). Covers both naming conventions used by this codebase:
// "{host}.conf" (configureNginxReverseProxy, for *.savannahcloud.com hosts)
// and "{host}-ssl.conf" (ConfigureNginxSSL, for custom domains). Safe to call
// even if some of these files never existed — this is exactly the cleanup
// that was missing from deployment/stack deletion, leaving orphaned vhosts
// that 502 forever once their container is gone.
func removeHostNginxVhost(hosts ...string) {
	if len(hosts) == 0 {
		return
	}
	var rmArgs []string
	for _, h := range hosts {
		if h == "" {
			continue
		}
		rmArgs = append(rmArgs,
			fmt.Sprintf("/etc/nginx/sites-enabled/%s.conf", h),
			fmt.Sprintf("/etc/nginx/sites-available/%s.conf", h),
			fmt.Sprintf("/etc/nginx/sites-enabled/%s-ssl.conf", h),
			fmt.Sprintf("/etc/nginx/sites-available/%s-ssl.conf", h),
		)
	}
	if len(rmArgs) == 0 {
		return
	}
	cmd := "rm -f " + strings.Join(rmArgs, " ")
	_, _ = runCapture("", "docker", "run", "--rm", "-v", "/etc/nginx:/etc/nginx", "alpine", "sh", "-c", cmd)
}

// RemoveSSL removes SSL configuration for a domain
func (sm *SSLManager) RemoveSSL(domain string) error {
	// Remove the nginx SSL config from the host, not from this container.
	_, _ = runCapture("", "docker", "run", "--rm", "-v", "/etc/nginx:/etc/nginx", "alpine", "sh", "-c",
		fmt.Sprintf("rm -f /etc/nginx/sites-enabled/%s-ssl.conf /etc/nginx/sites-available/%s-ssl.conf", domain, domain))

	// Reload nginx on the host
	_ = hostNginxReload()

	// Revoke certificate (optional)
	cmd := exec.Command("certbot", "delete", "--cert-name", domain, "--non-interactive")
	_, _ = cmd.CombinedOutput()

	return nil
}

// StartAutoRenewal starts a background goroutine to automatically renew certificates
func (sm *SSLManager) StartAutoRenewal(checkInterval time.Duration) {
	ticker := time.NewTicker(checkInterval)
	go func() {
		for range ticker.C {
			_ = sm.RenewAllCertificates()
		}
	}()
}

// SetupSSLForDeployment sets up SSL for a deployment's custom domain.
// If a staticRoot is provided, nginx serves files from that directory instead of proxying to a port.
// If apiPort > 0, an /api/ reverse proxy route is also added.
func SetupSSLForDeployment(domain string, port int, apiPort int, email string, staticRoot ...string) error {
	sm := NewSSLManager(email)

	root := ""
	if len(staticRoot) > 0 {
		root = staticRoot[0]
	}

	// Check if certificate already exists
	valid, _, err := sm.CheckCertificateStatus(domain)
	if err != nil {
		return fmt.Errorf("failed to check certificate status: %w", err)
	}

	if valid {
		// Certificate exists and is valid, just configure nginx
		return sm.ConfigureNginxSSL(domain, port, apiPort, root)
	}

	// Certificate doesn't exist or is expired, obtain new one
	if err := sm.ObtainCertificate(domain); err != nil {
		return fmt.Errorf("failed to obtain certificate: %w", err)
	}

	// Configure nginx with SSL
	return sm.ConfigureNginxSSL(domain, port, apiPort, root)
}
