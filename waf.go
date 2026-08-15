package taskqueue

import (
	"net"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

// WAFConfig holds configuration for the Web Application Firewall
type WAFConfig struct {
	EnableSQLiDetection    bool
	EnableXSSDetection     bool
	EnablePathTraversal    bool
	EnableCommandInjection bool
	MaxRequestSize         int64
	MaxHeaderSize          int64
	BlockedIPs             map[string]bool
	AllowedIPs             map[string]bool
	BlockedCountries       map[string]bool
	AllowedCountries       map[string]bool
	RateLimitPerIP         int
	RateLimitPerIPWindow   time.Duration
}

// DefaultWAFConfig returns a secure default configuration
func DefaultWAFConfig() *WAFConfig {
	return &WAFConfig{
		EnableSQLiDetection:    true,
		EnableXSSDetection:     true,
		EnablePathTraversal:    true,
		EnableCommandInjection: true,
		MaxRequestSize:         10 * 1024 * 1024, // 10MB
		MaxHeaderSize:          8192,              // 8KB
		BlockedIPs:             make(map[string]bool),
		AllowedIPs:             make(map[string]bool),
		BlockedCountries:       make(map[string]bool),
		AllowedCountries:       make(map[string]bool),
		RateLimitPerIP:         1000, // Increased from 100
		RateLimitPerIPWindow:   time.Minute,
	}
}

// WAFMiddleware implements Web Application Firewall protection
type WAFMiddleware struct {
	config *WAFConfig
	rateLimiter *IPRateLimiter
	mu sync.RWMutex
}

// NewWAFMiddleware creates a new WAF middleware
func NewWAFMiddleware(config *WAFConfig) *WAFMiddleware {
	if config == nil {
		config = DefaultWAFConfig()
	}
	return &WAFMiddleware{
		config: config,
		rateLimiter: NewIPRateLimiter(config.RateLimitPerIP, config.RateLimitPerIPWindow),
	}
}

// SQL injection patterns
var sqlInjectionPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)(\bunion\b.*\bselect\b)`),
	regexp.MustCompile(`(?i)(\bselect\b.*\bfrom\b)`),
	regexp.MustCompile(`(?i)(\binsert\b.*\binto\b)`),
	regexp.MustCompile(`(?i)(\bdelete\b.*\bfrom\b)`),
	regexp.MustCompile(`(?i)(\bupdate\b.*\bset\b)`),
	regexp.MustCompile(`(?i)(\bdrop\b.*\btable\b)`),
	regexp.MustCompile(`(?i)(\bexec\b|\bexecute\b)`),
	regexp.MustCompile(`(?i)(\bwaitfor\b.*\bdelay\b)`),
	regexp.MustCompile(`(?i)(\bcast\b.*\bconvert\b)`),
	regexp.MustCompile(`(?i)(\b'(\s*)(\+)(\s*)')`),
	regexp.MustCompile(`(?i)(\b;\s*(drop|delete|update|insert)\b)`),
	regexp.MustCompile(`(?i)(\b(\%27)|(\')|(\-\-)|(\%23)|(#))`),
	regexp.MustCompile(`(?i)(\b(\%3D|=)(\s*)(\%27)|(\')|(\-\-)|(\%23)|(#))`),
}

// XSS patterns
var xssPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)<script[^>]*>.*?</script>`),
	regexp.MustCompile(`(?i)<iframe[^>]*>.*?</iframe>`),
	regexp.MustCompile(`(?i)<object[^>]*>.*?</object>`),
	regexp.MustCompile(`(?i)<embed[^>]*>.*?</embed>`),
	regexp.MustCompile(`(?i)javascript:`),
	regexp.MustCompile(`(?i)vbscript:`),
	regexp.MustCompile(`(?i)onload\s*=`),
	regexp.MustCompile(`(?i)onerror\s*=`),
	regexp.MustCompile(`(?i)onclick\s*=`),
	regexp.MustCompile(`(?i)onmouseover\s*=`),
	regexp.MustCompile(`(?i)eval\s*\(`),
	regexp.MustCompile(`(?i)expression\s*\(`),
	regexp.MustCompile(`(?i)fromCharCode`),
	regexp.MustCompile(`(?i)document\.cookie`),
	regexp.MustCompile(`(?i)document\.location`),
	regexp.MustCompile(`(?i)window\.location`),
}

// Path traversal patterns
var pathTraversalPatterns = []*regexp.Regexp{
	regexp.MustCompile(`\.\./`),
	regexp.MustCompile(`\.\.\\`),
	regexp.MustCompile(`%2e%2e%2f`),
	regexp.MustCompile(`%2e%2e%5c`),
	regexp.MustCompile(`..%2f`),
	regexp.MustCompile(`..%5c`),
}

// Command injection patterns
var commandInjectionPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)(\|\s*\w+)`),
	regexp.MustCompile(`(?i)(;\s*\w+)`),
	regexp.MustCompile(`(?i)(&\s*\w+)`),
	regexp.MustCompile(`(?i)(`+"`"+`\s*\w+)`),
	regexp.MustCompile(`(?i)(\$\s*\w+)`),
	regexp.MustCompile(`(?i)(\ncat\s+)`),
	regexp.MustCompile(`(?i)(\nls\s+)`),
	regexp.MustCompile(`(?i)(\ncd\s+)`),
	regexp.MustCompile(`(?i)(\nrm\s+)`),
	regexp.MustCompile(`(?i)(\ncurl\s+)`),
	regexp.MustCompile(`(?i)(\nwget\s+)`),
}

