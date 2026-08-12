package taskqueue

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// BackupManager handles automated database backups
type BackupManager struct {
	dbHost     string
	dbPort     string
	dbName     string
	dbUser     string
	dbPassword string
	backupDir  string
	retention  int // number of days to keep backups
}

// NewBackupManager creates a new backup manager
func NewBackupManager(dbHost, dbPort, dbName, dbUser, dbPassword, backupDir string, retentionDays int) *BackupManager {
	return &BackupManager{
		dbHost:     dbHost,
		dbPort:     dbPort,
		dbName:     dbName,
		dbUser:     dbUser,
		dbPassword: dbPassword,
		backupDir:  backupDir,
		retention:  retentionDays,
	}
}

// NewBackupManagerFromEnv creates a backup manager from environment variables
func NewBackupManagerFromEnv() (*BackupManager, error) {
	dbHost := os.Getenv("DB_HOST")
	if dbHost == "" {
		dbHost = "localhost"
	}
	dbPort := os.Getenv("DB_PORT")
	if dbPort == "" {
		dbPort = "5432"
	}
	dbName := os.Getenv("DB_NAME")
	if dbName == "" {
		return nil, fmt.Errorf("DB_NAME environment variable not set")
	}
	dbUser := os.Getenv("DB_USER")
	if dbUser == "" {
		return nil, fmt.Errorf("DB_USER environment variable not set")
	}
	dbPassword := os.Getenv("DB_PASSWORD")
	if dbPassword == "" {
		return nil, fmt.Errorf("DB_PASSWORD environment variable not set")
	}
	backupDir := os.Getenv("BACKUP_DIR")
	if backupDir == "" {
		backupDir = "/var/backups/postgresql"
	}
	retention := 7 // default 7 days

	return NewBackupManager(dbHost, dbPort, dbName, dbUser, dbPassword, backupDir, retention), nil
}

// CreateBackup creates a new database backup
func (bm *BackupManager) CreateBackup() (string, error) {
	// Ensure backup directory exists
	if err := os.MkdirAll(bm.backupDir, 0o755); err != nil {
		return "", fmt.Errorf("failed to create backup directory: %w", err)
	}

	// Generate backup filename with timestamp
	timestamp := time.Now().Format("20060102-150405")
	backupFile := filepath.Join(bm.backupDir, fmt.Sprintf("%s-%s.sql.gz", bm.dbName, timestamp))

	// Set PGPASSWORD environment variable for pg_dump
	env := []string{
		fmt.Sprintf("PGPASSWORD=%s", bm.dbPassword),
	}

	// Run pg_dump to create backup
	cmd := exec.Command("pg_dump",
		"-h", bm.dbHost,
		"-p", bm.dbPort,
		"-U", bm.dbUser,
		"-d", bm.dbName,
		"-F", "p", // plain text format
		"--no-owner",
		"--no-acl",
	)
	cmd.Env = env

	// Compress the output using gzip
	gzipCmd := exec.Command("gzip")
	gzipCmd.Stdin, _ = cmd.StdoutPipe()
	gzipCmd.Stdout, _ = os.Create(backupFile)

	if err := gzipCmd.Start(); err != nil {
		return "", fmt.Errorf("failed to start gzip: %w", err)
	}

	if err := cmd.Run(); err != nil {
		return "", fmt.Errorf("pg_dump failed: %w", err)
	}

	if err := gzipCmd.Wait(); err != nil {
		return "", fmt.Errorf("gzip failed: %w", err)
	}

	return backupFile, nil
}

// RestoreBackup restores a database from a backup file
func (bm *BackupManager) RestoreBackup(backupFile string) error {
	// Check if backup file exists
	if _, err := os.Stat(backupFile); os.IsNotExist(err) {
		return fmt.Errorf("backup file does not exist: %s", backupFile)
	}

	// Set PGPASSWORD environment variable for psql
	env := []string{
		fmt.Sprintf("PGPASSWORD=%s", bm.dbPassword),
	}

	// Decompress and restore using gunzip and psql
	gunzipCmd := exec.Command("gunzip", "-c", backupFile)
	psqlCmd := exec.Command("psql",
		"-h", bm.dbHost,
		"-p", bm.dbPort,
		"-U", bm.dbUser,
		"-d", bm.dbName,
	)
	psqlCmd.Stdin, _ = gunzipCmd.StdoutPipe()
	psqlCmd.Env = env

	if err := psqlCmd.Start(); err != nil {
		return fmt.Errorf("failed to start psql: %w", err)
	}

	if err := gunzipCmd.Run(); err != nil {
		return fmt.Errorf("gunzip failed: %w", err)
	}

	if err := psqlCmd.Wait(); err != nil {
		return fmt.Errorf("psql failed: %w", err)
	}

	return nil
}

