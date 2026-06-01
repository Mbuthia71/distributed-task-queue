package taskqueue

import (
	"context"
	"database/sql"
	"fmt"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// ResourceLimit defines CPU, memory, and disk I/O limits for a container.
type ResourceLimit struct {
	CPUCores    float64 // 0.5 = 50% of one core
	MemoryMB    int64   // Memory in MB
	DiskIOBps   int64   // Bytes per second for disk I/O
	NetworkBps  int64   // Bytes per second for network
	PIDLimit    int     // Max processes
	FileLimit   int     // Max open files
}

// ContainerIsolationConfig represents isolation settings for a deployed container.
type ContainerIsolationConfig struct {
	ID              string        `db:"id"`
	DeploymentID    string        `db:"deployment_id"`
	OrgID           string        `db:"org_id"`
	ContainerName   string        `db:"container_name"`
	ResourceLimit   ResourceLimit `db:"-"`
	CPUCores        float64       `db:"cpu_cores"`
	MemoryMB        int64         `db:"memory_mb"`
	DiskIOBps       int64         `db:"disk_io_bps"`
	NetworkBps      int64         `db:"network_bps"`
	PIDLimit        int           `db:"pid_limit"`
	FileLimit       int           `db:"file_limit"`
	CgroupPath      string        `db:"cgroup_path"`
	Status          string        `db:"status"` // active, suspended, failed
	CreatedAt       time.Time     `db:"created_at"`
	UpdatedAt       time.Time     `db:"updated_at"`
}

// IsolationManager manages resource limits and cgroup configuration for containers.
type IsolationManager struct {
	db              *sql.DB
	cgroupV2Path    string // /sys/fs/cgroup for v2
	cgroupV1Path    string // /sys/fs/cgroup for v1
	useCgroupV2     bool
	monitorInterval time.Duration
}

// NewIsolationManager creates a new isolation manager.
func NewIsolationManager(db *sql.DB) *IsolationManager {
	useCgroupV2 := cgroupV2Supported()
	cgroupV2Path := "/sys/fs/cgroup"
	cgroupV1Path := "/sys/fs/cgroup"

	return &IsolationManager{
		db:              db,
		cgroupV2Path:    cgroupV2Path,
		cgroupV1Path:    cgroupV1Path,
		useCgroupV2:     useCgroupV2,
		monitorInterval: 30 * time.Second,
	}
}

// cgroupV2Supported checks if cgroup v2 is available.
func cgroupV2Supported() bool {
	_, err := os.Stat("/sys/fs/cgroup/cgroup.controllers")
	return err == nil
}

// ApplyResourceLimits applies resource limits to a running container using cgroups.
func (im *IsolationManager) ApplyResourceLimits(ctx context.Context, containerName string, limit ResourceLimit) error {
	slog.Info("applying resource limits", "container", containerName, "cpu_cores", limit.CPUCores, "memory_mb", limit.MemoryMB)

	if im.useCgroupV2 {
		return im.applyLimitsV2(ctx, containerName, limit)
	}
	return im.applyLimitsV1(ctx, containerName, limit)
}

// applyLimitsV2 applies resource limits using cgroup v2.
func (im *IsolationManager) applyLimitsV2(ctx context.Context, containerName string, limit ResourceLimit) error {
	cgroupPath := filepath.Join(im.cgroupV2Path, "docker", containerName)

	// Create cgroup if it doesn't exist
	if err := os.MkdirAll(cgroupPath, 0o755); err != nil {
		return fmt.Errorf("failed to create cgroup: %w", err)
	}

	// Set CPU limit (in microseconds)
	cpuMax := int64(limit.CPUCores * 100000) // 100000 = 1 CPU
	if err := im.writeCgroupFile(filepath.Join(cgroupPath, "cpu.max"), fmt.Sprintf("%d 100000", cpuMax)); err != nil {
		slog.Error("failed to set CPU limit", "error", err)
	}

	// Set memory limit
	if err := im.writeCgroupFile(filepath.Join(cgroupPath, "memory.max"), fmt.Sprintf("%d", limit.MemoryMB*1024*1024)); err != nil {
		slog.Error("failed to set memory limit", "error", err)
	}

	// Set I/O limits (if supported)
	if limit.DiskIOBps > 0 {
		if err := im.setIOLimitV2(cgroupPath, limit.DiskIOBps); err != nil {
			slog.Error("failed to set I/O limit", "error", err)
		}
	}

	// Move container process to cgroup
	if err := im.moveContainerToCgroup(ctx, containerName, cgroupPath); err != nil {
		slog.Error("failed to move container to cgroup", "error", err)
	}

	return nil
}

// applyLimitsV1 applies resource limits using cgroup v1.
func (im *IsolationManager) applyLimitsV1(ctx context.Context, containerName string, limit ResourceLimit) error {
	cgroupPath := filepath.Join(im.cgroupV1Path, "docker", containerName)

	// Create cgroup if it doesn't exist
	if err := os.MkdirAll(cgroupPath, 0o755); err != nil {
		return fmt.Errorf("failed to create cgroup: %w", err)
	}

	// Set CPU limit (in microseconds)
	cpuQuota := int64(limit.CPUCores * 100000)
	if err := im.writeCgroupFile(filepath.Join(cgroupPath, "cpu", "cpu.cfs_quota_us"), fmt.Sprintf("%d", cpuQuota)); err != nil {
		slog.Error("failed to set CPU quota", "error", err)
	}

	if err := im.writeCgroupFile(filepath.Join(cgroupPath, "cpu", "cpu.cfs_period_us"), "100000"); err != nil {
		slog.Error("failed to set CPU period", "error", err)
	}

	// Set memory limit
	if err := im.writeCgroupFile(filepath.Join(cgroupPath, "memory", "memory.limit_in_bytes"), fmt.Sprintf("%d", limit.MemoryMB*1024*1024)); err != nil {
		slog.Error("failed to set memory limit", "error", err)
	}

	// Set memory soft limit
	if err := im.writeCgroupFile(filepath.Join(cgroupPath, "memory", "memory.soft_limit_in_bytes"), fmt.Sprintf("%d", (limit.MemoryMB*1024*1024)*80/100)); err != nil {
		slog.Error("failed to set memory soft limit", "error", err)
	}

	// Set I/O limits
	if limit.DiskIOBps > 0 {
		if err := im.setIOLimitV1(cgroupPath, limit.DiskIOBps); err != nil {
			slog.Error("failed to set I/O limit", "error", err)
		}
	}

	// Set PID limit
	if limit.PIDLimit > 0 {
		if err := im.writeCgroupFile(filepath.Join(cgroupPath, "pids", "pids.max"), fmt.Sprintf("%d", limit.PIDLimit)); err != nil {
			slog.Error("failed to set PID limit", "error", err)
		}
	}

	// Move container process to cgroup
	if err := im.moveContainerToCgroup(ctx, containerName, cgroupPath); err != nil {
		slog.Error("failed to move container to cgroup", "error", err)
	}

	return nil
}

// writeCgroupFile writes a value to a cgroup file.
func (im *IsolationManager) writeCgroupFile(path, value string) error {
	return os.WriteFile(path, []byte(value), 0o644)
}

// setIOLimitV2 sets I/O limits for cgroup v2.
func (im *IsolationManager) setIOLimitV2(cgroupPath string, bps int64) error {
	// Get device major:minor for root filesystem
	devices, err := im.getBlockDevices()
	if err != nil {
		return err
	}

	for _, device := range devices {
		ioMax := fmt.Sprintf("%s rbps=%d wbps=%d", device, bps, bps)
		if err := im.writeCgroupFile(filepath.Join(cgroupPath, "io.max"), ioMax); err != nil {
			slog.Error("failed to set io.max", "device", device, "error", err)
		}
	}
	return nil
}

// setIOLimitV1 sets I/O limits for cgroup v1.
func (im *IsolationManager) setIOLimitV1(cgroupPath string, bps int64) error {
	// Get device major:minor for root filesystem
	devices, err := im.getBlockDevices()
	if err != nil {
		return err
	}

	for _, device := range devices {
		// Set read and write limits
		readLimit := fmt.Sprintf("%s %d", device, bps)
		writeLimit := fmt.Sprintf("%s %d", device, bps)

		if err := im.writeCgroupFile(filepath.Join(cgroupPath, "blkio", "blkio.throttle.read_bps_device"), readLimit); err != nil {
			slog.Error("failed to set read limit", "error", err)
		}
		if err := im.writeCgroupFile(filepath.Join(cgroupPath, "blkio", "blkio.throttle.write_bps_device"), writeLimit); err != nil {
			slog.Error("failed to set write limit", "error", err)
		}
	}
	return nil
}

// getBlockDevices returns the major:minor device numbers for block devices.
func (im *IsolationManager) getBlockDevices() ([]string, error) {
	// For simplicity, return common root device
	// In production, would parse /proc/mounts to find actual device
	return []string{"8:0", "253:0"}, nil // /dev/sda, /dev/dm-0
}

// moveContainerToCgroup moves a container's processes to a cgroup.
func (im *IsolationManager) moveContainerToCgroup(ctx context.Context, containerName string, cgroupPath string) error {
	// Get container PID
	cmd := exec.CommandContext(ctx, "docker", "inspect", "-f", "{{.State.Pid}}", containerName)
	output, err := cmd.Output()
	if err != nil {
		return fmt.Errorf("failed to get container PID: %w", err)
	}

	pidStr := strings.TrimSpace(string(output))
	if pidStr == "0" || pidStr == "" {
		return fmt.Errorf("container not running: %s", containerName)
	}

	// Write PID to cgroup.procs
	procsFile := filepath.Join(cgroupPath, "cgroup.procs")
	if im.useCgroupV2 {
		procsFile = filepath.Join(cgroupPath, "cgroup.procs")
	} else {
		procsFile = filepath.Join(cgroupPath, "tasks")
	}

	return im.writeCgroupFile(procsFile, pidStr)
}

// StoreIsolationConfig stores isolation configuration in the database.
func (im *IsolationManager) StoreIsolationConfig(ctx context.Context, config *ContainerIsolationConfig) error {
	query := `
		INSERT INTO container_isolation_configs 
		(id, deployment_id, org_id, container_name, cpu_cores, memory_mb, disk_io_bps, network_bps, pid_limit, file_limit, cgroup_path, status, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())
		ON CONFLICT (deployment_id) DO UPDATE
		SET cpu_cores = $5, memory_mb = $6, disk_io_bps = $7, network_bps = $8, pid_limit = $9, file_limit = $10, status = $12, updated_at = NOW()
	`
	_, err := im.db.ExecContext(ctx, query,
		config.ID, config.DeploymentID, config.OrgID, config.ContainerName,
		config.CPUCores, config.MemoryMB, config.DiskIOBps, config.NetworkBps,
		config.PIDLimit, config.FileLimit, config.CgroupPath, config.Status)
	if err != nil {
		slog.Error("failed to store isolation config", "deployment_id", config.DeploymentID, "error", err)
		return err
	}

	return nil
}

// GetIsolationConfig retrieves isolation configuration for a deployment.
func (im *IsolationManager) GetIsolationConfig(ctx context.Context, deploymentID string) (*ContainerIsolationConfig, error) {
	query := `
		SELECT id, deployment_id, org_id, container_name, cpu_cores, memory_mb, disk_io_bps, network_bps, pid_limit, file_limit, cgroup_path, status, created_at, updated_at
		FROM container_isolation_configs
		WHERE deployment_id = $1
	`
	var config ContainerIsolationConfig
	err := im.db.QueryRowContext(ctx, query, deploymentID).Scan(
		&config.ID, &config.DeploymentID, &config.OrgID, &config.ContainerName,
		&config.CPUCores, &config.MemoryMB, &config.DiskIOBps, &config.NetworkBps,
		&config.PIDLimit, &config.FileLimit, &config.CgroupPath, &config.Status,
		&config.CreatedAt, &config.UpdatedAt)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("no isolation config found for deployment: %s", deploymentID)
		}
		return nil, err
	}

	config.ResourceLimit = ResourceLimit{
		CPUCores:   config.CPUCores,
		MemoryMB:   config.MemoryMB,
		DiskIOBps:  config.DiskIOBps,
		NetworkBps: config.NetworkBps,
		PIDLimit:   config.PIDLimit,
		FileLimit:  config.FileLimit,
	}

	return &config, nil
}