// IPRateLimiter tracks request rates per IP
type IPRateLimiter struct {
	limits    int
	window    time.Duration
	requests  map[string][]time.Time
	mu        sync.RWMutex
}

// NewIPRateLimiter creates a new IP rate limiter
func NewIPRateLimiter(limit int, window time.Duration) *IPRateLimiter {
	limiter := &IPRateLimiter{
		limits:   limit,
		window:   window,
		requests: make(map[string][]time.Time),
	}
	go limiter.cleanup()
	return limiter
}

// CheckRateLimit checks if an IP has exceeded the rate limit
func (r *IPRateLimiter) CheckRateLimit(ip string) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	
	now := time.Now()
	timestamps := r.requests[ip]
	
	// Remove old requests outside the window
	valid := make([]time.Time, 0)
	for _, t := range timestamps {
		if now.Sub(t) < r.window {
			valid = append(valid, t)
		}
	}
	r.requests[ip] = valid
	
	// Check if limit exceeded
	if len(valid) >= r.limits {
		return false
	}
	
	// Add current request
	r.requests[ip] = append(valid, now)
	return true
}

// cleanup removes old entries
func (r *IPRateLimiter) cleanup() {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	
	for range ticker.C {
		r.mu.Lock()
		now := time.Now()
		for ip, timestamps := range r.requests {
			valid := make([]time.Time, 0)
			for _, t := range timestamps {
				if now.Sub(t) < r.window {
					valid = append(valid, t)
				}
			}
			if len(valid) == 0 {
				delete(r.requests, ip)
			} else {
				r.requests[ip] = valid
			}
		}
		r.mu.Unlock()
	}
}

// Middleware returns the WAF middleware function
func (w *WAFMiddleware) Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(wr http.ResponseWriter, r *http.Request) {
		// Get client IP
		ip := getClientIP(r)
		
		// Check IP blacklist/whitelist
		if !w.checkIPAccess(ip) {
			http.Error(wr, "Access denied", http.StatusForbidden)
			return
		}
		
		// Check rate limit
		if !w.rateLimiter.CheckRateLimit(ip) {
			http.Error(wr, "Rate limit exceeded", http.StatusTooManyRequests)
			return
		}
		
		// Check request size
		if r.ContentLength > w.config.MaxRequestSize {
			http.Error(wr, "Request too large", http.StatusRequestEntityTooLarge)
			return
		}
		
		// Check header size
		headerSize := calculateHeaderSize(r.Header)
		if headerSize > w.config.MaxHeaderSize {
			http.Error(wr, "Headers too large", http.StatusRequestHeaderFieldsTooLarge)
			return
		}
		
		// Check for SQL injection
		if w.config.EnableSQLiDetection && w.detectSQLi(r) {
			http.Error(wr, "Potential SQL injection detected", http.StatusForbidden)
			return
		}
		
		// Check for XSS
		if w.config.EnableXSSDetection && w.detectXSS(r) {
			http.Error(wr, "Potential XSS attack detected", http.StatusForbidden)
			return
		}
		
		// Check for path traversal
		if w.config.EnablePathTraversal && w.detectPathTraversal(r) {
			http.Error(wr, "Path traversal attempt detected", http.StatusForbidden)
			return
		}
		
		// Check for command injection
		if w.config.EnableCommandInjection && w.detectCommandInjection(r) {
			http.Error(wr, "Command injection attempt detected", http.StatusForbidden)
			return
		}
		
		next(wr, r)
	}
}

