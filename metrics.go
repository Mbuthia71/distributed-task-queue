package taskqueue

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log/slog"
	"os/exec"
	"strconv"
	"strings"
	"time"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
)

// Package-level Prometheus metrics.
// promauto registers them with the default registry automatically.
var (
	MetricJobsQueuedTotal = promauto.NewCounter(prometheus.CounterOpts{
		Name: "jobs_queued_total",
		Help: "Total number of jobs pushed to the queue.",
	})

	MetricJobsCompletedTotal = promauto.NewCounter(prometheus.CounterOpts{
		Name: "jobs_completed_total",
		Help: "Total number of jobs completed successfully.",
	})

	MetricJobsFailedTotal = promauto.NewCounter(prometheus.CounterOpts{
		Name: "jobs_failed_total",
		Help: "Total number of jobs that failed (exhausted retries or error).",
	})

	MetricWorkerPoolSize = promauto.NewGauge(prometheus.GaugeOpts{
		Name: "worker_pool_size",
		Help: "Number of worker goroutines currently running.",
	})

	// Usage-based billing metrics
	MetricCPUSecondsTotal = promauto.NewCounterVec(prometheus.CounterOpts{
		Name: "cpu_seconds_total",
		Help: "Total CPU seconds consumed per organization.",
	}, []string{"org_id"})

	MetricMemoryMBTotal = promauto.NewCounterVec(prometheus.CounterOpts{
		Name: "memory_mb_total",
		Help: "Total memory (MB) consumed per organization.",
	}, []string{"org_id"})

	MetricBandwidthBytesTotal = promauto.NewCounterVec(prometheus.CounterOpts{
		Name: "bandwidth_bytes_total",
		Help: "Total bandwidth (bytes) consumed per organization.",
	}, []string{"org_id"})

	MetricEmailsSentTotal = promauto.NewCounterVec(prometheus.CounterOpts{
		Name: "emails_sent_total",
		Help: "Total emails sent per organization.",
	}, []string{"org_id"})

	MetricSMSSentTotal = promauto.NewCounterVec(prometheus.CounterOpts{
		Name: "sms_sent_total",
		Help: "Total SMS messages sent per organization.",
	}, []string{"org_id"})

	// Deployment metrics
	MetricDeploymentBuildSeconds = promauto.NewHistogramVec(prometheus.HistogramOpts{
		Name:    "deployment_build_seconds",
		Help:    "Deployment build time in seconds",
		Buckets: []float64{10, 30, 60, 120, 300, 600, 1800},
	}, []string{"org_id", "framework"})

	MetricDeploymentSuccessRate = promauto.NewGaugeVec(prometheus.GaugeOpts{
		Name: "deployment_success_rate",
		Help: "Deployment success rate (0-1) per organization",
	}, []string{"org_id"})

	MetricDeploymentsTotal = promauto.NewCounterVec(prometheus.CounterOpts{
		Name: "deployments_total",
		Help: "Total number of deployments per organization",
	}, []string{"org_id", "status"})
)

// UsageMetric represents a single usage event for an organization.
type UsageMetric struct {
	OrgID       string    `db:"org_id"`
	MetricType  string    `db:"metric_type"` // cpu_seconds, memory_mb, bandwidth_bytes, emails_sent, sms_sent
	Value       float64   `db:"value"`
	DeploymentID string   `db:"deployment_id"`
	Timestamp   time.Time `db:"timestamp"`
}

// DailyUsageAggregate represents aggregated usage for a single day.
type DailyUsageAggregate struct {
	OrgID         string    `db:"org_id"`
	MetricType    string    `db:"metric_type"`
	Date          time.Time `db:"date"`
	TotalValue    float64   `db:"total_value"`
	EventCount    int       `db:"event_count"`
	CreatedAt     time.Time `db:"created_at"`
}

// TelemetryEngine tracks and aggregates usage metrics for billing.
type TelemetryEngine struct {
	db *sql.DB
}

// NewTelemetryEngine creates a new telemetry engine.
func NewTelemetryEngine(db *sql.DB) *TelemetryEngine {
	return &TelemetryEngine{db: db}
}