// MonitorResourceUsage monitors actual resource usage and enforces limits.
func (im *IsolationManager) MonitorResourceUsage(ctx context.Context) {
	ticker := time.NewTicker(im.monitorInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			im.checkAndEnforceResourceLimits(ctx)
		}
	}
}

// checkAndEnforceResourceLimits checks resource usage and enforces limits.
func (im *IsolationManager) checkAndEnforceResourceLimits(ctx context.Context) {
	query := `
		SELECT id, deployment_id, org_id, container_name, cpu_cores, memory_mb, disk_io_bps, network_bps, pid_limit, file_limit, cgroup_path, status, created_at, updated_at
		FROM container_isolation_configs
		WHERE status = 'active'
	`
	rows, err := im.db.QueryContext(ctx, query)
	if err != nil {
		slog.Error("failed to query isolation configs", "error", err)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var config ContainerIsolationConfig
		if err := rows.Scan(
			&config.ID, &config.DeploymentID, &config.OrgID, &config.ContainerName,
			&config.CPUCores, &config.MemoryMB, &config.DiskIOBps, &config.NetworkBps,
			&config.PIDLimit, &config.FileLimit, &config.CgroupPath, &config.Status,
			&config.CreatedAt, &config.UpdatedAt); err != nil {
			slog.Error("failed to scan isolation config", "error", err)
			continue
		}

		// Check if container is still running
		cmd := exec.CommandContext(ctx, "docker", "ps", "-q", "-f", fmt.Sprintf("name=%s", config.ContainerName))
		output, err := cmd.Output()
		if err != nil || len(output) == 0 {
			// Container not running, mark as inactive
			_ = im.updateIsolationStatus(ctx, config.ID, "inactive")
			continue
		}

		// Get memory usage
		memUsage, err := im.getContainerMemoryUsage(ctx, config.ContainerName)
		if err == nil && memUsage > config.MemoryMB*1024*1024 {
			slog.Warn("container exceeding memory limit", "container", config.ContainerName, "usage_mb", memUsage/(1024*1024), "limit_mb", config.MemoryMB)
			// Could trigger OOM killer or pause container
		}

		// Get CPU usage
		cpuUsage, err := im.getContainerCPUUsage(ctx, config.ContainerName)
		if err == nil && cpuUsage > config.CPUCores {
			slog.Warn("container exceeding CPU limit", "container", config.ContainerName, "usage_cores", cpuUsage, "limit_cores", config.CPUCores)
		}
	}
}

