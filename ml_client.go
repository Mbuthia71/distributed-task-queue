package taskqueue

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"time"
)

// MLServiceClient handles communication with the ML threat detection service
type MLServiceClient struct {
	baseURL    string
	httpClient *http.Client
}

// NewMLServiceClient creates a new ML service client
func NewMLServiceClient() *MLServiceClient {
	baseURL := os.Getenv("ML_SERVICE_URL")
	if baseURL == "" {
		baseURL = "http://ml-service:8001"
	}
	
	return &MLServiceClient{
		baseURL: baseURL,
		httpClient: &http.Client{
			Timeout: 2 * time.Second, // 2 second timeout for ML assessment
		},
	}
}

// RequestFeatures represents the features extracted from a request
type RequestFeatures struct {
	IP                        string  `json:"ip"`
	UserAgent                 string  `json:"user_agent"`
	Path                      string  `json:"path"`
	Method                    string  `json:"method"`
	ContentLength             int     `json:"content_length"`
	HeaderCount               int     `json:"header_count"`
	QueryParamCount           int     `json:"query_param_count"`
	RequestRatePerMinute      float64 `json:"request_rate_per_minute"`
	FailedRequestsPerMinute   float64 `json:"failed_requests_per_minute"`
	UniquePathsPerMinute      float64 `json:"unique_paths_per_minute"`
	TimeSinceLastRequest      float64 `json:"time_since_last_request"`
	GeographicDistance        float64 `json:"geographic_distance"`
	UserAgentEntropy          float64 `json:"user_agent_entropy"`
	PathEntropy               float64 `json:"path_entropy"`
	ContainsSQLInjection      bool    `json:"contains_sql_injection"`
	ContainsXSS               bool    `json:"contains_xss"`
	ContainsPathTraversal     bool    `json:"contains_path_traversal"`
	ContainsCommandInjection  bool    `json:"contains_command_injection"`
}

// ThreatAssessment represents the ML service's threat assessment
type ThreatAssessment struct {
	IsMalicious      bool     `json:"is_malicious"`
	RiskScore        float64  `json:"risk_score"`
	RiskLevel        string   `json:"risk_level"`
	Confidence       float64  `json:"confidence"`
	DetectedThreats  []string `json:"detected_threats"`
	FeaturesUsed     []string `json:"features_used"`
}

// AssessThreat sends request features to ML service for threat assessment
func (c *MLServiceClient) AssessThreat(features RequestFeatures) (*ThreatAssessment, error) {
	jsonData, err := json.Marshal(features)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal features: %w", err)
	}

	resp, err := c.httpClient.Post(
		c.baseURL+"/assess",
		"application/json",
		bytes.NewBuffer(jsonData),
	)
	if err != nil {
		return nil, fmt.Errorf("failed to call ML service: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("ML service returned status %d: %s", resp.StatusCode, string(body))
	}

	var assessment ThreatAssessment
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read response body: %w", err)
	}
	
	if len(body) == 0 {
		return nil, fmt.Errorf("ML service returned empty response")
	}
	
	if err := json.Unmarshal(body, &assessment); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w (body: %s)", err, string(body))
	}

	return &assessment, nil
}