// RecordMetric records a single usage metric event.
func (te *TelemetryEngine) RecordMetric(ctx context.Context, orgID, metricType, deploymentID string, value float64) error {
	query := `
		INSERT INTO usage_metrics (org_id, metric_type, value, deployment_id, timestamp)
		VALUES ($1, $2, $3, $4, NOW())
	`
	_, err := te.db.ExecContext(ctx, query, orgID, metricType, value, deploymentID)
	if err != nil {
		slog.Error("failed to record metric", "org_id", orgID, "metric_type", metricType, "error", err)
		return err
	}

	// Update Prometheus metrics
	switch metricType {
	case "cpu_seconds":
		MetricCPUSecondsTotal.WithLabelValues(orgID).Add(value)
	case "memory_mb":
		MetricMemoryMBTotal.WithLabelValues(orgID).Add(value)
	case "bandwidth_bytes":
		MetricBandwidthBytesTotal.WithLabelValues(orgID).Add(value)
	case "emails_sent":
		MetricEmailsSentTotal.WithLabelValues(orgID).Add(value)
	case "sms_sent":
		MetricSMSSentTotal.WithLabelValues(orgID).Add(value)
	}

	return nil
}

// AggregateDaily aggregates all metrics from the previous day into daily summaries.
// This should be called once per day (e.g., via cron at midnight UTC).
func (te *TelemetryEngine) AggregateDaily(ctx context.Context) error {
	yesterday := time.Now().UTC().AddDate(0, 0, -1)
	startOfDay := time.Date(yesterday.Year(), yesterday.Month(), yesterday.Day(), 0, 0, 0, 0, time.UTC)
	endOfDay := startOfDay.AddDate(0, 0, 1)

	// Get all unique org_id + metric_type combinations from yesterday
	query := `
		SELECT DISTINCT org_id, metric_type
		FROM usage_metrics
		WHERE timestamp >= $1 AND timestamp < $2
	`
	rows, err := te.db.QueryContext(ctx, query, startOfDay, endOfDay)
	if err != nil {
		slog.Error("failed to query metrics for aggregation", "error", err)
		return err
	}
	defer rows.Close()

	for rows.Next() {
		var orgID, metricType string
		if err := rows.Scan(&orgID, &metricType); err != nil {
			slog.Error("failed to scan metric row", "error", err)
			continue
		}

		// Aggregate this org + metric combination
		if err := te.aggregateMetric(ctx, orgID, metricType, startOfDay); err != nil {
			slog.Error("failed to aggregate metric", "org_id", orgID, "metric_type", metricType, "error", err)
		}
	}

	return rows.Err()
}

// aggregateMetric aggregates a specific org + metric_type for a given day.
func (te *TelemetryEngine) aggregateMetric(ctx context.Context, orgID, metricType string, date time.Time) error {
	startOfDay := date
	endOfDay := date.AddDate(0, 0, 1)

	// Sum all values for this org + metric_type on this day
	sumQuery := `
		SELECT COALESCE(SUM(value), 0), COUNT(*)
		FROM usage_metrics
		WHERE org_id = $1 AND metric_type = $2
		  AND timestamp >= $3 AND timestamp < $4
	`
	var totalValue float64
	var eventCount int
	if err := te.db.QueryRowContext(ctx, sumQuery, orgID, metricType, startOfDay, endOfDay).Scan(&totalValue, &eventCount); err != nil {
		return err
	}

	// Insert or update daily aggregate
	upsertQuery := `
		INSERT INTO daily_usage_aggregates (org_id, metric_type, date, total_value, event_count, created_at)
		VALUES ($1, $2, $3, $4, $5, NOW())
		ON CONFLICT (org_id, metric_type, date) DO UPDATE
		SET total_value = $4, event_count = $5, created_at = NOW()
	`
	_, err := te.db.ExecContext(ctx, upsertQuery, orgID, metricType, startOfDay, totalValue, eventCount)
	return err
}