// getContainerMemoryUsage gets current memory usage from cgroup.
func (im *IsolationManager) getContainerMemoryUsage(ctx context.Context, containerName string) (int64, error) {
	cgroupPath := filepath.Join(im.cgroupV2Path, "docker", containerName)
	memFile := filepath.Join(cgroupPath, "memory.current")

	if im.useCgroupV2 {
		memFile = filepath.Join(cgroupPath, "memory.current")
	} else {
		memFile = filepath.Join(cgroupPath, "memory", "memory.usage_in_bytes")
	}

	data, err := os.ReadFile(memFile)
	if err != nil {
		return 0, err
	}

	usage, err := strconv.ParseInt(strings.TrimSpace(string(data)), 10, 64)
	return usage, err
}

// getContainerCPUUsage gets current CPU usage from cgroup.
func (im *IsolationManager) getContainerCPUUsage(ctx context.Context, containerName string) (float64, error) {
	cgroupPath := filepath.Join(im.cgroupV2Path, "docker", containerName)

	if im.useCgroupV2 {
		// Read cpu.stat for v2
		cpuFile := filepath.Join(cgroupPath, "cpu.stat")
		data, err := os.ReadFile(cpuFile)
		if err != nil {
			return 0, err
		}

		// Parse usage_usec from cpu.stat
		for _, line := range strings.Split(string(data), "\n") {
			if strings.HasPrefix(line, "usage_usec") {
				parts := strings.Fields(line)
				if len(parts) >= 2 {
					usec, _ := strconv.ParseInt(parts[1], 10, 64)
					return float64(usec) / 1000000.0, nil // Convert to seconds
				}
			}
		}
	} else {
		// Read cpuacct.usage for v1
		cpuFile := filepath.Join(cgroupPath, "cpuacct", "cpuacct.usage")
		data, err := os.ReadFile(cpuFile)
		if err != nil {
			return 0, err
		}

		nsec, _ := strconv.ParseInt(strings.TrimSpace(string(data)), 10, 64)
		return float64(nsec) / 1000000000.0, nil // Convert to seconds
	}

	return 0, fmt.Errorf("could not parse CPU usage")
}