// HealthCheck checks if the ML service is healthy
func (c *MLServiceClient) HealthCheck() error {
	resp, err := c.httpClient.Get(c.baseURL + "/health")
	if err != nil {
		return fmt.Errorf("ML service health check failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("ML service unhealthy: status %d", resp.StatusCode)
	}

	return nil
}

// FeatureExtractor extracts features from an HTTP request
type FeatureExtractor struct {
	requestHistory map[string][]time.Time
	failedHistory  map[string][]time.Time
	pathHistory   map[string][]string
	lastRequest   map[string]time.Time
}

// NewFeatureExtractor creates a new feature extractor
func NewFeatureExtractor() *FeatureExtractor {
	return &FeatureExtractor{
		requestHistory: make(map[string][]time.Time),
		failedHistory:  make(map[string][]time.Time),
		pathHistory:   make(map[string][]string),
		lastRequest:   make(map[string]time.Time),
	}
}

// ExtractFeatures extracts features from an HTTP request
func (e *FeatureExtractor) ExtractFeatures(r *http.Request, containsSQLi, containsXSS, containsPathTraversal, containsCommandInjection bool) RequestFeatures {
	ip := getClientIP(r)
	now := time.Now()

	// Update request history
	e.requestHistory[ip] = append(e.requestHistory[ip], now)
	
	// Clean old history (older than 1 minute)
	cutoff := now.Add(-time.Minute)
	recent := make([]time.Time, 0)
	for _, t := range e.requestHistory[ip] {
		if t.After(cutoff) {
			recent = append(recent, t)
		}
	}
	e.requestHistory[ip] = recent

	// Calculate request rate
	requestRatePerMinute := float64(len(recent))

	// Calculate time since last request
	timeSinceLastRequest := 0.0
	if lastReq, exists := e.lastRequest[ip]; exists {
		timeSinceLastRequest = now.Sub(lastReq).Seconds()
	}
	e.lastRequest[ip] = now

	// Update path history
	e.pathHistory[ip] = append(e.pathHistory[ip], r.URL.Path)
	
	// Calculate unique paths per minute
	uniquePaths := make(map[string]bool)
	for _, path := range e.pathHistory[ip] {
		uniquePaths[path] = true
	}
	uniquePathsPerMinute := float64(len(uniquePaths))

	// Calculate header count
	headerCount := len(r.Header)

	// Calculate query parameter count
	queryParamCount := len(r.URL.Query())

	// Calculate content length
	contentLength := 0
	if r.ContentLength > 0 {
		contentLength = int(r.ContentLength)
	}

	// Calculate failed requests per minute
	failedCount := len(e.failedHistory[ip])
	failedRequestsPerMinute := float64(failedCount)

	// Calculate entropies (simplified)
	userAgentEntropy := calculateEntropy(r.Header.Get("User-Agent"))
	pathEntropy := calculateEntropy(r.URL.Path)

	// Geographic distance (placeholder - would need GeoIP integration)
	geographicDistance := 0.0

	return RequestFeatures{
		IP:                        ip,
		UserAgent:                 r.Header.Get("User-Agent"),
		Path:                      r.URL.Path,
		Method:                    r.Method,
		ContentLength:             contentLength,
		HeaderCount:               headerCount,
		QueryParamCount:           queryParamCount,
		RequestRatePerMinute:      requestRatePerMinute,
		FailedRequestsPerMinute:   failedRequestsPerMinute,
		UniquePathsPerMinute:      uniquePathsPerMinute,
		TimeSinceLastRequest:      timeSinceLastRequest,
		GeographicDistance:        geographicDistance,
		UserAgentEntropy:          userAgentEntropy,
		PathEntropy:               pathEntropy,
		ContainsSQLInjection:      containsSQLi,
		ContainsXSS:               containsXSS,
		ContainsPathTraversal:     containsPathTraversal,
		ContainsCommandInjection:  containsCommandInjection,
	}
}

// RecordFailedRequest records a failed request for an IP
func (e *FeatureExtractor) RecordFailedRequest(ip string) {
	now := time.Now()
	e.failedHistory[ip] = append(e.failedHistory[ip], now)
	
	// Clean old history
	cutoff := now.Add(-time.Minute)
	recent := make([]time.Time, 0)
	for _, t := range e.failedHistory[ip] {
		if t.After(cutoff) {
			recent = append(recent, t)
		}
	}
	e.failedHistory[ip] = recent
}

// calculateEntropy calculates the Shannon entropy of a string
func calculateEntropy(s string) float64 {
	if s == "" {
		return 0.0
	}

	freq := make(map[rune]float64)
	for _, char := range s {
		freq[char]++
	}

	total := float64(len(s))
	entropy := 0.0

	for _, count := range freq {
		probability := count / total
		if probability > 0 {
			entropy -= probability * log2(probability)
		}
	}

	return entropy
}

// log2 calculates base-2 logarithm
func log2(x float64) float64 {
	const ln2 = 0.6931471805599453
	return math.Log(x) / ln2
}

// MLThreatDetectionMiddleware integrates ML-based threat detection
type MLThreatDetectionMiddleware struct {
	mlClient        *MLServiceClient
	featureExtractor *FeatureExtractor
	enabled         bool
}

// NewMLThreatDetectionMiddleware creates a new ML threat detection middleware
func NewMLThreatDetectionMiddleware() *MLThreatDetectionMiddleware {
	return &MLThreatDetectionMiddleware{
		mlClient:        NewMLServiceClient(),
		featureExtractor: NewFeatureExtractor(),
		enabled:         true,
	}
}

// Middleware returns the ML threat detection middleware function
func (m *MLThreatDetectionMiddleware) Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !m.enabled {
			next(w, r)
			return
		}

		// Check if ML service is available
		if err := m.mlClient.HealthCheck(); err != nil {
			// ML service unavailable, fall back to rule-based protection
			next(w, r)
			return
		}

		// Extract features
		// Note: The WAF middleware would have already detected SQLi, XSS, etc.
		// We pass false here since those would have been blocked already
		features := m.featureExtractor.ExtractFeatures(r, false, false, false, false)

		// Get ML assessment
		assessment, err := m.mlClient.AssessThreat(features)
		if err != nil {
			// ML assessment failed, allow request (fail open)
			next(w, r)
			return
		}

		// Block if assessment indicates malicious
		if assessment.IsMalicious && assessment.RiskScore > 0.7 {
			http.Error(w, "Threat detected by ML analysis", http.StatusForbidden)
			return
		}

		// Add risk score to response header for monitoring
		w.Header().Set("X-Threat-Risk-Score", fmt.Sprintf("%.2f", assessment.RiskScore))
		w.Header().Set("X-Threat-Risk-Level", assessment.RiskLevel)

		next(w, r)
	}
}

// Enable enables the ML threat detection
func (m *MLThreatDetectionMiddleware) Enable() {
	m.enabled = true
}

// Disable disables the ML threat detection
func (m *MLThreatDetectionMiddleware) Disable() {
	m.enabled = false
}
