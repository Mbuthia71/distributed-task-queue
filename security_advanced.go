package taskqueue

import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// BotDetectionConfig holds configuration for bot detection
type BotDetectionConfig struct {
	EnableUserAgentCheck     bool
	EnableBehaviorCheck       bool
	EnableKnownBotCheck      bool
	BlockUnknownBots         bool
	AllowVerifiedBots        bool
	TrustedBotPatterns       []string
	SuspiciousUserAgents     []string
	MinRequestInterval       time.Duration
	MaxRequestsPerSecond     int
}

// DefaultBotDetectionConfig returns secure default configuration
func DefaultBotDetectionConfig() *BotDetectionConfig {
	return &BotDetectionConfig{
		EnableUserAgentCheck:     true,
		EnableBehaviorCheck:       true,
		EnableKnownBotCheck:      true,
		BlockUnknownBots:         false,
		AllowVerifiedBots:        true,
		TrustedBotPatterns: []string{
			"googlebot",
			"bingbot",
			"slurp",
			"duckduckbot",
			"baiduspider",
			"yandexbot",
			"facebookexternalhit",
			"twitterbot",
			"linkedinbot",
			"whatsapp",
		},
		SuspiciousUserAgents: []string{
			"sqlmap",
			"nmap",
			"nikto",
			"dirbuster",
			"wfuzz",
			"hydra",
			"medusa",
			"arachni",
			"acunetix",
			"nessus",
			"burpcollaborator",
			"zap",
			"python-requests",
			"curl",
			"wget",
			"libwww-perl",
			"java/",
			"jakarta",
		},
		MinRequestInterval:       100 * time.Millisecond,
		MaxRequestsPerSecond:     10,
	}
}

// BotDetectionMiddleware implements bot detection and filtering
type BotDetectionMiddleware struct {
	config      *BotDetectionConfig
	requestLog  map[string][]time.Time
	botScores   map[string]int
	mu          sync.RWMutex
}

// NewBotDetectionMiddleware creates a new bot detection middleware
func NewBotDetectionMiddleware(config *BotDetectionConfig) *BotDetectionMiddleware {
	if config == nil {
		config = DefaultBotDetectionConfig()
	}
	return &BotDetectionMiddleware{
		config:     config,
		requestLog: make(map[string][]time.Time),
		botScores:  make(map[string]int),
	}
}

// Middleware returns the bot detection middleware function
func (b *BotDetectionMiddleware) Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ip := getClientIP(r)
		userAgent := r.Header.Get("User-Agent")
		
		// Check for suspicious user agents
		if b.config.EnableUserAgentCheck && b.isSuspiciousUserAgent(userAgent) {
			http.Error(w, "Suspicious user agent", http.StatusForbidden)
			return
		}
		
		// Check for known bots
		if b.config.EnableKnownBotCheck {
			isBot := b.isKnownBot(userAgent)
			if isBot && b.config.BlockUnknownBots && !b.isTrustedBot(userAgent) {
				http.Error(w, "Bot access denied", http.StatusForbidden)
				return
			}
		}
		
		// Check for bot-like behavior
		if b.config.EnableBehaviorCheck && b.isBotBehavior(ip) {
			b.mu.Lock()
			b.botScores[ip]++
			score := b.botScores[ip]
			b.mu.Unlock()
			
			// Block if score is too high
			if score > 5 {
				http.Error(w, "Bot behavior detected", http.StatusForbidden)
				return
			}
		}
		
		next(w, r)
	}
}

// isSuspiciousUserAgent checks if the user agent is suspicious
func (b *BotDetectionMiddleware) isSuspiciousUserAgent(userAgent string) bool {
	if userAgent == "" {
		return true // Empty UA is often suspicious
	}
	
	lowerUA := strings.ToLower(userAgent)
	
	// Check against suspicious patterns
	for _, pattern := range b.config.SuspiciousUserAgents {
		if strings.Contains(lowerUA, pattern) {
			return true
		}
	}
	
	return false
}

// isKnownBot checks if the user agent is a known bot
func (b *BotDetectionMiddleware) isKnownBot(userAgent string) bool {
	if userAgent == "" {
		return false
	}
	
	lowerUA := strings.ToLower(userAgent)
	
	// Check for bot indicators
	botIndicators := []string{
		"bot", "crawler", "spider", "scraper", "crawl",
		"slurp", "spider", "curl", "wget", "python",
		"java", "perl", "ruby", "php", "http",
	}
	
	for _, indicator := range botIndicators {
		if strings.Contains(lowerUA, indicator) {
			return true
		}
	}
	
	return false
}