// ListBackups lists all backup files in the backup directory
func (bm *BackupManager) ListBackups() ([]string, error) {
	pattern := filepath.Join(bm.backupDir, fmt.Sprintf("%s-*.sql.gz", bm.dbName))
	matches, err := filepath.Glob(pattern)
	if err != nil {
		return nil, fmt.Errorf("failed to list backups: %w", err)
	}
	return matches, nil
}

// CleanupOldBackups removes backups older than the retention period
func (bm *BackupManager) CleanupOldBackups() error {
	backups, err := bm.ListBackups()
	if err != nil {
		return err
	}

	cutoff := time.Now().AddDate(0, 0, -bm.retention)

	for _, backup := range backups {
		info, err := os.Stat(backup)
		if err != nil {
			continue
		}

		if info.ModTime().Before(cutoff) {
			if err := os.Remove(backup); err != nil {
				fmt.Printf("Failed to remove old backup %s: %v\n", backup, err)
			} else {
				fmt.Printf("Removed old backup: %s\n", backup)
			}
		}
	}

	return nil
}

// GetBackupSize returns the size of a backup file in bytes
func (bm *BackupManager) GetBackupSize(backupFile string) (int64, error) {
	info, err := os.Stat(backupFile)
	if err != nil {
		return 0, err
	}
	return info.Size(), nil
}

// StartScheduledBackups starts a background goroutine to create backups on a schedule
func (bm *BackupManager) StartScheduledBackups(interval time.Duration) {
	ticker := time.NewTicker(interval)
	go func() {
		for range ticker.C {
			backupFile, err := bm.CreateBackup()
			if err != nil {
				fmt.Printf("Failed to create backup: %v\n", err)
			} else {
				fmt.Printf("Created backup: %s\n", backupFile)
				
				// Cleanup old backups after creating new one
				_ = bm.CleanupOldBackups()
			}
		}
	}()
}

// BackupToS3 uploads a backup to S3-compatible storage
func (bm *BackupManager) BackupToS3(backupFile, bucket, s3Key string) error {
	// This would use the AWS SDK or a tool like rclone/aws-cli
	// For now, this is a placeholder for S3 integration
	
	// Example using aws-cli:
	cmd := exec.Command("aws", "s3", "cp", backupFile, fmt.Sprintf("s3://%s/%s", bucket, s3Key))
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("aws s3 cp failed: %w, output: %s", err, string(output))
	}
	
	return nil
}

// RestoreFromS3 restores a backup from S3-compatible storage
func (bm *BackupManager) RestoreFromS3(bucket, s3Key string) error {
	// Download from S3 to temporary file
	tempFile := filepath.Join(bm.backupDir, "temp-restore.sql.gz")
	
	cmd := exec.Command("aws", "s3", "cp", fmt.Sprintf("s3://%s/%s", bucket, s3Key), tempFile)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("aws s3 cp failed: %w, output: %s", err, string(output))
	}
	
	defer os.Remove(tempFile)
	
	// Restore from the downloaded file
	return bm.RestoreBackup(tempFile)
}

// VerifyBackup verifies that a backup file is valid by checking if it can be decompressed
func (bm *BackupManager) VerifyBackup(backupFile string) error {
	cmd := exec.Command("gzip", "-t", backupFile)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("backup verification failed: %w, output: %s", err, string(output))
	}
	return nil
}

// GetBackupInfo returns information about a backup file
func (bm *BackupManager) GetBackupInfo(backupFile string) (map[string]interface{}, error) {
	info := make(map[string]interface{})
	
	fileInfo, err := os.Stat(backupFile)
	if err != nil {
		return nil, err
	}
	
	info["path"] = backupFile
	info["size"] = fileInfo.Size()
	info["modified"] = fileInfo.ModTime()
	info["name"] = filepath.Base(backupFile)
	
	// Extract timestamp from filename
	parts := strings.Split(filepath.Base(backupFile), "-")
	if len(parts) >= 2 {
		timestampStr := strings.TrimSuffix(parts[1], ".sql.gz")
		if t, err := time.Parse("20060102-150405", timestampStr); err == nil {
			info["timestamp"] = t
		}
	}
	
	return info, nil
}
