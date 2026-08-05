package taskqueue

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"time"
)

// Deployment tracks a single static-site deploy triggered from the console.
type Deployment struct {
	ID                   string            `json:"id"`
	OrgID                string            `json:"org_id"`
	Name                 string            `json:"name"`
	Repo                 string            `json:"repo"`
	Branch               string            `json:"branch"`
	Slug                 string            `json:"slug"`
	Framework            FrameworkType     `json:"framework,omitempty"`
	Status               string            `json:"status"`
	URL                  string            `json:"url"`
	BuildLogs            string            `json:"build_logs,omitempty"`
	CommitSHA            string            `json:"commit_sha"`
	JobID                string            `json:"job_id"`
	EnvVars              map[string]string `json:"env_vars,omitempty"`
	CustomDomain         sql.NullString    `json:"custom_domain,omitempty"`
	CustomDomainVerified bool              `json:"custom_domain_verified"`
	CustomDomainSSL      bool              `json:"custom_domain_ssl"`
	// Rollback support: track previous successful deployment
	PreviousCommitSHA    sql.NullString    `json:"previous_commit_sha,omitempty"`
	PreviousArtifactPath sql.NullString    `json:"previous_artifact_path,omitempty"`
	CreatedAt            time.Time         `json:"created_at"`
	UpdatedAt            time.Time         `json:"updated_at"`
}

// Integration stores third-party service credentials for an org.
type Integration struct {
	ID        string            `json:"id"`
	OrgID     string            `json:"org_id"`
	Type      string            `json:"type"`
	Name      string            `json:"name"`
	Config    map[string]string `json:"config"`
	CreatedAt time.Time         `json:"created_at"`
	UpdatedAt time.Time         `json:"updated_at"`
}

// --- Deployments ----------------------------------------------------------

func (s *PostgresStore) CreateDeployment(d Deployment) error {
	if d.EnvVars == nil {
		d.EnvVars = map[string]string{}
	}
	if d.Framework != "" {
		d.EnvVars["_sc_framework"] = string(d.Framework)
	}
	envJSON, _ := json.Marshal(d.EnvVars)
	if envJSON == nil {
		envJSON = []byte("{}")
	}
	_, err := s.db.Exec(`
		INSERT INTO deployments
			(id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, env_vars, custom_domain, custom_domain_verified, custom_domain_ssl, previous_commit_sha, previous_artifact_path, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
		d.ID, d.OrgID, d.Name, d.Repo, d.Branch, d.Slug, d.Status,
		d.URL, d.BuildLogs, d.CommitSHA, d.JobID, string(envJSON),
		d.CustomDomain, d.CustomDomainVerified, d.CustomDomainSSL,
		d.PreviousCommitSHA, d.PreviousArtifactPath,
		d.CreatedAt, d.UpdatedAt,
	)
	return err
}

func (s *PostgresStore) GetDeployment(id, orgID string) (Deployment, error) {
	var d Deployment
	var envJSON string
	err := s.db.QueryRow(`
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, env_vars, custom_domain, custom_domain_verified, custom_domain_ssl, previous_commit_sha, previous_artifact_path, created_at, updated_at
		FROM deployments WHERE id=$1 AND org_id=$2`, id, orgID,
	).Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Slug,
		&d.Status, &d.URL, &d.BuildLogs, &d.CommitSHA, &d.JobID,
		&envJSON, &d.CustomDomain, &d.CustomDomainVerified, &d.CustomDomainSSL,
		&d.PreviousCommitSHA, &d.PreviousArtifactPath,
		&d.CreatedAt, &d.UpdatedAt)
	if err == sql.ErrNoRows {
		return d, ErrJobNotFound
	}
	_ = json.Unmarshal([]byte(envJSON), &d.EnvVars)
	if fw, ok := d.EnvVars["_sc_framework"]; ok {
		d.Framework = FrameworkType(fw)
	}
	return d, err
}

func (s *PostgresStore) ListDeployments(orgID string) ([]Deployment, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, env_vars, custom_domain, custom_domain_verified, custom_domain_ssl, previous_commit_sha, previous_artifact_path, created_at, updated_at
		FROM deployments WHERE org_id=$1 ORDER BY created_at DESC`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []Deployment
	for rows.Next() {
		var d Deployment
		var envJSON string
		if err := rows.Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Slug,
			&d.Status, &d.URL, &d.BuildLogs, &d.CommitSHA, &d.JobID,
			&envJSON, &d.CustomDomain, &d.CustomDomainVerified, &d.CustomDomainSSL,
			&d.PreviousCommitSHA, &d.PreviousArtifactPath,
			&d.CreatedAt, &d.UpdatedAt); err != nil {
			return nil, err
		}
		_ = json.Unmarshal([]byte(envJSON), &d.EnvVars)
		if fw, ok := d.EnvVars["_sc_framework"]; ok {
			d.Framework = FrameworkType(fw)
		}
		list = append(list, d)
	}
	return list, rows.Err()
}

