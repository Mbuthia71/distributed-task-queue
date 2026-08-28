package taskqueue

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"math/rand"
	"net"
	"net/http"
	"strings"
	"time"
)

// dnsAPIKeyContextKey is used to carry a DNSAPIKey through request context.
type dnsAPIKeyContextKey struct{}

// publicDNSKey returns the DNS API key from request context.
func publicDNSKey(ctx context.Context) *DNSAPIKey {
	k, _ := ctx.Value(dnsAPIKeyContextKey{}).(*DNSAPIKey)
	return k
}

// hashDNSToken returns a SHA-256 hash of the raw token.
func hashDNSToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// generateDNSAPIToken creates a random token with the "sc_" prefix.
func generateDNSAPIToken() string {
	const letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
	b := make([]byte, 40)
	for i := range b {
		b[i] = letters[rand.Intn(len(letters))]
	}
	return "sc_" + string(b)
}

// dnsAPIAuth middleware validates the DNS-Api-Key header.
func (s *Server) dnsAPIAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		raw := r.Header.Get("DNS-Api-Key")
		if raw == "" {
			writeErr(w, http.StatusUnauthorized, "missing DNS-Api-Key header")
			return
		}
		pg, ok := s.tenants.(*PostgresStore)
		if !ok {
			writeErr(w, http.StatusNotImplemented, "not supported")
			return
		}
		key, err := pg.GetDNSAPIKeyByTokenHash(hashDNSToken(raw))
		if err != nil {
			writeErr(w, http.StatusInternalServerError, "database error")
			return
		}
		if key == nil {
			writeErr(w, http.StatusUnauthorized, "invalid DNS API key")
			return
		}
		r = r.WithContext(context.WithValue(r.Context(), dnsAPIKeyContextKey{}, key))
		next(w, r)
	}
}

func (s *Server) hasDNSScope(r *http.Request, scope string) bool {
	key := publicDNSKey(r.Context())
	if key == nil {
		return false
	}
	for _, s := range key.Scopes {
		if s == scope || s == "*" {
			return true
		}
	}
	return false
}

func (s *Server) dnsKeyAllowsZone(r *http.Request, zone string) bool {
	key := publicDNSKey(r.Context())
	if key == nil {
		return false
	}
	if key.Zone == "*" {
		return true
	}
	return strings.EqualFold(key.Zone, zone)
}