// checkIPAccess checks if an IP is allowed based on whitelist/blacklist
func (w *WAFMiddleware) checkIPAccess(ip string) bool {
	w.mu.RLock()
	defer w.mu.RUnlock()
	
	// Check whitelist first (if configured)
	if len(w.config.AllowedIPs) > 0 {
		if !w.config.AllowedIPs[ip] {
			return false
		}
	}
	
	// Check blacklist
	if w.config.BlockedIPs[ip] {
		return false
	}
	
	return true
}

// detectSQLi checks for SQL injection patterns
func (w *WAFMiddleware) detectSQLi(r *http.Request) bool {
	// Check URL query parameters
	for key, values := range r.URL.Query() {
		for _, value := range values {
			if w.matchPatterns(value, sqlInjectionPatterns) {
				return true
			}
		}
		// Also check parameter names
		if w.matchPatterns(key, sqlInjectionPatterns) {
			return true
		}
	}
	
	// Check headers
	for _, values := range r.Header {
		for _, value := range values {
			if w.matchPatterns(value, sqlInjectionPatterns) {
				return true
			}
		}
	}
	
	return false
}

// detectXSS checks for XSS patterns
func (w *WAFMiddleware) detectXSS(r *http.Request) bool {
	// Check URL query parameters
	for _, values := range r.URL.Query() {
		for _, value := range values {
			if w.matchPatterns(value, xssPatterns) {
				return true
			}
		}
	}
	
	// Check headers (especially User-Agent, Referer)
	for _, values := range r.Header {
		for _, value := range values {
			if w.matchPatterns(value, xssPatterns) {
				return true
			}
		}
	}
	
	return false
}

// detectPathTraversal checks for path traversal patterns
func (w *WAFMiddleware) detectPathTraversal(r *http.Request) bool {
	path := r.URL.Path
	
	for _, pattern := range pathTraversalPatterns {
		if pattern.MatchString(path) {
			return true
		}
	}
	
	// Check query parameters
	for _, values := range r.URL.Query() {
		for _, value := range values {
			for _, pattern := range pathTraversalPatterns {
				if pattern.MatchString(value) {
					return true
				}
			}
		}
	}
	
	return false
}

// detectCommandInjection checks for command injection patterns
func (w *WAFMiddleware) detectCommandInjection(r *http.Request) bool {
	// Check query parameters
	for _, values := range r.URL.Query() {
		for _, value := range values {
			if w.matchPatterns(value, commandInjectionPatterns) {
				return true
			}
		}
	}
	
	// Check headers
	for _, values := range r.Header {
		for _, value := range values {
			if w.matchPatterns(value, commandInjectionPatterns) {
				return true
			}
		}
	}
	
	return false
}

// matchPatterns checks if input matches any of the given patterns
func (w *WAFMiddleware) matchPatterns(input string, patterns []*regexp.Regexp) bool {
	for _, pattern := range patterns {
		if pattern.MatchString(input) {
			return true
		}
	}
	return false
}

// getClientIP extracts the client IP from the request
func getClientIP(r *http.Request) string {
	// Check X-Forwarded-For header (for proxies)
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		// X-Forwarded-For can contain multiple IPs, take the first one
		if idx := strings.Index(xff, ","); idx != -1 {
			return strings.TrimSpace(xff[:idx])
		}
		return xff
	}
	
	// Check X-Real-IP header
	if xri := r.Header.Get("X-Real-IP"); xri != "" {
		return xri
	}
	
	// Fall back to RemoteAddr
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return ip
}

// calculateHeaderSize calculates the total size of all headers
func calculateHeaderSize(h http.Header) int64 {
	var size int64
	for key, values := range h {
		size += int64(len(key))
		for _, value := range values {
			size += int64(len(value))
		}
	}
	return size
}

// BlockIP adds an IP to the blacklist
func (w *WAFMiddleware) BlockIP(ip string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.config.BlockedIPs[ip] = true
}

// UnblockIP removes an IP from the blacklist
func (w *WAFMiddleware) UnblockIP(ip string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	delete(w.config.BlockedIPs, ip)
}

// AllowIP adds an IP to the whitelist
func (w *WAFMiddleware) AllowIP(ip string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.config.AllowedIPs[ip] = true
}

// RemoveAllowedIP removes an IP from the whitelist
func (w *WAFMiddleware) RemoveAllowedIP(ip string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	delete(w.config.AllowedIPs, ip)
}

// BlockCountry adds a country code to the blacklist
func (w *WAFMiddleware) BlockCountry(countryCode string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.config.BlockedCountries[strings.ToUpper(countryCode)] = true
}

// UnblockCountry removes a country code from the blacklist
func (w *WAFMiddleware) UnblockCountry(countryCode string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	delete(w.config.BlockedCountries, strings.ToUpper(countryCode))
}