// GetMonthlyUsage returns aggregated usage for a specific month.
func (te *TelemetryEngine) GetMonthlyUsage(ctx context.Context, orgID string, year int, month time.Month) (map[string]float64, error) {
	startOfMonth := time.Date(year, month, 1, 0, 0, 0, 0, time.UTC)
	endOfMonth := startOfMonth.AddDate(0, 1, 0)

	query := `
		SELECT metric_type, SUM(total_value)
		FROM daily_usage_aggregates
		WHERE org_id = $1 AND date >= $2 AND date < $3
		GROUP BY metric_type
	`
	rows, err := te.db.QueryContext(ctx, query, orgID, startOfMonth, endOfMonth)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	usage := make(map[string]float64)
	for rows.Next() {
		var metricType string
		var value float64
		if err := rows.Scan(&metricType, &value); err != nil {
			return nil, err
		}
		usage[metricType] = value
	}

	return usage, rows.Err()
}

// CheckQuotaExceeded checks if an organization has exceeded its quota for a given metric.
// Returns (exceeded, currentValue, limit, error).
func (te *TelemetryEngine) CheckQuotaExceeded(ctx context.Context, orgID string, planID string) (bool, map[string]float64, map[string]float64, error) {
	// Get current month's usage
	now := time.Now().UTC()
	currentUsage, err := te.GetMonthlyUsage(ctx, orgID, now.Year(), now.Month())
	if err != nil {
		return false, nil, nil, err
	}

	// Get plan quotas (would be fetched from billing_plans table)
	quotas := getPlanQuotas(planID)

	// Check if any metric exceeds quota
	for metricType, limit := range quotas {
		if currentUsage[metricType] > limit {
			return true, currentUsage, quotas, nil
		}
	}

	return false, currentUsage, quotas, nil
}

// getPlanQuotas returns the usage quotas for a given plan.
// This would typically be fetched from the database, but for now we hardcode common plans.
func getPlanQuotas(planID string) map[string]float64 {
	quotas := map[string]float64{
		"cpu_seconds":    3600,      // 1 hour of CPU per month
		"memory_mb":      10240,     // 10 GB memory per month
		"bandwidth_bytes": 1073741824, // 1 GB bandwidth per month
		"emails_sent":    1000,      // 1000 emails per month
		"sms_sent":       100,       // 100 SMS per month
	}

	// Override based on plan
	switch planID {
	case "starter":
		// Default quotas above
	case "pro":
		quotas["cpu_seconds"] = 36000      // 10 hours
		quotas["memory_mb"] = 102400       // 100 GB
		quotas["bandwidth_bytes"] = 10737418240 // 10 GB
		quotas["emails_sent"] = 10000
		quotas["sms_sent"] = 1000
	case "enterprise":
		quotas["cpu_seconds"] = 360000     // 100 hours
		quotas["memory_mb"] = 1048576      // 1 TB
		quotas["bandwidth_bytes"] = 107374182400 // 100 GB
		quotas["emails_sent"] = 100000
		quotas["sms_sent"] = 10000
	}

	return quotas
}

// SuspendOrgIfQuotaExceeded checks and suspends an organization if quotas are exceeded.
func (te *TelemetryEngine) SuspendOrgIfQuotaExceeded(ctx context.Context, orgID string, planID string) error {
	exceeded, _, _, err := te.CheckQuotaExceeded(ctx, orgID, planID)
	if err != nil {
		return err
	}

	if exceeded {
		// Suspend the organization
		query := `UPDATE organizations SET status = 'suspended' WHERE id = $1`
		_, err := te.db.ExecContext(ctx, query, orgID)
		if err != nil {
			slog.Error("failed to suspend organization", "org_id", orgID, "error", err)
			return err
		}
		slog.Info("organization suspended due to quota exceeded", "org_id", orgID)
	}

	return nil
}

// RecordDeploymentMetric records deployment-specific metrics.
func (te *TelemetryEngine) RecordDeploymentMetric(ctx context.Context, orgID, framework, status string, buildSeconds float64) {
	MetricDeploymentBuildSeconds.WithLabelValues(orgID, framework).Observe(buildSeconds)
	MetricDeploymentsTotal.WithLabelValues(orgID, status).Inc()

	// Update success rate
	te.updateDeploymentSuccessRate(ctx, orgID)
}

