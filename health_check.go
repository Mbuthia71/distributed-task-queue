package taskqueue

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"os/exec"
	"strings"
	"time"
)

// HealthCheckType defines the type of health check to perform.
type HealthCheckType string

const (
	HealthCheckHTTP     HealthCheckType = "http"
	HealthCheckProcess  HealthCheckType = "process"
	HealthCheckLog      HealthCheckType = "log"
	HealthCheckTCP      HealthCheckType = "tcp"
)

// HealthCheck defines a health check configuration for a service.
type HealthCheck struct {
	Endpoint  string         `json:"endpoint"`  // URL for HTTP, port for TCP, process name for process, log path for log
	Type      HealthCheckType `json:"type"`
	Interval  time.Duration  `json:"interval"`
	Timeout   time.Duration  `json:"timeout"`
	Success   string         `json:"success"`   // Log pattern to match for log-based checks
}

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

// PerformHealthCheck executes a health check based on its type.
func (hc *HealthChecker) PerformHealthCheck(check HealthCheck) (bool, error) {
	switch check.Type {
	case HealthCheckHTTP:
		return hc.checkHTTP(check.Endpoint, check.Timeout)
	case HealthCheckTCP:
		return hc.checkTCP(check.Endpoint, check.Timeout)
	case HealthCheckProcess:
		return hc.checkProcess(check.Endpoint)
	case HealthCheckLog:
		return hc.checkLog(check.Endpoint, check.Success)
	default:
		return false, fmt.Errorf("unknown health check type: %s", check.Type)
	}
}

// checkHTTP performs an HTTP health check.
func (hc *HealthChecker) checkHTTP(url string, timeout time.Duration) (bool, error) {
	client := &http.Client{Timeout: timeout}
	resp, err := client.Get(url)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()
	return resp.StatusCode >= 200 && resp.StatusCode < 400, nil
}

// checkTCP performs a TCP connection health check.
func (hc *HealthChecker) checkTCP(address string, timeout time.Duration) (bool, error) {
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	
	conn, err := net.DialTimeout("tcp", address, timeout)
	if err != nil {
		return false, err
	}
	defer conn.Close()
	
	select {
	case <-ctx.Done():
		return false, ctx.Err()
	default:
		return true, nil
	}
}

// checkProcess checks if a process is running by name.
func (hc *HealthChecker) checkProcess(processName string) (bool, error) {
	// Check if process is running using pgrep or similar
	cmd := exec.Command("pgrep", "-x", processName)
	err := cmd.Run()
	if err != nil {
		return false, nil // Process not found
	}
	return true, nil
}

// checkLog checks if a log file contains a success pattern.
func (hc *HealthChecker) checkLog(logPath, successPattern string) (bool, error) {
	cmd := exec.Command("tail", "-n", "100", logPath)
	output, err := cmd.Output()
	if err != nil {
		return false, err
	}
	
	return strings.Contains(string(output), successPattern), nil
}
