package taskqueue

import (
	"context"
	"fmt"
	"strings"
)

// DatabaseProvisioner handles automatic PostgreSQL database creation for deployments.
type DatabaseProvisioner struct {
	pgStore *PostgresStore
	logf    func(string)
}

// NewDatabaseProvisioner creates a new database provisioner.
func NewDatabaseProvisioner(pgStore *PostgresStore, logf func(string)) *DatabaseProvisioner {
	return &DatabaseProvisioner{
		pgStore: pgStore,
		logf:    logf,
	}
}

// NeedsDatabase determines if a deployment requires a PostgreSQL database.
func (dp *DatabaseProvisioner) NeedsDatabase(fw FrameworkType, envVars map[string]string, hasSavannahConfig bool) bool {
	// Manual opt-in via savannah.yaml (check for a flag in env vars)
	if envVars["SAVANNAH_PROVISION_DATABASE"] == "true" {
		return true
	}

	// Framework-based detection
	switch fw {
	case FrameworkDjango, FrameworkFastAPI, FrameworkPython, FrameworkLaravel, FrameworkNestJS, FrameworkSpringBoot, FrameworkGo, FrameworkRust:
		return true
	}

	// Check for common database environment variables
	for key := range envVars {
		if strings.Contains(key, "DATABASE_URL") ||
			strings.Contains(key, "POSTGRES") ||
			strings.Contains(key, "DB_") {
			return true
		}
	}

	return false
}

// ProvisionDatabase creates a new PostgreSQL database for a deployment.
// Returns the DATABASE_URL connection string.
func (dp *DatabaseProvisioner) ProvisionDatabase(ctx context.Context, deploymentID, slug string) (string, error) {
	// Generate random password
	password := generateRandomPassword(32)

	// Create database name (slug + deployment ID suffix for uniqueness)
	dbName := fmt.Sprintf("sc_%s_%s", slug, deploymentID[:8])
	// Sanitize database name
	dbName = strings.ToLower(strings.ReplaceAll(dbName, "-", "_"))

	// Create username
	username := fmt.Sprintf("sc_%s", slug)
	username = strings.ToLower(strings.ReplaceAll(username, "-", "_"))

	dp.logf(fmt.Sprintf("Provisioning PostgreSQL database: %s (user: %s)", dbName, username))

	// The role name (unlike the database name) has no random suffix, so a
	// prior attempt for the same slug — even a failed one — can leave it
	// behind. CREATE USER would then abort every subsequent retry forever.
	// Check first and ALTER instead of CREATE when it already exists.
	roleExistsOut, err := runCapture("", "docker", "exec", postgresContainer(), "psql", "-U", "postgres", "-d", "postgres", "-tAc",
		fmt.Sprintf("SELECT 1 FROM pg_roles WHERE rolname='%s';", username))
	if err != nil {
		return "", fmt.Errorf("failed to check for existing role: %w", err)
	}
	roleExists := strings.TrimSpace(roleExistsOut) == "1"

	userCmd := fmt.Sprintf("CREATE USER %s WITH PASSWORD '%s';", username, password)
	if roleExists {
		dp.logf(fmt.Sprintf("Role %s already exists from a prior attempt — resetting password instead of creating", username))
		userCmd = fmt.Sprintf("ALTER USER %s WITH PASSWORD '%s';", username, password)
	}

	commands := []string{
		fmt.Sprintf("CREATE DATABASE %s;", dbName),
		userCmd,
		fmt.Sprintf("GRANT ALL PRIVILEGES ON DATABASE %s TO %s;", dbName, username),
		fmt.Sprintf("ALTER DATABASE %s OWNER TO %s;", dbName, username),
	}

	for _, cmd := range commands {
		dp.logf(fmt.Sprintf("Executing: %s", cmd))
		_, err := runCapture("", "docker", "exec", postgresContainer(), "psql", "-U", "postgres", "-d", "postgres", "-c", cmd)
		if err != nil {
			return "", fmt.Errorf("failed to execute SQL command: %s: %w", cmd, err)
		}
	}

	// Construct DATABASE_URL against the Postgres container's DNS alias. Using
	// "localhost" here breaks every consumer: inside a deployed container
	// localhost is the container itself, so the app fails with
	// "dial tcp [::1]:5432: connect: connection refused". The caller is
	// responsible for attaching the container to postgresNetwork().
	databaseURL := fmt.Sprintf("postgres://%s:%s@%s/%s?sslmode=disable", username, password, postgresHostPort(), dbName)

	dp.logf(fmt.Sprintf("Database provisioned: %s (host %s)", dbName, postgresHostPort()))
	return databaseURL, nil
}

// DropDatabase removes a PostgreSQL database for a deployment.
func (dp *DatabaseProvisioner) DropDatabase(ctx context.Context, deploymentID, slug string) error {
	dbName := fmt.Sprintf("sc_%s_%s", slug, deploymentID[:8])
	dbName = strings.ToLower(strings.ReplaceAll(dbName, "-", "_"))

	username := fmt.Sprintf("sc_%s", slug)
	username = strings.ToLower(strings.ReplaceAll(username, "-", "_"))

	dp.logf(fmt.Sprintf("Dropping PostgreSQL database: %s", dbName))

	commands := []string{
		fmt.Sprintf("DROP DATABASE IF EXISTS %s;", dbName),
		fmt.Sprintf("DROP USER IF EXISTS %s;", username),
	}

	for _, cmd := range commands {
		dp.logf(fmt.Sprintf("Executing: %s", cmd))
		_, err := runCapture("", "docker", "exec", postgresContainer(), "psql", "-U", "postgres", "-d", "postgres", "-c", cmd)
		if err != nil {
			return fmt.Errorf("failed to execute SQL command: %s: %w", cmd, err)
		}
	}

	dp.logf(fmt.Sprintf("Database dropped: %s", dbName))
	return nil
}
