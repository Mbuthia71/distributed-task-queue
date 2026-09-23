package taskqueue

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"strings"
	"time"
)

const (
	NS1Host = "ns1.savannahcloud.com"
	NS1IP   = "178.105.152.34"
	NS2Host = "ns2.savannahcloud.com"
	NS2IP   = "178.105.174.229"
)

// ---------------------------------------------------------------------------
// PowerDNS HTTP API client
// ---------------------------------------------------------------------------

type PowerDNSClient struct {
	baseURL string
	apiKey  string
	http    *http.Client
}

func NewPowerDNSClient() *PowerDNSClient {
	return &PowerDNSClient{
		baseURL: strings.TrimRight(os.Getenv("PDNS_API_URL"), "/"),
		apiKey:  os.Getenv("PDNS_API_KEY"),
		http:    &http.Client{Timeout: 15 * time.Second},
	}
}

func (c *PowerDNSClient) available() bool {
	return c.baseURL != "" && c.apiKey != ""
}

type PDNSZone struct {
	ID     string      `json:"id"`
	Name   string      `json:"name"`
	Kind   string      `json:"kind"`
	RRsets []PDNSRRSet `json:"rrsets,omitempty"`
}

type PDNSRRSet struct {
	Name       string       `json:"name"`
	Type       string       `json:"type"`
	TTL        int          `json:"ttl"`
	ChangeType string       `json:"changetype,omitempty"`
	Records    []PDNSRecord `json:"records,omitempty"`
}

type PDNSRecord struct {
	Content  string `json:"content"`
	Disabled bool   `json:"disabled"`
}

func fqdn(name string) string {
	if !strings.HasSuffix(name, ".") {
		return name + "."
	}
	return name
}

func (c *PowerDNSClient) do(method, path string, body interface{}) (*http.Response, error) {
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			return nil, err
		}
	}
	req, err := http.NewRequest(method, c.baseURL+"/api/v1/servers/localhost"+path, &buf)
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-API-Key", c.apiKey)
	req.Header.Set("Content-Type", "application/json")
	return c.http.Do(req)
}

func (c *PowerDNSClient) CreateZone(name string) error {
	z := map[string]interface{}{
		"name":        fqdn(name),
		"kind":        "Native",
		"nameservers": []string{fqdn(NS1Host), fqdn(NS2Host)},
	}
	resp, err := c.do("POST", "/zones", z)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusConflict {
		return nil
	}
	if resp.StatusCode >= 300 {
		return fmt.Errorf("pdns create zone: status %d", resp.StatusCode)
	}
	return c.patchZone(fqdn(name), []PDNSRRSet{
		{
			Name: fqdn(name), Type: "SOA", TTL: 3600, ChangeType: "REPLACE",
			Records: []PDNSRecord{{
				Content: fmt.Sprintf("%s hostmaster.%s 1 10800 3600 604800 300", fqdn(NS1Host), fqdn(name)),
			}},
		},
		{
			Name: fqdn(name), Type: "NS", TTL: 3600, ChangeType: "REPLACE",
			Records: []PDNSRecord{{Content: fqdn(NS1Host)}, {Content: fqdn(NS2Host)}},
		},
	})
}

func (c *PowerDNSClient) DeleteZone(name string) error {
	resp, err := c.do("DELETE", "/zones/"+fqdn(name), nil)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return nil
}

func (c *PowerDNSClient) GetZone(name string) (*PDNSZone, error) {
	resp, err := c.do("GET", "/zones/"+fqdn(name), nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil, nil
	}
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("pdns get zone: status %d", resp.StatusCode)
	}
	var z PDNSZone
	return &z, json.NewDecoder(resp.Body).Decode(&z)
}

// qualifyName ensures the record name is a fully-qualified name inside zone.
// "blog" + "savannahcloud.com" → "blog.savannahcloud.com."
// "@"  + "savannahcloud.com" → "savannahcloud.com."
func qualifyName(zone, name string) string {
	zone = strings.TrimSuffix(zone, ".")
	name = strings.TrimSuffix(name, ".")
	if name == "@" || name == "" || name == zone {
		return fqdn(zone)
	}
	if strings.HasSuffix(name, "."+zone) || name == zone {
		return fqdn(name)
	}
	return fqdn(name + "." + zone)
}