// updateDeploymentSuccessRate calculates and updates the deployment success rate for an org.
func (te *TelemetryEngine) updateDeploymentSuccessRate(ctx context.Context, orgID string) {
	// Get total deployments and successful deployments
	var total, successful int
	te.db.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM deployments WHERE org_id = $1`, orgID).Scan(&total)
	te.db.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM deployments WHERE org_id = $1 AND status = 'live'`, orgID).Scan(&successful)

	if total > 0 {
		rate := float64(successful) / float64(total)
		MetricDeploymentSuccessRate.WithLabelValues(orgID).Set(rate)
	}
}

// --- Container Metrics Collection ----------------------------------------------

// MetricsCollector gathers resource usage metrics from Docker containers
type MetricsCollector struct {
	pg *PostgresStore
}

// NewMetricsCollector creates a new metrics collector
func NewMetricsCollector(pg *PostgresStore) *MetricsCollector {
	return &MetricsCollector{pg: pg}
}

// CollectContainerMetrics gathers metrics for a specific Docker container
func (mc *MetricsCollector) CollectContainerMetrics(containerName string) (DeploymentMetrics, error) {
	// Get container stats using docker stats command
	cmd := exec.Command("docker", "stats", containerName, "--no-stream", "--format", "json")
	output, err := cmd.CombinedOutput()
	if err != nil {
		return DeploymentMetrics{}, fmt.Errorf("docker stats failed: %w, output: %s", err, string(output))
	}

	// Parse docker stats output
	var stats map[string]interface{}
	if err := json.Unmarshal(output, &stats); err != nil {
		// Fallback to text format parsing if JSON fails
		return mc.parseTextStats(string(output))
	}

	return mc.parseDockerStats(stats), nil
}

// parseDockerStats parses the JSON output from docker stats
func (mc *MetricsCollector) parseDockerStats(stats map[string]interface{}) DeploymentMetrics {
	cpuPercent := 0.0
	memoryMB := 0
	memoryPercent := 0.0
	networkInMB := 0
	networkOutMB := 0

	// Parse CPU percentage
	if cpuStr, ok := stats["CPUPerc"].(string); ok {
		cpuPercent = parsePercentage(cpuStr)
	}

	// Parse memory usage
	if memUsage, ok := stats["MemUsage"].(string); ok {
		parts := strings.Split(memUsage, "/")
		if len(parts) > 0 {
			memoryMB = parseMemoryMB(parts[0])
		}
		if len(parts) > 1 {
			totalMB := parseMemoryMB(parts[1])
			if totalMB > 0 {
				memoryPercent = float64(memoryMB) / float64(totalMB) * 100
			}
		}
	}

	// Parse memory percentage if available directly
	if memPerc, ok := stats["MemPerc"].(string); ok {
		memoryPercent = parsePercentage(memPerc)
	}

	// Parse network I/O
	if netIO, ok := stats["NetIO"].(string); ok {
		parts := strings.Split(netIO, "/")
		if len(parts) >= 2 {
			networkInMB = parseMemoryMB(parts[0])
			networkOutMB = parseMemoryMB(parts[1])
		}
	}

	return DeploymentMetrics{
		CPUPercent:    cpuPercent,
		MemoryMB:      memoryMB,
		MemoryPercent: memoryPercent,
		NetworkInMB:   networkInMB,
		NetworkOutMB:  networkOutMB,
		Timestamp:     time.Now(),
	}
}