// GetDeploymentsByRepoBranch returns all deployments that match the given repo and branch.
// Used by the GitHub webhook to resolve which deployments to re-trigger on push.
func (s *PostgresStore) GetDeploymentsByRepoBranch(repo, branch string) ([]Deployment, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, env_vars,
		       custom_domain, custom_domain_verified, custom_domain_ssl, previous_commit_sha, previous_artifact_path, created_at, updated_at
		FROM deployments WHERE repo=$1 AND branch=$2`, repo, branch)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []Deployment
	for rows.Next() {
		var d Deployment
		var envJSON string
		if err := rows.Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Slug,
			&d.Status, &d.URL, &d.BuildLogs, &d.CommitSHA, &d.JobID,
			&envJSON, &d.CustomDomain, &d.CustomDomainVerified, &d.CustomDomainSSL,
			&d.PreviousCommitSHA, &d.PreviousArtifactPath,
			&d.CreatedAt, &d.UpdatedAt); err != nil {
			return nil, err
		}
		_ = json.Unmarshal([]byte(envJSON), &d.EnvVars)
		if fw, ok := d.EnvVars["_sc_framework"]; ok {
			d.Framework = FrameworkType(fw)
		}
		list = append(list, d)
	}
	return list, rows.Err()
}

func (s *PostgresStore) UpdateDeploymentStatus(id, status, url, commitSHA string) error {
	_, err := s.db.Exec(`
		UPDATE deployments SET status=$1, url=$2, commit_sha=$3, updated_at=$4 WHERE id=$5`,
		status, url, commitSHA, time.Now(), id)
	return err
}

// UpdateDeploymentStatusWithRollback updates deployment status and stores previous successful deployment info
// for rollback purposes. Should be called when a deployment succeeds.
func (s *PostgresStore) UpdateDeploymentStatusWithRollback(id, status, url, commitSHA, previousCommitSHA, previousArtifactPath string) error {
	_, err := s.db.Exec(`
		UPDATE deployments
		SET status=$1, url=$2, commit_sha=$3, previous_commit_sha=$4, previous_artifact_path=$5, updated_at=$6
		WHERE id=$7`,
		status, url, commitSHA, previousCommitSHA, previousArtifactPath, time.Now(), id)
	return err
}

// RollbackDeployment reverts a deployment to its previous successful version.
// Returns the previous artifact path and commit SHA for the caller to use.
func (s *PostgresStore) RollbackDeployment(id, orgID string) (previousCommitSHA, previousArtifactPath string, err error) {
	var d Deployment
	err = s.db.QueryRow(`
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, env_vars,
		       custom_domain, custom_domain_verified, custom_domain_ssl, previous_commit_sha, previous_artifact_path, created_at, updated_at
		FROM deployments WHERE id=$1 AND org_id=$2`, id, orgID,
	).Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Slug,
		&d.Status, &d.URL, &d.BuildLogs, &d.CommitSHA, &d.JobID,
		new(string), &d.CustomDomain, &d.CustomDomainVerified, &d.CustomDomainSSL,
		&d.PreviousCommitSHA, &d.PreviousArtifactPath,
		&d.CreatedAt, &d.UpdatedAt)
	if err == sql.ErrNoRows {
		return "", "", ErrJobNotFound
	}
	if err != nil {
		return "", "", err
	}

	// Check if there's a previous deployment to rollback to
	if !d.PreviousCommitSHA.Valid || !d.PreviousArtifactPath.Valid {
		return "", "", fmt.Errorf("no previous successful deployment found for rollback")
	}

	// Swap current with previous
	_, err = s.db.Exec(`
		UPDATE deployments
		SET commit_sha=$1, url=$2, previous_commit_sha=$3, previous_artifact_path=$4, updated_at=$5
		WHERE id=$6`,
		d.PreviousCommitSHA.String, d.URL, new(sql.NullString), new(sql.NullString), time.Now(), id)
	if err != nil {
		return "", "", err
	}

	return d.PreviousCommitSHA.String, d.PreviousArtifactPath.String, nil
}

func (s *PostgresStore) AppendDeploymentLogs(id, logs string) error {
	_, err := s.db.Exec(`
		UPDATE deployments SET build_logs = build_logs || $1, updated_at=$2 WHERE id=$3`,
		logs, time.Now(), id)
	return err
}

func (s *PostgresStore) DeleteDeployment(id, orgID string) error {
	_, err := s.db.Exec(`DELETE FROM deployments WHERE id=$1 AND org_id=$2`, id, orgID)
	return err
}

func (s *PostgresStore) SetDeploymentEnvVars(id, orgID string, vars map[string]string) error {
	b, err := json.Marshal(vars)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(`UPDATE deployments SET env_vars=$1, updated_at=$2 WHERE id=$3 AND org_id=$4`,
		string(b), time.Now(), id, orgID)
	return err
}

func (s *PostgresStore) GetDeploymentEnvVars(id, orgID string) (map[string]string, error) {
	var envJSON string
	err := s.db.QueryRow(`SELECT env_vars FROM deployments WHERE id=$1 AND org_id=$2`, id, orgID).Scan(&envJSON)
	if err == sql.ErrNoRows {
		return nil, ErrJobNotFound
	}
	if err != nil {
		return nil, err
	}
	var vars map[string]string
	_ = json.Unmarshal([]byte(envJSON), &vars)
	if vars == nil {
		vars = map[string]string{}
	}
	return vars, nil
}

func (s *PostgresStore) SetDeploymentCustomDomain(id, orgID, domain string) error {
	_, err := s.db.Exec(`UPDATE deployments SET custom_domain=$1, custom_domain_verified=false, custom_domain_ssl=false, updated_at=$2 WHERE id=$3 AND org_id=$4`,
		domain, time.Now(), id, orgID)
	return err
}

func (s *PostgresStore) VerifyDeploymentCustomDomain(id, orgID string, verified bool) error {
	_, err := s.db.Exec(`UPDATE deployments SET custom_domain_verified=$1, updated_at=$2 WHERE id=$3 AND org_id=$4`,
		verified, time.Now(), id, orgID)
	return err
}

func (s *PostgresStore) SetDeploymentCustomDomainSSL(id, orgID string, ssl bool) error {
	_, err := s.db.Exec(`UPDATE deployments SET custom_domain_ssl=$1, updated_at=$2 WHERE id=$3 AND org_id=$4`,
		ssl, time.Now(), id, orgID)
	return err
}

// --- Integrations ---------------------------------------------------------

func (s *PostgresStore) CreateIntegration(i Integration) error {
	cfg, err := json.Marshal(i.Config)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(`
		INSERT INTO integrations (id, org_id, type, name, config, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7)`,
		i.ID, i.OrgID, i.Type, i.Name, cfg, i.CreatedAt, i.UpdatedAt)
	return err
}

func (s *PostgresStore) GetIntegration(id, orgID string) (Integration, error) {
	var i Integration
	var cfgJSON []byte
	err := s.db.QueryRow(`
		SELECT id, org_id, type, name, config, created_at, updated_at
		FROM integrations WHERE id=$1 AND org_id=$2`, id, orgID,
	).Scan(&i.ID, &i.OrgID, &i.Type, &i.Name, &cfgJSON, &i.CreatedAt, &i.UpdatedAt)
	if err == sql.ErrNoRows {
		return i, ErrJobNotFound
	}
	if err != nil {
		return i, err
	}
	return i, json.Unmarshal(cfgJSON, &i.Config)
}

func (s *PostgresStore) ListIntegrations(orgID string) ([]Integration, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, type, name, config, created_at, updated_at
		FROM integrations WHERE org_id=$1 ORDER BY created_at DESC`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []Integration
	for rows.Next() {
		var i Integration
		var cfgJSON []byte
		if err := rows.Scan(&i.ID, &i.OrgID, &i.Type, &i.Name, &cfgJSON,
			&i.CreatedAt, &i.UpdatedAt); err != nil {
			return nil, err
		}
		if err := json.Unmarshal(cfgJSON, &i.Config); err != nil {
			return nil, err
		}
		list = append(list, i)
	}
	return list, rows.Err()
}