func (c *PowerDNSClient) UpsertRecord(zone, name, rtype string, ttl int, contents []string) error {
	records := make([]PDNSRecord, len(contents))
	for i, v := range contents {
		records[i] = PDNSRecord{Content: v}
	}
	return c.patchZone(fqdn(zone), []PDNSRRSet{{
		Name: qualifyName(zone, name), Type: strings.ToUpper(rtype),
		TTL: ttl, ChangeType: "REPLACE", Records: records,
	}})
}

func (c *PowerDNSClient) DeleteRecord(zone, name, rtype string) error {
	return c.patchZone(fqdn(zone), []PDNSRRSet{{
		Name: qualifyName(zone, name), Type: strings.ToUpper(rtype), ChangeType: "DELETE",
	}})
}

// CreateWildcardDNS creates a wildcard DNS record for preview URLs.
// Example: *.preview.savannahcloud.com -> 178.105.152.34
func (c *PowerDNSClient) CreateWildcardDNS(zone string, targetIP string) error {
	if !c.available() {
		return fmt.Errorf("PowerDNS not configured")
	}
	return c.UpsertRecord(zone, "*", "A", 300, []string{targetIP})
}

// CreatePreviewURL creates a preview URL subdomain for a deployment.
// Example: abc123-preview.savannahcloud.com
func (c *PowerDNSClient) CreatePreviewURL(deploymentID, baseZone string) (string, error) {
	if !c.available() {
		return "", fmt.Errorf("PowerDNS not configured")
	}
	
	previewHost := fmt.Sprintf("%s-preview", deploymentID[:8])
	target := "178.105.152.34" // VPS IP
	
	if err := c.UpsertRecord(baseZone, previewHost, "A", 300, []string{target}); err != nil {
		return "", err
	}
	
	return fmt.Sprintf("%s.%s", previewHost, baseZone), nil
}

func (c *PowerDNSClient) patchZone(zone string, rrsets []PDNSRRSet) error {
	resp, err := c.do("PATCH", "/zones/"+zone, map[string]interface{}{"rrsets": rrsets})
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("pdns patch zone: status %d", resp.StatusCode)
	}
	return nil
}

// ---------------------------------------------------------------------------
// Custom-domain persistence (our PostgreSQL, not PowerDNS)
// ---------------------------------------------------------------------------

type CustomDomain struct {
	ID           string    `json:"id"`
	OrgID        string    `json:"org_id"`
	Hostname     string    `json:"hostname"`
	Zone         string    `json:"zone"`
	Type         string    `json:"type"`
	DNSDelegated bool      `json:"dns_delegated"`
	Verified     bool      `json:"verified"`
	CreatedAt    time.Time `json:"created_at"`
}

// ---------------------------------------------------------------------------
// DNS HTTP handlers
// ---------------------------------------------------------------------------

// GET /dns/nameservers  — authenticated; returns the org's per-account pair.
func (s *Server) handleGetNameservers(w http.ResponseWriter, r *http.Request) {
	claims, ok := ClaimsFromCtx(r.Context())
	if !ok {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"nameservers": []map[string]string{
				{"host": NS1Host, "ip": NS1IP, "label": "Primary"},
				{"host": NS2Host, "ip": NS2IP, "label": "Secondary"},
			},
			"app_ip": NS1IP,
		})
		return
	}
	org, err := pg.GetOrgByID(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "org not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"nameservers": []map[string]string{
			{"host": org.NS1Host, "ip": NS1IP, "label": "Primary"},
			{"host": org.NS2Host, "ip": NS2IP, "label": "Secondary"},
		},
		"app_ip": NS1IP,
	})
}

func dnsOrgID(r *http.Request, w http.ResponseWriter) (string, bool) {
	id, ok := OrgIDFromCtx(r.Context())
	if !ok {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
	}
	return id, ok
}