// POST /dns/api-keys — create a DNS API key.
func (s *Server) handleCreateDNSAPIKey(w http.ResponseWriter, r *http.Request) {
	claims, ok := ClaimsFromCtx(r.Context())
	if !ok {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	pg, ok2 := s.tenants.(*PostgresStore)
	if !ok2 {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	var body struct {
		Zone   string   `json:"zone"`
		Name   string   `json:"name"`
		Scopes []string `json:"scopes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	body.Name = strings.TrimSpace(body.Name)
	body.Zone = strings.TrimSpace(strings.ToLower(body.Zone))
	if body.Name == "" || body.Zone == "" {
		writeErr(w, http.StatusBadRequest, "name and zone are required")
		return
	}
	if len(body.Scopes) == 0 {
		body.Scopes = []string{"records:read"}
	}
	raw := generateDNSAPIToken()
	prefix := raw[:7]
	k := &DNSAPIKey{
		ID:          GenerateID(),
		OrgID:       claims.OrgID,
		Zone:        body.Zone,
		Name:        body.Name,
		Prefix:      prefix,
		HashedToken: hashDNSToken(raw),
		Scopes:      body.Scopes,
		CreatedAt:   time.Now(),
		UpdatedAt:   time.Now(),
	}
	if err := pg.CreateDNSAPIKey(k); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, map[string]interface{}{
		"id":     k.ID,
		"name":   k.Name,
		"zone":   k.Zone,
		"prefix": k.Prefix,
		"scopes": k.Scopes,
		"token":  raw, // only shown once
	})
}

// GET /dns/api-keys — list DNS API keys for the org.
func (s *Server) handleListDNSAPIKeys(w http.ResponseWriter, r *http.Request) {
	claims, ok := ClaimsFromCtx(r.Context())
	if !ok {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	pg, ok2 := s.tenants.(*PostgresStore)
	if !ok2 {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	keys, err := pg.ListDNSAPIKeys(claims.OrgID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, keys)
}

// DELETE /dns/api-keys/{id} — delete a DNS API key.
func (s *Server) handleDeleteDNSAPIKey(w http.ResponseWriter, r *http.Request) {
	claims, ok := ClaimsFromCtx(r.Context())
	if !ok {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	pg, ok2 := s.tenants.(*PostgresStore)
	if !ok2 {
		writeErr(w, http.StatusNotImplemented, "not supported")
		return
	}
	id := r.PathValue("id")
	if err := pg.DeleteDNSAPIKey(claims.OrgID, id); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// GET /dns/v1/zones/{hostname}/records — list records for a zone using a DNS API key.
func (s *Server) handlePublicListDNSRecords(w http.ResponseWriter, r *http.Request) {
	if !s.hasDNSScope(r, "records:read") {
		writeErr(w, http.StatusForbidden, "missing records:read scope")
		return
	}
	hostname := r.PathValue("hostname")
	zone := rootZone(hostname)
	if !s.dnsKeyAllowsZone(r, zone) {
		writeErr(w, http.StatusForbidden, "key not authorized for this zone")
		return
	}
	if !s.pdns.available() {
		writeJSON(w, http.StatusServiceUnavailable, []PDNSRRSet{})
		return
	}
	z, err := s.pdns.GetZone(zone)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if z == nil {
		writeJSON(w, http.StatusOK, []PDNSRRSet{})
		return
	}
	writeJSON(w, http.StatusOK, z.RRsets)
}

// PUT /dns/v1/zones/{hostname}/records/{name}/{type} — add/replace an rrset.
func (s *Server) handlePublicUpsertDNSRecord(w http.ResponseWriter, r *http.Request) {
	if !s.hasDNSScope(r, "records:write") {
		writeErr(w, http.StatusForbidden, "missing records:write scope")
		return
	}
	hostname := r.PathValue("hostname")
	name := r.PathValue("name")
	rtype := r.PathValue("type")
	zone := rootZone(hostname)
	if !s.dnsKeyAllowsZone(r, zone) {
		writeErr(w, http.StatusForbidden, "key not authorized for this zone")
		return
	}
	var body struct {
		TTL      int      `json:"ttl"`
		Contents []string `json:"contents"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if len(body.Contents) == 0 {
		writeErr(w, http.StatusBadRequest, "contents required")
		return
	}
	if body.TTL == 0 {
		body.TTL = 300
	}
	_ = s.pdns.CreateZone(zone) // ensure zone exists
	if err := s.pdns.UpsertRecord(zone, name, rtype, body.TTL, body.Contents); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// DELETE /dns/v1/zones/{hostname}/records/{name}/{type} — remove an rrset.
func (s *Server) handlePublicDeleteDNSRecord(w http.ResponseWriter, r *http.Request) {
	if !s.hasDNSScope(r, "records:write") {
		writeErr(w, http.StatusForbidden, "missing records:write scope")
		return
	}
	hostname := r.PathValue("hostname")
	name := r.PathValue("name")
	rtype := r.PathValue("type")
	zone := rootZone(hostname)
	if !s.dnsKeyAllowsZone(r, zone) {
		writeErr(w, http.StatusForbidden, "key not authorized for this zone")
		return
	}
	_ = s.pdns.CreateZone(zone)
	if err := s.pdns.DeleteRecord(zone, name, rtype); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// POST /dns/v1/zones/{hostname}/autoconfigure/{service} — apply a preset.
func (s *Server) handlePublicAutoconfigureDNS(w http.ResponseWriter, r *http.Request) {
	if !s.hasDNSScope(r, "records:write") {
		writeErr(w, http.StatusForbidden, "missing records:write scope")
		return
	}
	hostname := r.PathValue("hostname")
	service := r.PathValue("service")
	zone := rootZone(hostname)
	if !s.dnsKeyAllowsZone(r, zone) {
		writeErr(w, http.StatusForbidden, "key not authorized for this zone")
		return
	}
	var payload DNSAutoconfigurePayload
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if err := ApplyDNSPreset(s.pdns, zone, service, payload); err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// GET /dns/whois-hosted?domain=example.com — public, no auth.
func (s *Server) handleWhoisHosted(w http.ResponseWriter, r *http.Request) {
	domain := r.URL.Query().Get("domain")
	domain = strings.ToLower(strings.TrimSpace(domain))
	if domain == "" {
		writeErr(w, http.StatusBadRequest, "domain query param required")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	resolver := &net.Resolver{PreferGo: true}
	ns, err := resolver.LookupNS(ctx, domain)
	isSavannah := false
	var nameservers []string
	if err == nil {
		for _, n := range ns {
			host := strings.ToLower(strings.TrimSuffix(n.Host, "."))
			nameservers = append(nameservers, host)
			if host == NS1Host || host == NS2Host {
				isSavannah = true
			}
		}
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"domain":       domain,
		"nameservers":  nameservers,
		"is_savannah":  isSavannah,
	})
}