func (s *PostgresStore) UpsertIntegration(i Integration) error {
	cfg, err := json.Marshal(i.Config)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(`
		INSERT INTO integrations (id, org_id, type, name, config, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7)
		ON CONFLICT (org_id, type) DO UPDATE
		SET name=$4, config=$5, updated_at=$7`,
		i.ID, i.OrgID, i.Type, i.Name, cfg, i.CreatedAt, i.UpdatedAt)
	return err
}

func (s *PostgresStore) DeleteIntegration(id, orgID string) error {
	_, err := s.db.Exec(`DELETE FROM integrations WHERE id=$1 AND org_id=$2`, id, orgID)
	return err
}

func (s *PostgresStore) GetOrgIntegrationByType(orgID, intType string) (Integration, error) {
	var i Integration
	var cfgJSON []byte
	err := s.db.QueryRow(`
		SELECT id, org_id, type, name, config, created_at, updated_at
		FROM integrations WHERE org_id=$1 AND type=$2 LIMIT 1`, orgID, intType,
	).Scan(&i.ID, &i.OrgID, &i.Type, &i.Name, &cfgJSON, &i.CreatedAt, &i.UpdatedAt)
	if err == sql.ErrNoRows {
		return i, ErrJobNotFound
	}
	if err != nil {
		return i, err
	}
	if err := json.Unmarshal(cfgJSON, &i.Config); err != nil {
		return i, err
	}
	return i, nil
}

