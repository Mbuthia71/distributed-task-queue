package taskqueue

import (
	"net/http"
	"time"
)

// HealthChecker verifies a deployed app is alive after deploy.
type HealthChecker struct {
	timeout time.Duration
}

func NewHealthChecker() *HealthChecker {
	return &HealthChecker{timeout: 10 * time.Second}
}

// Check returns true if url responds with 2xx/3xx within maxRetries attempts.
// Waits 2*attempt seconds between retries (exponential-ish back-off).
func (hc *HealthChecker) Check(url string, maxRetries int) bool {
	client := &http.Client{
		Timeout: hc.timeout,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			return nil // follow redirects
		},
	}
	for attempt := 0; attempt < maxRetries; attempt++ {
		if attempt > 0 {
			time.Sleep(time.Duration(attempt*2) * time.Second)
		}
		resp, err := client.Get(url)
		if err != nil {
			continue
		}
		resp.Body.Close()
		if resp.StatusCode >= 200 && resp.StatusCode < 400 {
			return true
		}
	}
	return false
}