// updateIsolationStatus updates the status of an isolation config.
func (im *IsolationManager) updateIsolationStatus(ctx context.Context, configID, status string) error {
	query := `UPDATE container_isolation_configs SET status = $1, updated_at = NOW() WHERE id = $2`
	_, err := im.db.ExecContext(ctx, query, status, configID)
	return err
}

// GetResourceLimitForPlan returns default resource limits based on plan.
func GetResourceLimitForPlan(planID string) ResourceLimit {
	limits := map[string]ResourceLimit{
		"starter": {
			CPUCores:   0.5,
			MemoryMB:   512,
			DiskIOBps:  10485760,  // 10 MB/s
			NetworkBps: 10485760,  // 10 MB/s
			PIDLimit:   100,
			FileLimit:  1024,
		},
		"pro": {
			CPUCores:   2.0,
			MemoryMB:   2048,
			DiskIOBps:  52428800,  // 50 MB/s
			NetworkBps: 52428800,  // 50 MB/s
			PIDLimit:   500,
			FileLimit:  4096,
		},
		"enterprise": {
			CPUCores:   4.0,
			MemoryMB:   8192,
			DiskIOBps:  262144000, // 250 MB/s
			NetworkBps: 262144000, // 250 MB/s
			PIDLimit:   2000,
			FileLimit:  16384,
		},
	}

	if limit, ok := limits[planID]; ok {
		return limit
	}

	// Default to starter
	return limits["starter"]
}
