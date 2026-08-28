package taskqueue

import (
	"fmt"
	"strings"
)

// DNSAutoconfigurePayload is the body for the autoconfigure endpoint.
type DNSAutoconfigurePayload struct {
	Subdomain string `json:"subdomain"`
	Records   struct {
		TXT  []string          `json:"txt"`
		DKIM map[string]string `json:"dkim"`
	} `json:"records"`
}

// ApplyDNSPreset writes the record set for a known third-party service.
func ApplyDNSPreset(pdns *PowerDNSClient, zone, service string, payload DNSAutoconfigurePayload) error {
	if !pdns.available() {
		return fmt.Errorf("PowerDNS not configured")
	}
	_ = pdns.CreateZone(zone)

	service = strings.ToLower(service)
	subdomain := strings.TrimSpace(payload.Subdomain)
	if subdomain == "" {
		subdomain = "@"
	}

	switch service {
	case "resend":
		return applyResend(pdns, zone, subdomain, payload)
	case "clerk":
		return applyClerk(pdns, zone, subdomain, payload)
	case "stripe":
		return applyStripe(pdns, zone, subdomain, payload)
	case "sendgrid":
		return applySendGrid(pdns, zone, subdomain, payload)
	default:
		return fmt.Errorf("unsupported service: %s", service)
	}
}

func applyResend(pdns *PowerDNSClient, zone, subdomain string, payload DNSAutoconfigurePayload) error {
	// SPF for the chosen subdomain
	spf := "v=spf1 include:_spf.resend.com ~all"
	if len(payload.Records.TXT) > 0 && strings.Contains(payload.Records.TXT[0], "spf") {
		spf = payload.Records.TXT[0]
	}
	if err := pdns.UpsertRecord(zone, subdomain, "TXT", 300, []string{spf}); err != nil {
		return err
	}
	// DMARC at _dmarc.{zone}
	if err := pdns.UpsertRecord(zone, "_dmarc", "TXT", 300, []string{"v=DMARC1; p=quarantine; rua=mailto:dmarc@" + zone}); err != nil {
		return err
	}
	// DKIM selector from payload
	selector := payload.Records.DKIM["selector"]
	if selector == "" {
		selector = "resend"
	}
	value := payload.Records.DKIM["value"]
	if value == "" {
		value = "v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC1TaNgLlSyQMNWVLNLvyY/neDgaL2oqQE8T5illKqCgDtFHc8eHVAU+nlceuYRzLo2W2DhttjVO2Xcis0l2l8AWl2o5LvBLAZ2d6CtpVebC7WnH2qZJqwYEyQZlOjC4XmE1+0lDmtm5BjX1MgZ6d3xOFEgOAdD5lH+1fuzTMTiPTcwIDAQAB"
	}
	if err := pdns.UpsertRecord(zone, selector+"._domainkey", "TXT", 300, []string{value}); err != nil {
		return err
	}
	return nil
}

func applyClerk(pdns *PowerDNSClient, zone, subdomain string, payload DNSAutoconfigurePayload) error {
	// CNAME for the chosen subdomain (e.g. accounts -> cname.clerk.com)
	target := payload.Records.DKIM["value"]
	if target == "" {
		target = "cname.clerk.com"
	}
	if err := pdns.UpsertRecord(zone, subdomain, "CNAME", 300, []string{target}); err != nil {
		return err
	}
	// Optional SPF if email is involved
	if len(payload.Records.TXT) > 0 {
		_ = pdns.UpsertRecord(zone, subdomain, "TXT", 300, payload.Records.TXT)
	}
	return nil
}

func applyStripe(pdns *PowerDNSClient, zone, subdomain string, payload DNSAutoconfigurePayload) error {
	if len(payload.Records.TXT) == 0 {
		return fmt.Errorf("stripe verification TXT record required")
	}
	return pdns.UpsertRecord(zone, subdomain, "TXT", 300, payload.Records.TXT)
}

func applySendGrid(pdns *PowerDNSClient, zone, subdomain string, payload DNSAutoconfigurePayload) error {
	spf := "v=spf1 include:sendgrid.net ~all"
	if len(payload.Records.TXT) > 0 && strings.Contains(payload.Records.TXT[0], "spf") {
		spf = payload.Records.TXT[0]
	}
	if err := pdns.UpsertRecord(zone, subdomain, "TXT", 300, []string{spf}); err != nil {
		return err
	}
	selector := payload.Records.DKIM["selector"]
	if selector == "" {
		selector = "s1"
	}
	value := payload.Records.DKIM["value"]
	if value == "" {
		value = "v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC1TaNgLlSyQMNWVLNLvyY/neDgaL2oqQE8T5illKqCgDtFHc8eHVAU+nlceuYRzLo2W2DhttjVO2Xcis0l2l8AWl2o5LvBLAZ2d6CtpVebC7WnH2qZJqwYEyQZlOjC4XmE1+0lDmtm5BjX1MgZ6d3xOFEgOAdD5lH+1fuzTMTiPTcwIDAQAB"
	}
	if err := pdns.UpsertRecord(zone, "s1._domainkey", "TXT", 300, []string{value}); err != nil {
		return err
	}
	if err := pdns.UpsertRecord(zone, "_dmarc", "TXT", 300, []string{"v=DMARC1; p=quarantine; rua=mailto:dmarc@" + zone}); err != nil {
		return err
	}
	return nil
}