// isTrustedBot checks if the bot is in the trusted list
func (b *BotDetectionMiddleware) isTrustedBot(userAgent string) bool {
	if userAgent == "" {
		return false
	}
	
	lowerUA := strings.ToLower(userAgent)
	
	for _, pattern := range b.config.TrustedBotPatterns {
		if strings.Contains(lowerUA, pattern) {
			return true
		}
	}
	
	return false
}

// isBotBehavior checks for bot-like request patterns
func (b *BotDetectionMiddleware) isBotBehavior(ip string) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	
	now := time.Now()
	timestamps := b.requestLog[ip]
	
	// Remove old timestamps (older than 1 second)
	recent := make([]time.Time, 0)
	for _, t := range timestamps {
		if now.Sub(t) < time.Second {
			recent = append(recent, t)
		}
	}
	b.requestLog[ip] = recent
	
	// Check request rate
	if len(recent) > b.config.MaxRequestsPerSecond {
		return true
	}
	
	// Add current request
	b.requestLog[ip] = append(recent, now)
	
	return false
}

// GetBotScore returns the bot score for an IP
func (b *BotDetectionMiddleware) GetBotScore(ip string) int {
	b.mu.RLock()
	defer b.mu.RUnlock()
	return b.botScores[ip]
}

// ResetBotScore resets the bot score for an IP
func (b *BotDetectionMiddleware) ResetBotScore(ip string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	delete(b.botScores, ip)
}

// AnomalyDetectionConfig holds configuration for anomaly detection
type AnomalyDetectionConfig struct {
	EnablePatternDetection    bool
	EnableVolumeDetection     bool
	EnableGeoAnomaly         bool
	BaselineWindow           time.Duration
	AnomalyThreshold         float64
	MaxRequestsPerMinute     int
	MaxFailedRequestsPerMinute int
}

// DefaultAnomalyDetectionConfig returns secure default configuration
func DefaultAnomalyDetectionConfig() *AnomalyDetectionConfig {
	return &AnomalyDetectionConfig{
		EnablePatternDetection:    true,
		EnableVolumeDetection:     true,
		EnableGeoAnomaly:         true,
		BaselineWindow:           time.Hour,
		AnomalyThreshold:         3.0, // 3x baseline
		MaxRequestsPerMinute:     1000,
		MaxFailedRequestsPerMinute: 100,
	}
}

// AnomalyDetectionMiddleware implements anomaly detection
type AnomalyDetectionMiddleware struct {
	config           *AnomalyDetectionConfig
	requestCounts    map[string]int
	failedCounts     map[string]int
	baselineCounts   map[string]int
	requestHistory   map[string][]time.Time
	mu               sync.RWMutex
}

// NewAnomalyDetectionMiddleware creates a new anomaly detection middleware
func NewAnomalyDetectionMiddleware(config *AnomalyDetectionConfig) *AnomalyDetectionMiddleware {
	if config == nil {
		config = DefaultAnomalyDetectionConfig()
	}
	return &AnomalyDetectionMiddleware{
		config:         config,
		requestCounts:  make(map[string]int),
		failedCounts:   make(map[string]int),
		baselineCounts: make(map[string]int),
		requestHistory: make(map[string][]time.Time),
	}
}

// Middleware returns the anomaly detection middleware function
func (a *AnomalyDetectionMiddleware) Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ip := getClientIP(r)
		
		// Track request
		a.trackRequest(ip)
		
		// Check for volume anomalies
		if a.config.EnableVolumeDetection && a.isVolumeAnomaly(ip) {
			http.Error(w, "Unusual traffic pattern detected", http.StatusTooManyRequests)
			return
		}
		
		// Wrap response to track failures
		wrapped := &anomalyResponseWriter{
			ResponseWriter: w,
			statusCode:     200,
			middleware:     a,
			ip:            ip,
		}
		
		next(wrapped, r)
	}
}

// trackRequest tracks a request for anomaly detection
func (a *AnomalyDetectionMiddleware) trackRequest(ip string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	
	now := time.Now()
	
	// Add to history
	a.requestHistory[ip] = append(a.requestHistory[ip], now)
	
	// Increment request count
	a.requestCounts[ip]++
	
	// Clean old history
	cutoff := now.Add(-time.Minute)
	recent := make([]time.Time, 0)
	for _, t := range a.requestHistory[ip] {
		if t.After(cutoff) {
			recent = append(recent, t)
		}
	}
	a.requestHistory[ip] = recent
	
	// Reset counts if no recent requests
	if len(recent) == 0 {
		a.requestCounts[ip] = 0
		a.failedCounts[ip] = 0
	}
}

// trackFailure tracks a failed request
func (a *AnomalyDetectionMiddleware) trackFailure(ip string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.failedCounts[ip]++
}