// --- Monorepo Deployments ---------------------------------------------------

func (s *PostgresStore) CreateMonorepoDeployment(m MonorepoDeployment) error {
	servicesJSON, err := ServicesToJSONB(m.Services)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(`
		INSERT INTO monorepo_deployments (id, org_id, repo, branch, root_path, services, status, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
		m.ID, m.OrgID, m.Repo, m.Branch, m.RootPath, servicesJSON, m.Status, m.CreatedAt, m.UpdatedAt)
	return err
}

func (s *PostgresStore) GetMonorepoDeployment(id, orgID string) (MonorepoDeployment, error) {
	var m MonorepoDeployment
	var servicesJSON string
	err := s.db.QueryRow(`
		SELECT id, org_id, repo, branch, root_path, services, status, created_at, updated_at
		FROM monorepo_deployments WHERE id=$1 AND org_id=$2`, id, orgID,
	).Scan(&m.ID, &m.OrgID, &m.Repo, &m.Branch, &m.RootPath, &servicesJSON, &m.Status, &m.CreatedAt, &m.UpdatedAt)
	if err == sql.ErrNoRows {
		return m, ErrJobNotFound
	}
	if err != nil {
		return m, err
	}
	m.Services, err = JSONBToServices(servicesJSON)
	return m, err
}

func (s *PostgresStore) ListMonorepoDeployments(orgID string) ([]MonorepoDeployment, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, repo, branch, root_path, services, status, created_at, updated_at
		FROM monorepo_deployments WHERE org_id=$1 ORDER BY created_at DESC`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []MonorepoDeployment
	for rows.Next() {
		var m MonorepoDeployment
		var servicesJSON string
		if err := rows.Scan(&m.ID, &m.OrgID, &m.Repo, &m.Branch, &m.RootPath, &servicesJSON, &m.Status, &m.CreatedAt, &m.UpdatedAt); err != nil {
			return nil, err
		}
		m.Services, err = JSONBToServices(servicesJSON)
		if err != nil {
			return nil, err
		}
		list = append(list, m)
	}
	return list, rows.Err()
}

func (s *PostgresStore) UpdateMonorepoDeploymentStatus(id, status string) error {
	_, err := s.db.Exec(`
		UPDATE monorepo_deployments SET status=$1, updated_at=$2 WHERE id=$3`, status, time.Now(), id)
	return err
}

func (s *PostgresStore) DeleteMonorepoDeployment(id, orgID string) error {
	_, err := s.db.Exec(`DELETE FROM monorepo_deployments WHERE id=$1 AND org_id=$2`, id, orgID)
	return err
}

// --- Port Allocation ---------------------------------------------------------

// AllocatePorts allocates unique ports for a list of services using transactional locking.
// Returns a map of service name to allocated port.
func (s *PostgresStore) AllocatePorts(services []Service, deploymentID string) (map[string]int, error) {
	tx, err := s.db.Begin()
	if err != nil {
		return nil, fmt.Errorf("begin transaction: %w", err)
	}
	defer tx.Rollback()

	portMap := make(map[string]int)
	startPort := 8000 // Start allocating from port 8000

	for _, svc := range services {
		// Find next available port
		var port int
		for port = startPort; port < 9000; port++ {
			var exists bool
			err := tx.QueryRow(`SELECT EXISTS(SELECT 1 FROM ports WHERE port=$1)`, port).Scan(&exists)
			if err != nil {
				continue
			}
			if !exists {
				break
			}
		}

		if port >= 9000 {
			return nil, fmt.Errorf("no available ports in range 8000-9000")
		}

		// Allocate the port
		_, err = tx.Exec(`
			INSERT INTO ports (port, service_id, deployment_id, allocated_at)
			VALUES ($1, $2, $3, NOW())`,
			port, svc.Name, deploymentID)
		if err != nil {
			return nil, fmt.Errorf("allocate port %d: %w", port, err)
		}

		portMap[svc.Name] = port
		startPort = port + 1
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit transaction: %w", err)
	}

	return portMap, nil
}

// ReleasePorts releases all ports allocated to a deployment.
func (s *PostgresStore) ReleasePorts(deploymentID string) error {
	_, err := s.db.Exec(`DELETE FROM ports WHERE deployment_id=$1`, deploymentID)
	return err
}

// GetServicePort returns the allocated port for a specific service.
func (s *PostgresStore) GetServicePort(serviceName, deploymentID string) (int, error) {
	var port int
	err := s.db.QueryRow(`
		SELECT port FROM ports WHERE service_id=$1 AND deployment_id=$2`,
		serviceName, deploymentID).Scan(&port)
	if err == sql.ErrNoRows {
		return 0, ErrJobNotFound
	}
	return port, err
}

// --- Multi-Service Rollback -------------------------------------------------

// RollbackMonorepoDeployment rolls back all services in a monorepo deployment
// to their previous successful commit SHAs.
func (s *PostgresStore) RollbackMonorepoDeployment(id, orgID string) error {
	// Get the monorepo deployment
	m, err := s.GetMonorepoDeployment(id, orgID)
	if err != nil {
		return err
	}

	// Rollback each service individually
	for _, svc := range m.Services {
		// Find previous successful deployment for this service
		var prevCommitSHA, prevArtifactPath string
		err := s.db.QueryRow(`
			SELECT previous_commit_sha, previous_artifact_path
			FROM deployments
			WHERE org_id=$1 AND repo=$2 AND status='live'
			ORDER BY created_at DESC LIMIT 1`,
			orgID, m.Repo).Scan(&prevCommitSHA, &prevArtifactPath)
		if err != nil {
			continue // No previous deployment for this service
		}

		// Update service with previous commit
		svc.EnvVars["_rollback_commit"] = prevCommitSHA
		svc.EnvVars["_rollback_artifact"] = prevArtifactPath
	}

	// Update the monorepo deployment with rolled back services
	servicesJSON, err := ServicesToJSONB(m.Services)
	if err != nil {
		return err
	}

	_, err = s.db.Exec(`
		UPDATE monorepo_deployments
		SET services=$1, status='rolling_back', updated_at=$2
		WHERE id=$3 AND org_id=$4`,
		servicesJSON, time.Now(), id, orgID)
	return err
}

// --- Blue-Green Deployments -------------------------------------------------

// BlueGreenDeployment tracks a blue-green deployment with two active versions.
type BlueGreenDeployment struct {
	ID           string    `json:"id"`
	OrgID        string    `json:"org_id"`
	DeploymentID string    `json:"deployment_id"`
	BlueVersion  string    `json:"blue_version"`  // Active version
	GreenVersion string    `json:"green_version"` // New version
	ActiveColor  string    `json:"active_color"`  // "blue" or "green"
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

// CreateBlueGreenDeployment creates a blue-green deployment entry.
func (s *PostgresStore) CreateBlueGreenDeployment(bg BlueGreenDeployment) error {
	_, err := s.db.Exec(`
		INSERT INTO blue_green_deployments (id, org_id, deployment_id, blue_version, green_version, active_color, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
		bg.ID, bg.OrgID, bg.DeploymentID, bg.BlueVersion, bg.GreenVersion, bg.ActiveColor, bg.CreatedAt, bg.UpdatedAt)
	return err
}

// SwitchBlueGreen switches traffic from blue to green or vice versa.
func (s *PostgresStore) SwitchBlueGreen(id, orgID, newColor string) error {
	_, err := s.db.Exec(`
		UPDATE blue_green_deployments
		SET active_color=$1, updated_at=$2
		WHERE id=$3 AND org_id=$4`,
		newColor, time.Now(), id, orgID)
	return err
}

// --- Shared Resource Pooling -----------------------------------------------

// CreateSharedResource creates a shared resource entry.
func (s *PostgresStore) CreateSharedResource(r SharedResource) error {
	credsJSON, err := json.Marshal(r.Credentials)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(`
		INSERT INTO shared_resources (id, org_id, type, host, port, database, username, password, credentials, allocated_at, expires_at, last_used_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
		r.ID, r.OrgID, r.Type, r.Host, r.Port, r.Database, r.Username, r.Password, credsJSON, r.AllocatedAt, r.ExpiresAt, r.LastUsedAt)
	return err
}

// GetSharedResource retrieves a shared resource by ID.
func (s *PostgresStore) GetSharedResource(id string) (SharedResource, error) {
	var r SharedResource
	var credsJSON []byte
	var db sql.NullString
	err := s.db.QueryRow(`
		SELECT id, org_id, type, host, port, database, username, password, credentials, allocated_at, expires_at, last_used_at
		FROM shared_resources WHERE id=$1`, id,
	).Scan(&r.ID, &r.OrgID, &r.Type, &r.Host, &r.Port, &db, &r.Username, &r.Password, &credsJSON, &r.AllocatedAt, &r.ExpiresAt, &r.LastUsedAt)
	if err == sql.ErrNoRows {
		return r, ErrJobNotFound
	}
	if err != nil {
		return r, err
	}
	if db.Valid {
		r.Database = db.String
	}
	if err := json.Unmarshal(credsJSON, &r.Credentials); err != nil {
		return r, err
	}
	return r, nil
}

// DeleteSharedResource deletes a shared resource.
func (s *PostgresStore) DeleteSharedResource(id string) error {
	_, err := s.db.Exec(`DELETE FROM shared_resources WHERE id=$1`, id)
	return err
}

// RefreshSharedResource extends the TTL of a resource.
func (s *PostgresStore) RefreshSharedResource(id string, ttl time.Duration) error {
	_, err := s.db.Exec(`
		UPDATE shared_resources
		SET expires_at=$1, last_used_at=$2
		WHERE id=$3`,
		time.Now().Add(ttl), time.Now(), id)
	return err
}

// GCSharedResources performs garbage collection on expired resources.
func (s *PostgresStore) GCSharedResources() (int, error) {
	result, err := s.db.Exec(`DELETE FROM shared_resources WHERE expires_at < NOW()`)
	if err != nil {
		return 0, err
	}
	rows, _ := result.RowsAffected()
	return int(rows), nil
}

// --- Environment Management -------------------------------------------------

// DeploymentEnvironment represents a deployment environment (production, staging, etc.).
type DeploymentEnvironment struct {
	ID           string            `json:"id"`
	DeploymentID string            `json:"deployment_id"`
	Name         string            `json:"name"`         // production, staging, preview
	EnvVars      map[string]string `json:"env_vars"`
	IsDefault    bool              `json:"is_default"`
	CreatedAt    time.Time         `json:"created_at"`
	UpdatedAt    time.Time         `json:"updated_at"`
}

// CreateDeploymentEnvironment creates a new environment for a deployment.
func (s *PostgresStore) CreateDeploymentEnvironment(env DeploymentEnvironment) error {
	envVarsJSON, err := json.Marshal(env.EnvVars)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(`
		INSERT INTO deployment_environments (id, deployment_id, name, env_vars, is_default, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7)`,
		env.ID, env.DeploymentID, env.Name, envVarsJSON, env.IsDefault, env.CreatedAt, env.UpdatedAt)
	return err
}

// GetDeploymentEnvironment retrieves a specific environment.
func (s *PostgresStore) GetDeploymentEnvironment(id string) (DeploymentEnvironment, error) {
	var env DeploymentEnvironment
	var envVarsJSON []byte
	err := s.db.QueryRow(`
		SELECT id, deployment_id, name, env_vars, is_default, created_at, updated_at
		FROM deployment_environments WHERE id=$1`, id,
	).Scan(&env.ID, &env.DeploymentID, &env.Name, &envVarsJSON, &env.IsDefault, &env.CreatedAt, &env.UpdatedAt)
	if err == sql.ErrNoRows {
		return env, ErrJobNotFound
	}
	if err != nil {
		return env, err
	}
	if err := json.Unmarshal(envVarsJSON, &env.EnvVars); err != nil {
		return env, err
	}
	return env, nil
}

// ListDeploymentEnvironments lists all environments for a deployment.
func (s *PostgresStore) ListDeploymentEnvironments(deploymentID string) ([]DeploymentEnvironment, error) {
	rows, err := s.db.Query(`
		SELECT id, deployment_id, name, env_vars, is_default, created_at, updated_at
		FROM deployment_environments WHERE deployment_id=$1 ORDER BY created_at`, deploymentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []DeploymentEnvironment
	for rows.Next() {
		var env DeploymentEnvironment
		var envVarsJSON []byte
		if err := rows.Scan(&env.ID, &env.DeploymentID, &env.Name, &envVarsJSON, &env.IsDefault, &env.CreatedAt, &env.UpdatedAt); err != nil {
			return nil, err
		}
		if err := json.Unmarshal(envVarsJSON, &env.EnvVars); err != nil {
			return nil, err
		}
		list = append(list, env)
	}
	return list, rows.Err()
}

// UpdateDeploymentEnvironment updates an environment's env vars.
func (s *PostgresStore) UpdateDeploymentEnvironment(id string, envVars map[string]string) error {
	envVarsJSON, err := json.Marshal(envVars)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(`
		UPDATE deployment_environments
		SET env_vars=$1, updated_at=$2
		WHERE id=$3`,
		envVarsJSON, time.Now(), id)
	return err
}

// SetDefaultEnvironment sets an environment as the default for its deployment.
func (s *PostgresStore) SetDefaultEnvironment(id, deploymentID string) error {
	// First, unset all defaults for this deployment
	_, err := s.db.Exec(`
		UPDATE deployment_environments
		SET is_default=false
		WHERE deployment_id=$1`, deploymentID)
	if err != nil {
		return err
	}
	// Then set the new default
	_, err = s.db.Exec(`
		UPDATE deployment_environments
		SET is_default=true, updated_at=$1
		WHERE id=$2`, time.Now(), id)
	return err
}

// DeleteDeploymentEnvironment deletes an environment.
func (s *PostgresStore) DeleteDeploymentEnvironment(id string) error {
	_, err := s.db.Exec(`DELETE FROM deployment_environments WHERE id=$1`, id)
	return err
}