// parseTextStats parses the text format output from docker stats (fallback)
func (mc *MetricsCollector) parseTextStats(output string) (DeploymentMetrics, error) {
	// Docker stats text format: "NAME CPU % MEM USAGE / LIMIT MEM % NET I/O BLOCK I/O PIDS"
	fields := strings.Fields(output)
	if len(fields) < 8 {
		return DeploymentMetrics{}, fmt.Errorf("invalid docker stats output format")
	}

	cpuPercent := parsePercentage(fields[1])
	memoryMB := parseMemoryMB(fields[2])
	memoryPercent := parsePercentage(fields[4])
	networkIO := strings.Split(fields[5], "/")
	networkInMB := 0
	networkOutMB := 0
	if len(networkIO) >= 2 {
		networkInMB = parseMemoryMB(networkIO[0])
		networkOutMB = parseMemoryMB(networkIO[1])
	}

	return DeploymentMetrics{
		CPUPercent:    cpuPercent,
		MemoryMB:      memoryMB,
		MemoryPercent: memoryPercent,
		NetworkInMB:   networkInMB,
		NetworkOutMB:  networkOutMB,
		Timestamp:     time.Now(),
	}, nil
}

// parsePercentage extracts percentage value from strings like "12.34%"
func parsePercentage(s string) float64 {
	s = strings.TrimSuffix(s, "%")
	s = strings.TrimSpace(s)
	val, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return 0.0
	}
	return val
}

// parseMemoryMB extracts memory value in MB from strings like "512MiB", "1GiB", "256MB"
func parseMemoryMB(s string) int {
	s = strings.TrimSpace(s)
	s = strings.ToUpper(s)

	var value float64
	var unit string

	// Extract numeric value and unit
	for i, r := range s {
		if r >= '0' && r <= '9' || r == '.' {
			continue
		}
		value, _ = strconv.ParseFloat(s[:i], 64)
		unit = s[i:]
		break
	}

	if value == 0 {
		return 0
	}

	switch unit {
	case "B", "BYTE":
		return int(value / 1024 / 1024)
	case "KB", "KIB":
		return int(value / 1024)
	case "MB", "MIB":
		return int(value)
	case "GB", "GIB":
		return int(value * 1024)
	case "TB", "TIB":
		return int(value * 1024 * 1024)
	default:
		return int(value)
	}
}

// CollectAndStoreMetrics collects metrics for a deployment and stores them in the database
func (mc *MetricsCollector) CollectAndStoreMetrics(deploymentID, orgID, containerName string) error {
	metrics, err := mc.CollectContainerMetrics(containerName)
	if err != nil {
		return err
	}

	metrics.ID = GenerateID()
	metrics.DeploymentID = deploymentID
	metrics.OrgID = orgID

	return mc.pg.CreateDeploymentMetrics(metrics)
}

// StartMetricsCollection starts a background goroutine to collect metrics periodically
func (mc *MetricsCollector) StartMetricsCollection(deploymentID, orgID, containerName string, interval time.Duration) {
	ticker := time.NewTicker(interval)
	go func() {
		for range ticker.C {
			_ = mc.CollectAndStoreMetrics(deploymentID, orgID, containerName)
		}
	}()
}

// CollectAllDeploymentsMetrics collects metrics for all active deployments
func (mc *MetricsCollector) CollectAllDeploymentsMetrics(ctx context.Context) error {
	// Get all live deployments
	deployments, err := mc.pg.ListDeployments(ctx, "", 1000, 0)
	if err != nil {
		return err
	}

	for _, deployment := range deployments {
		if deployment.Status != "live" {
			continue
		}

		// Generate container name from deployment slug
		containerName := "sc-svc-" + deployment.Slug
		
		// Collect and store metrics
		_ = mc.CollectAndStoreMetrics(deployment.ID, deployment.OrgID, containerName)
	}

	return nil
}

// GetContainerDiskUsage gets disk usage for a container's filesystem
func (mc *MetricsCollector) GetContainerDiskUsage(containerName string) (int, error) {
	cmd := exec.Command("docker", "exec", containerName, "df", "-h", "/")
	output, err := cmd.CombinedOutput()
	if err != nil {
		return 0, fmt.Errorf("docker exec df failed: %w", err)
	}

	// Parse df output to get disk usage
	lines := strings.Split(string(output), "\n")
	if len(lines) < 2 {
		return 0, fmt.Errorf("invalid df output")
	}

	fields := strings.Fields(lines[1])
	if len(fields) < 4 {
		return 0, fmt.Errorf("invalid df format")
	}

	// Get used space (field 2)
	return parseMemoryMB(fields[2]), nil
}