// isVolumeAnomaly checks if request volume is anomalous
func (a *AnomalyDetectionMiddleware) isVolumeAnomaly(ip string) bool {
	a.mu.RLock()
	defer a.mu.RUnlock()
	
	currentCount := a.requestCounts[ip]
	
	// Check against absolute limits
	if currentCount > a.config.MaxRequestsPerMinute {
		return true
	}
	
	// Check against baseline
	baseline := a.baselineCounts[ip]
	if baseline > 0 && float64(currentCount) > float64(baseline)*a.config.AnomalyThreshold {
		return true
	}
	
	return false
}

// UpdateBaseline updates the baseline for an IP
func (a *AnomalyDetectionMiddleware) UpdateBaseline(ip string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	
	now := time.Now()
	cutoff := now.Add(-a.config.BaselineWindow)
	
	recent := make([]time.Time, 0)
	for _, t := range a.requestHistory[ip] {
		if t.After(cutoff) {
			recent = append(recent, t)
		}
	}
	
	a.baselineCounts[ip] = len(recent)
}

// anomalyResponseWriter wraps http.ResponseWriter to track status codes
type anomalyResponseWriter struct {
	http.ResponseWriter
	statusCode int
	middleware *AnomalyDetectionMiddleware
	ip         string
}

// WriteHeader captures the status code
func (w *anomalyResponseWriter) WriteHeader(statusCode int) {
	w.statusCode = statusCode
	if statusCode >= 400 {
		w.middleware.trackFailure(w.ip)
	}
	w.ResponseWriter.WriteHeader(statusCode)
}

// GeoBlockingConfig holds configuration for geographic blocking
type GeoBlockingConfig struct {
	EnableBlocking     bool
	BlockedCountries   map[string]bool
	AllowedCountries   map[string]bool
	DefaultAction      string // "allow" or "deny"
}

// DefaultGeoBlockingConfig returns secure default configuration
func DefaultGeoBlockingConfig() *GeoBlockingConfig {
	return &GeoBlockingConfig{
		EnableBlocking:   false, // Disabled by default
		BlockedCountries: make(map[string]bool),
		AllowedCountries: make(map[string]bool),
		DefaultAction:    "allow",
	}
}

// GeoBlockingMiddleware implements geographic IP blocking
type GeoBlockingMiddleware struct {
	config *GeoBlockingConfig
	cache  map[string]string // IP -> Country code cache
	mu     sync.RWMutex
}

// NewGeoBlockingMiddleware creates a new geo-blocking middleware
func NewGeoBlockingMiddleware(config *GeoBlockingConfig) *GeoBlockingMiddleware {
	if config == nil {
		config = DefaultGeoBlockingConfig()
	}
	return &GeoBlockingMiddleware{
		config: config,
		cache:  make(map[string]string),
	}
}

// Middleware returns the geo-blocking middleware function
func (g *GeoBlockingMiddleware) Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !g.config.EnableBlocking {
			next(w, r)
			return
		}
		
		ip := getClientIP(r)
		country := g.getCountryCode(ip)
		
		if country == "" {
			// Unknown country - apply default action
			if g.config.DefaultAction == "deny" {
				http.Error(w, "Geographic access denied", http.StatusForbidden)
				return
			}
			next(w, r)
			return
		}
		
		// Check blocked countries
		if g.config.BlockedCountries[country] {
			http.Error(w, "Geographic access denied", http.StatusForbidden)
			return
		}
		
		// Check allowed countries (if configured)
		if len(g.config.AllowedCountries) > 0 && !g.config.AllowedCountries[country] {
			http.Error(w, "Geographic access denied", http.StatusForbidden)
			return
		}
		
		next(w, r)
	}
}

// getCountryCode gets the country code for an IP
func (g *GeoBlockingMiddleware) getCountryCode(ip string) string {
	g.mu.RLock()
	if country, exists := g.cache[ip]; exists {
		g.mu.RUnlock()
		return country
	}
	g.mu.RUnlock()
	
	// In production, this would call a GeoIP database or API
	// For now, return empty to indicate unknown
	// TODO: Integrate with MaxMind GeoIP or similar service
	return ""
}

// BlockCountry adds a country to the blocklist
func (g *GeoBlockingMiddleware) BlockCountry(countryCode string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.config.BlockedCountries[strings.ToUpper(countryCode)] = true
}

// UnblockCountry removes a country from the blocklist
func (g *GeoBlockingMiddleware) UnblockCountry(countryCode string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	delete(g.config.BlockedCountries, strings.ToUpper(countryCode))
}

// AllowCountry adds a country to the allowlist
func (g *GeoBlockingMiddleware) AllowCountry(countryCode string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.config.AllowedCountries[strings.ToUpper(countryCode)] = true
}

// RemoveAllowedCountry removes a country from the allowlist
func (g *GeoBlockingMiddleware) RemoveAllowedCountry(countryCode string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	delete(g.config.AllowedCountries, strings.ToUpper(countryCode))
}