// GET /dns/zones  — list domains for current org
func (s *Server) handleListDNSZones(w http.ResponseWriter, r *http.Request) {
	orgID, ok := dnsOrgID(r, w)
	if !ok {
		return
	}
	pg, ok2 := s.tenants.(*PostgresStore)
	if !ok2 {
		writeErr(w, http.StatusInternalServerError, "store unavailable")
		return
	}
	domains, err := pg.ListCustomDomains(orgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, domains)
}

// POST /dns/zones  — add a domain / create zone in PowerDNS
func (s *Server) handleCreateDNSZone(w http.ResponseWriter, r *http.Request) {
	orgID, ok := dnsOrgID(r, w)
	if !ok {
		return
	}
	var body struct {
		Hostname     string `json:"hostname"`
		DNSDelegated bool   `json:"dns_delegated"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Hostname == "" {
		writeErr(w, http.StatusBadRequest, "hostname required")
		return
	}
	body.Hostname = strings.ToLower(strings.TrimSpace(body.Hostname))
	zone := rootZone(body.Hostname)

	pg, _ := s.tenants.(*PostgresStore)
	d := CustomDomain{
		ID: GenerateID(), OrgID: orgID,
		Hostname: body.Hostname, Zone: zone,
		Type:         "custom",
		DNSDelegated: body.DNSDelegated,
		CreatedAt:    time.Now(),
	}
	if err := pg.CreateCustomDomain(d); err != nil {
		if strings.Contains(err.Error(), "unique") {
			writeErr(w, http.StatusConflict, "domain already exists")
			return
		}
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if body.DNSDelegated && s.pdns.available() {
		if err := s.pdns.CreateZone(zone); err != nil {
			_ = pg.DeleteCustomDomain(orgID, body.Hostname)
			writeErr(w, http.StatusInternalServerError, "failed to create DNS zone: "+err.Error())
			return
		}
	}
	writeJSON(w, http.StatusCreated, d)
}

// DELETE /dns/zones/{hostname}  — remove domain and zone
func (s *Server) handleDeleteDNSZone(w http.ResponseWriter, r *http.Request) {
	orgID, ok := dnsOrgID(r, w)
	if !ok {
		return
	}
	hostname := r.PathValue("hostname")
	pg, _ := s.tenants.(*PostgresStore)

	d, err := pg.GetCustomDomain(orgID, hostname)
	if err != nil || d == nil {
		writeErr(w, http.StatusNotFound, "domain not found")
		return
	}
	if d.DNSDelegated && s.pdns.available() {
		_ = s.pdns.DeleteZone(d.Zone)
	}
	if err := pg.DeleteCustomDomain(orgID, hostname); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// GET /dns  — list all DNS records across all zones for the org
func (s *Server) handleListAllDNSRecords(w http.ResponseWriter, r *http.Request) {
	claims, _ := ClaimsFromCtx(r.Context())
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	
	domains, err := pg.ListCustomDomains(claims.OrgID)
	if err != nil {
		writeJSON(w, http.StatusOK, []map[string]interface{}{})
		return
	}
	
	var allRecords []map[string]interface{}
	for _, d := range domains {
		if !s.pdns.available() || !d.DNSDelegated {
			continue
		}
		zone, err := s.pdns.GetZone(d.Zone)
		if err != nil || zone == nil {
			continue
		}
		for _, rrset := range zone.RRsets {
			for _, rec := range rrset.Records {
				allRecords = append(allRecords, map[string]interface{}{
					"id":     GenerateID(),
					"name":   rrset.Name,
					"type":   rrset.Type,
					"value":  rec.Content,
					"ttl":    rrset.TTL,
					"proxied": false,
				})
			}
		}
	}
	
	writeJSON(w, http.StatusOK, allRecords)
}

// GET /dns/zones/{hostname}/records  — list PowerDNS rrsets for zone
func (s *Server) handleListDNSRecords(w http.ResponseWriter, r *http.Request) {
	orgID, ok := dnsOrgID(r, w)
	if !ok {
		return
	}
	hostname := r.PathValue("hostname")
	pg, _ := s.tenants.(*PostgresStore)

	d, err := pg.GetCustomDomain(orgID, hostname)
	if err != nil || d == nil {
		writeErr(w, http.StatusNotFound, "domain not found")
		return
	}
	if !s.pdns.available() {
		writeJSON(w, http.StatusOK, []PDNSRRSet{})
		return
	}
	zone, err := s.pdns.GetZone(d.Zone)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if zone == nil {
		writeJSON(w, http.StatusOK, []PDNSRRSet{})
		return
	}
	writeJSON(w, http.StatusOK, zone.RRsets)
}

// POST /dns/zones/{hostname}/records  — add or replace an rrset
func (s *Server) handleUpsertDNSRecord(w http.ResponseWriter, r *http.Request) {
	orgID, ok := dnsOrgID(r, w)
	if !ok {
		return
	}
	hostname := r.PathValue("hostname")
	var body struct {
		Name     string   `json:"name"`
		Type     string   `json:"type"`
		TTL      int      `json:"ttl"`
		Contents []string `json:"contents"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if body.Name == "" || body.Type == "" || len(body.Contents) == 0 {
		writeErr(w, http.StatusBadRequest, "name, type and contents are required")
		return
	}
	if body.TTL == 0 {
		body.TTL = 300
	}
	pg, _ := s.tenants.(*PostgresStore)
	d, err := pg.GetCustomDomain(orgID, hostname)
	if err != nil || d == nil {
		writeErr(w, http.StatusNotFound, "domain not found")
		return
	}
	if !d.DNSDelegated {
		writeErr(w, http.StatusBadRequest, "DNS not delegated — change nameservers first")
		return
	}
	if !s.pdns.available() {
		writeErr(w, http.StatusServiceUnavailable, "DNS service unavailable")
		return
	}
	// Ensure zone exists in PowerDNS before patching (may not exist if domain
	// was originally added without DNS delegation).
	if err := s.pdns.CreateZone(d.Zone); err != nil {
		writeErr(w, http.StatusInternalServerError, "failed to ensure DNS zone: "+err.Error())
		return
	}
	if err := s.pdns.UpsertRecord(d.Zone, body.Name, body.Type, body.TTL, body.Contents); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

// DELETE /dns/zones/{hostname}/records  — delete an rrset by name+type
func (s *Server) handleDeleteDNSRecord(w http.ResponseWriter, r *http.Request) {
	orgID, ok := dnsOrgID(r, w)
	if !ok {
		return
	}
	hostname := r.PathValue("hostname")
	var body struct {
		Name string `json:"name"`
		Type string `json:"type"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	pg, _ := s.tenants.(*PostgresStore)
	d, err := pg.GetCustomDomain(orgID, hostname)
	if err != nil || d == nil {
		writeErr(w, http.StatusNotFound, "domain not found")
		return
	}
	if !s.pdns.available() {
		writeErr(w, http.StatusServiceUnavailable, "DNS service unavailable")
		return
	}
	if err := s.pdns.DeleteRecord(d.Zone, body.Name, body.Type); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// ---------------------------------------------------------------------------
// Background domain verifier
// ---------------------------------------------------------------------------

// StartDomainVerifier launches a goroutine that checks each custom domain's
// A record every 5 minutes and flips verified=true once it resolves to the VPS.
func (s *Server) StartDomainVerifier() {
	go func() {
		s.runDomainVerification()
		t := time.NewTicker(5 * time.Minute)
		defer t.Stop()
		for range t.C {
			s.runDomainVerification()
		}
	}()
}

func (s *Server) runDomainVerification() {
	pg, ok := s.tenants.(*PostgresStore)
	if !ok {
		return
	}
	domains, err := pg.ListAllCustomDomains()
	if err != nil || len(domains) == 0 {
		return
	}
	// Use Google's public DNS so we see real propagation, not local resolver cache.
	r := &net.Resolver{
		PreferGo: true,
		Dial: func(ctx context.Context, network, _ string) (net.Conn, error) {
			d := net.Dialer{Timeout: 5 * time.Second}
			return d.DialContext(ctx, "udp", "8.8.8.8:53")
		},
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	// Cache orgs across domains in this pass to avoid a redundant lookup per
	// domain when the same org has multiple pending domains.
	orgCache := map[string]*Org{}
	getOrg := func(orgID string) *Org {
		if o, ok := orgCache[orgID]; ok {
			return o
		}
		o, err := pg.GetOrgByID(orgID)
		if err != nil {
			orgCache[orgID] = nil
			return nil
		}
		orgCache[orgID] = &o
		return &o
	}

	for _, d := range domains {
		// Domain isn't delegated yet: retry the NS-delegation check. A domain
		// only becomes delegated when we've seen the org's Savannah Cloud
		// nameservers on file for it — until then the user hasn't (or hasn't
		// yet propagated) pointing their registrar at us. Retrying here means
		// they don't have to remember to click "verify" again once they do.
		if !d.DNSDelegated {
			org := getOrg(d.OrgID)
			if org != nil && domainNSMatches(d.Hostname, org.NS1Host, org.NS2Host) {
				slog.Info("domain nameservers now match — auto-delegating", "hostname", d.Hostname)
				if err := pg.UpdateCustomDomain(d.OrgID, d.Hostname, true, true); err != nil {
					slog.Warn("failed to mark domain delegated", "hostname", d.Hostname, "err", err)
					continue
				}
				if s.pdns.available() {
					if err := s.pdns.CreateZone(d.Zone); err != nil {
						slog.Warn("nameservers verified but zone creation failed, will retry next pass", "hostname", d.Hostname, "err", err)
					}
				}
				continue
			}
			// Nameservers still don't match — nothing else to check for a
			// delegated-style domain until they do.
			continue
		}

		addrs, err := r.LookupHost(ctx, d.Hostname)
		verified := false
		if err == nil {
			for _, addr := range addrs {
				if addr == NS1IP {
					verified = true
					break
				}
			}
		}
		if verified != d.Verified {
			slog.Info("domain verification updated", "hostname", d.Hostname, "verified", verified)
			_ = pg.UpdateCustomDomain(d.OrgID, d.Hostname, d.DNSDelegated, verified)
		}
	}
}

// twoLevelTLDs is the set of known 2-level ccTLD suffixes that must be
// treated as a single TLD unit (e.g. "co.ke" is not itself a registrable zone).
var twoLevelTLDs = map[string]bool{
	// Kenya
	"co.ke": true, "or.ke": true, "ac.ke": true, "ne.ke": true, "go.ke": true,
	// Tanzania
	"co.tz": true, "or.tz": true, "ac.tz": true, "ne.tz": true, "go.tz": true,
	// Uganda
	"co.ug": true, "or.ug": true, "ac.ug": true, "ne.ug": true, "go.ug": true,
	// Rwanda
	"co.rw": true, "or.rw": true, "ac.rw": true,
	// South Africa
	"co.za": true, "org.za": true, "net.za": true, "ac.za": true,
	// UK
	"co.uk": true, "org.uk": true, "me.uk": true, "net.uk": true,
	// Australia
	"com.au": true, "net.au": true, "org.au": true,
	// New Zealand
	"co.nz": true, "org.nz": true, "net.nz": true,
	// India
	"co.in": true, "net.in": true, "org.in": true,
	// Japan
	"co.jp": true, "or.jp": true, "ne.jp": true,
	// Brazil
	"com.br": true, "net.br": true, "org.br": true,
}

// rootZone extracts the registrable zone from a hostname, correctly handling
// 2-level ccTLDs (e.g. "sub.campusluku.co.ke" → "campusluku.co.ke").
func rootZone(hostname string) string {
	parts := strings.Split(hostname, ".")
	n := len(parts)
	if n <= 2 {
		return hostname
	}
	// Check if the last two labels form a known 2-level ccTLD suffix.
	if n >= 3 {
		suffix2 := strings.Join(parts[n-2:], ".")
		if twoLevelTLDs[suffix2] {
			// The zone root is the label immediately before the 2-level TLD.
			return strings.Join(parts[n-3:], ".")
		}
	}
	return strings.Join(parts[n-2:], ".")
}
