package taskqueue

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"time"
)

// allowedStatusTransitions defines valid state transitions for deployment status.
// Any transition not in this map will be rejected.
var allowedStatusTransitions = map[string]map[string]bool{
	"queued": {
		"building":  true,
		"failed":    true,
	},
	"building": {
		"live":      true,
		"failed":    true,
		"rolling_back": true,
	},
	"live": {
		"rolling_back": true,
		"failed":    true,
	},
	"rolling_back": {
		"live":      true,
		"failed":    true,
	},
	"failed": {
		"queued":    true,
		"building":  true,
	},
}

// isValidStatusTransition checks if a status transition is allowed.
func isValidStatusTransition(from, to string) bool {
	if from == "" {
		// Initial state (no previous status) - allow any valid status
		validInitialStates := map[string]bool{"queued": true, "building": true}
		return validInitialStates[to]
	}
	transitions, ok := allowedStatusTransitions[from]
	if !ok {
		return false
	}
	return transitions[to]
}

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
	Services             []Service         `json:"services,omitempty"`
	PreviousCommitSHA    sql.NullString    `json:"previous_commit_sha,omitempty"`
	PreviousArtifactPath sql.NullString    `json:"previous_artifact_path,omitempty"`
	DeletedAt            sql.NullTime      `json:"deleted_at,omitempty"`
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
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, env_vars, custom_domain, custom_domain_verified, custom_domain_ssl, previous_commit_sha, previous_artifact_path, deleted_at, created_at, updated_at
		FROM deployments WHERE id=$1 AND org_id=$2 AND deleted_at IS NULL`, id, orgID,
	).Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Slug,
		&d.Status, &d.URL, &d.BuildLogs, &d.CommitSHA, &d.JobID,
		&envJSON, &d.CustomDomain, &d.CustomDomainVerified, &d.CustomDomainSSL,
		&d.PreviousCommitSHA, &d.PreviousArtifactPath, &d.DeletedAt,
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

func (s *PostgresStore) ListDeployments(ctx context.Context, orgID string, limit, offset int) ([]Deployment, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, env_vars, custom_domain, custom_domain_verified, custom_domain_ssl, previous_commit_sha, previous_artifact_path, deleted_at, created_at, updated_at
		FROM deployments WHERE org_id=$1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT $2 OFFSET $3`, orgID, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to list deployments: %w", err)
	}
	defer rows.Close()
	var list []Deployment
	for rows.Next() {
		var d Deployment
		var envJSON string
		if err := rows.Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Slug,
			&d.Status, &d.URL, &d.BuildLogs, &d.CommitSHA, &d.JobID,
			&envJSON, &d.CustomDomain, &d.CustomDomainVerified, &d.CustomDomainSSL,
			&d.PreviousCommitSHA, &d.PreviousArtifactPath, &d.DeletedAt,
			&d.CreatedAt, &d.UpdatedAt); err != nil {
			return nil, fmt.Errorf("failed to scan deployment: %w", err)
		}
		if err := json.Unmarshal([]byte(envJSON), &d.EnvVars); err != nil {
			return nil, fmt.Errorf("failed to unmarshal env vars: %w", err)
		}
		if fw, ok := d.EnvVars["_sc_framework"]; ok {
			d.Framework = FrameworkType(fw)
		}
		list = append(list, d)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating deployments: %w", err)
	}
	return list, nil
}

// GetDeploymentsByRepoBranch returns all deployments that match the given repo and branch.
// Used by the GitHub webhook to resolve which deployments to re-trigger on push.
func (s *PostgresStore) GetDeploymentsByRepoBranch(ctx context.Context, repo, branch string) ([]Deployment, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, env_vars,
		       custom_domain, custom_domain_verified, custom_domain_ssl, previous_commit_sha, previous_artifact_path, created_at, updated_at
		FROM deployments WHERE repo=$1 AND branch=$2`, repo, branch)
	if err != nil {
		return nil, fmt.Errorf("failed to get deployments by repo/branch: %w", err)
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
			return nil, fmt.Errorf("failed to scan deployment: %w", err)
		}
		if err := json.Unmarshal([]byte(envJSON), &d.EnvVars); err != nil {
			return nil, fmt.Errorf("failed to unmarshal env vars: %w", err)
		}
		if fw, ok := d.EnvVars["_sc_framework"]; ok {
			d.Framework = FrameworkType(fw)
		}
		list = append(list, d)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating deployments: %w", err)
	}
	return list, nil
}

func (s *PostgresStore) UpdateDeploymentStatus(ctx context.Context, id, status, url, commitSHA string) error {
	// Get current status for validation
	var currentStatus string
	err := s.db.QueryRowContext(ctx, `SELECT status FROM deployments WHERE id=$1`, id).Scan(&currentStatus)
	if err == sql.ErrNoRows {
		return fmt.Errorf("deployment not found: %w", err)
	}
	if err != nil {
		return fmt.Errorf("failed to get current status: %w", err)
	}

	// Validate status transition
	if !isValidStatusTransition(currentStatus, status) {
		return fmt.Errorf("invalid status transition from %s to %s", currentStatus, status)
	}

	_, err = s.db.ExecContext(ctx, `
		UPDATE deployments SET status=$1, url=$2, commit_sha=$3, updated_at=$4 WHERE id=$5`,
		status, url, commitSHA, time.Now(), id)
	if err != nil {
		return fmt.Errorf("failed to update deployment status: %w", err)
	}
	return nil
}

// UpdateDeploymentStatusWithRollback updates deployment status and stores previous successful deployment info
// for rollback purposes. Should be called when a deployment succeeds.
func (s *PostgresStore) UpdateDeploymentStatusWithRollback(ctx context.Context, id, status, url, commitSHA, previousCommitSHA, previousArtifactPath string) error {
	// Get current status for validation
	var currentStatus string
	err := s.db.QueryRowContext(ctx, `SELECT status FROM deployments WHERE id=$1`, id).Scan(&currentStatus)
	if err == sql.ErrNoRows {
		return fmt.Errorf("deployment not found: %w", err)
	}
	if err != nil {
		return fmt.Errorf("failed to get current status: %w", err)
	}

	// Validate status transition
	if !isValidStatusTransition(currentStatus, status) {
		return fmt.Errorf("invalid status transition from %s to %s", currentStatus, status)
	}

	_, err = s.db.ExecContext(ctx, `
		UPDATE deployments
		SET status=$1, url=$2, commit_sha=$3, previous_commit_sha=$4, previous_artifact_path=$5, updated_at=$6
		WHERE id=$7`,
		status, url, commitSHA, previousCommitSHA, previousArtifactPath, time.Now(), id)
	if err != nil {
		return fmt.Errorf("failed to update deployment status with rollback info: %w", err)
	}
	return nil
}

// RollbackDeployment reverts a deployment to its previous successful version.
// Returns the previous artifact path and commit SHA for the caller to use.
// Uses transaction with SELECT FOR UPDATE to prevent concurrent rollback races.
func (s *PostgresStore) RollbackDeployment(ctx context.Context, id, orgID string) (previousCommitSHA, previousArtifactPath string, err error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return "", "", fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	var d Deployment
	var envJSON string
	err = tx.QueryRowContext(ctx, `
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, env_vars,
		       custom_domain, custom_domain_verified, custom_domain_ssl, previous_commit_sha, previous_artifact_path, created_at, updated_at
		FROM deployments WHERE id=$1 AND org_id=$2 FOR UPDATE`, id, orgID,
	).Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Slug,
		&d.Status, &d.URL, &d.BuildLogs, &d.CommitSHA, &d.JobID,
		&envJSON, &d.CustomDomain, &d.CustomDomainVerified, &d.CustomDomainSSL,
		&d.PreviousCommitSHA, &d.PreviousArtifactPath,
		&d.CreatedAt, &d.UpdatedAt)
	if err == sql.ErrNoRows {
		return "", "", fmt.Errorf("deployment not found: %w", ErrJobNotFound)
	}
	if err != nil {
		return "", "", fmt.Errorf("failed to query deployment: %w", err)
	}

	// Unmarshal env_vars (fix consistency with other read functions)
	if err := json.Unmarshal([]byte(envJSON), &d.EnvVars); err != nil {
		return "", "", fmt.Errorf("failed to unmarshal env_vars: %w", err)
	}

	// Check if there's a previous deployment to rollback to
	if !d.PreviousCommitSHA.Valid || !d.PreviousArtifactPath.Valid {
		return "", "", fmt.Errorf("no previous successful deployment found for rollback")
	}

	// Swap current with previous
	_, err = tx.ExecContext(ctx, `
		UPDATE deployments
		SET commit_sha=$1, url=$2, previous_commit_sha=$3, previous_artifact_path=$4, updated_at=$5
		WHERE id=$6`,
		d.PreviousCommitSHA.String, d.URL, new(sql.NullString), new(sql.NullString), time.Now(), id)
	if err != nil {
		return "", "", fmt.Errorf("failed to update deployment during rollback: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return "", "", fmt.Errorf("failed to commit transaction: %w", err)
	}

	return d.PreviousCommitSHA.String, d.PreviousArtifactPath.String, nil
}

func (s *PostgresStore) AppendDeploymentLogs(ctx context.Context, id, logs string) error {
	_, err := s.db.ExecContext(ctx, `
		UPDATE deployments SET build_logs = build_logs || $1, updated_at=$2 WHERE id=$3`,
		logs, time.Now(), id)
	if err != nil {
		return fmt.Errorf("failed to append deployment logs: %w", err)
	}
	return nil
}

func (s *PostgresStore) DeleteDeployment(ctx context.Context, id, orgID, userID string) error {
	_, err := s.db.ExecContext(ctx, `UPDATE deployments SET deleted_at=$1 WHERE id=$2 AND org_id=$3`, time.Now(), id, orgID)
	if err != nil {
		return fmt.Errorf("failed to soft delete deployment %s: %w", id, err)
	}
	
	// Create audit log
	details := fmt.Sprintf(`{"deployment_id":"%s","org_id":"%s"}`, id, orgID)
	auditLog := AuditLog{
		ID:        fmt.Sprintf("audit_%s", id),
		OrgID:     orgID,
		UserID:    userID,
		Action:    "delete_deployment",
		Resource:  fmt.Sprintf("deployment:%s", id),
		Details:   details,
		CreatedAt: time.Now(),
	}
	if err := s.CreateAuditLog(ctx, auditLog); err != nil {
		// Log error but don't fail the delete
		fmt.Printf("failed to create audit log: %v\n", err)
	}
	
	return nil
}

func (s *PostgresStore) SetDeploymentEnvVars(ctx context.Context, id, orgID string, vars map[string]string) error {
	b, err := json.Marshal(vars)
	if err != nil {
		return fmt.Errorf("failed to marshal env vars: %w", err)
	}
	_, err = s.db.ExecContext(ctx, `UPDATE deployments SET env_vars=$1, updated_at=$2 WHERE id=$3 AND org_id=$4`,
		string(b), time.Now(), id, orgID)
	if err != nil {
		return fmt.Errorf("failed to set deployment env vars for %s: %w", id, err)
	}
	return nil
}

func (s *PostgresStore) GetDeploymentEnvVars(ctx context.Context, id, orgID string) (map[string]string, error) {
	var envJSON string
	err := s.db.QueryRowContext(ctx, `SELECT env_vars FROM deployments WHERE id=$1 AND org_id=$2`, id, orgID).Scan(&envJSON)
	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("deployment not found: %w", ErrJobNotFound)
	}
	if err != nil {
		return nil, fmt.Errorf("failed to get deployment env vars: %w", err)
	}
	var vars map[string]string
	if err := json.Unmarshal([]byte(envJSON), &vars); err != nil {
		return nil, fmt.Errorf("failed to unmarshal env vars: %w", err)
	}
	if vars == nil {
		vars = map[string]string{}
	}
	return vars, nil
}

func (s *PostgresStore) SetDeploymentCustomDomain(ctx context.Context, id, orgID, domain string) error {
	_, err := s.db.ExecContext(ctx, `UPDATE deployments SET custom_domain=$1, custom_domain_verified=false, custom_domain_ssl=false, updated_at=$2 WHERE id=$3 AND org_id=$4`,
		domain, time.Now(), id, orgID)
	if err != nil {
		return fmt.Errorf("failed to set custom domain for deployment %s: %w", id, err)
	}
	return nil
}

func (s *PostgresStore) VerifyDeploymentCustomDomain(ctx context.Context, id, orgID string, verified bool) error {
	_, err := s.db.ExecContext(ctx, `UPDATE deployments SET custom_domain_verified=$1, updated_at=$2 WHERE id=$3 AND org_id=$4`,
		verified, time.Now(), id, orgID)
	if err != nil {
		return fmt.Errorf("failed to verify custom domain for deployment %s: %w", id, err)
	}
	return nil
}

func (s *PostgresStore) SetDeploymentCustomDomainSSL(ctx context.Context, id, orgID string, ssl bool) error {
	_, err := s.db.ExecContext(ctx, `UPDATE deployments SET custom_domain_ssl=$1, updated_at=$2 WHERE id=$3 AND org_id=$4`,
		ssl, time.Now(), id, orgID)
	if err != nil {
		return fmt.Errorf("failed to set custom domain SSL for deployment %s: %w", id, err)
	}
	return nil
}

// --- Integrations ---------------------------------------------------------

func (s *PostgresStore) CreateIntegration(ctx context.Context, i Integration) error {
	cfg, err := json.Marshal(i.Config)
	if err != nil {
		return fmt.Errorf("failed to marshal integration config: %w", err)
	}
	_, err = s.db.ExecContext(ctx, `
		INSERT INTO integrations (id, org_id, type, name, config, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7)`,
		i.ID, i.OrgID, i.Type, i.Name, cfg, i.CreatedAt, i.UpdatedAt)
	if err != nil {
		return fmt.Errorf("failed to create integration %s: %w", i.ID, err)
	}
	return nil
}

func (s *PostgresStore) GetIntegration(ctx context.Context, id, orgID string) (Integration, error) {
	var i Integration
	var cfgJSON []byte
	err := s.db.QueryRowContext(ctx, `
		SELECT id, org_id, type, name, config, created_at, updated_at
		FROM integrations WHERE id=$1 AND org_id=$2`, id, orgID,
	).Scan(&i.ID, &i.OrgID, &i.Type, &i.Name, &cfgJSON, &i.CreatedAt, &i.UpdatedAt)
	if err == sql.ErrNoRows {
		return i, fmt.Errorf("integration not found: %w", ErrJobNotFound)
	}
	if err != nil {
		return i, fmt.Errorf("failed to get integration %s: %w", id, err)
	}
	if err := json.Unmarshal(cfgJSON, &i.Config); err != nil {
		return i, fmt.Errorf("failed to unmarshal integration config: %w", err)
	}
	return i, nil
}

func (s *PostgresStore) ListIntegrations(ctx context.Context, orgID string, limit, offset int) ([]Integration, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, org_id, type, name, config, created_at, updated_at
		FROM integrations WHERE org_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`, orgID, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to list integrations: %w", err)
	}
	defer rows.Close()
	var list []Integration
	for rows.Next() {
		var i Integration
		var cfgJSON []byte
		if err := rows.Scan(&i.ID, &i.OrgID, &i.Type, &i.Name, &cfgJSON,
			&i.CreatedAt, &i.UpdatedAt); err != nil {
			return nil, fmt.Errorf("failed to scan integration: %w", err)
		}
		if err := json.Unmarshal(cfgJSON, &i.Config); err != nil {
			return nil, fmt.Errorf("failed to unmarshal integration config: %w", err)
		}
		list = append(list, i)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating integrations: %w", err)
	}
	return list, nil
}

func (s *PostgresStore) UpsertIntegration(ctx context.Context, i Integration) error {
	cfg, err := json.Marshal(i.Config)
	if err != nil {
		return fmt.Errorf("failed to marshal integration config: %w", err)
	}
	_, err = s.db.ExecContext(ctx, `
		INSERT INTO integrations (id, org_id, type, name, config, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7)
		ON CONFLICT (org_id, type) DO UPDATE
		SET name=$4, config=$5, updated_at=$7`,
		i.ID, i.OrgID, i.Type, i.Name, cfg, i.CreatedAt, i.UpdatedAt)
	if err != nil {
		return fmt.Errorf("failed to upsert integration %s: %w", i.ID, err)
	}
	return nil
}

func (s *PostgresStore) DeleteIntegration(ctx context.Context, id, orgID string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM integrations WHERE id=$1 AND org_id=$2`, id, orgID)
	if err != nil {
		return fmt.Errorf("failed to delete integration %s: %w", id, err)
	}
	return nil
}

func (s *PostgresStore) GetOrgIntegrationByType(ctx context.Context, orgID, intType string) (Integration, error) {
	var i Integration
	var cfgJSON []byte
	err := s.db.QueryRowContext(ctx, `
		SELECT id, org_id, type, name, config, created_at, updated_at
		FROM integrations WHERE org_id=$1 AND type=$2 LIMIT 1`, orgID, intType,
	).Scan(&i.ID, &i.OrgID, &i.Type, &i.Name, &cfgJSON, &i.CreatedAt, &i.UpdatedAt)
	if err == sql.ErrNoRows {
		return i, fmt.Errorf("integration not found: %w", ErrJobNotFound)
	}
	if err != nil {
		return i, fmt.Errorf("failed to get integration by type %s: %w", intType, err)
	}
	if err := json.Unmarshal(cfgJSON, &i.Config); err != nil {
		return i, fmt.Errorf("failed to unmarshal integration config: %w", err)
	}
	return i, nil
}

// --- Monorepo Deployments ---------------------------------------------------

func (s *PostgresStore) CreateMonorepoDeployment(ctx context.Context, m MonorepoDeployment) error {
	servicesJSON, err := ServicesToJSONB(m.Services)
	if err != nil {
		return fmt.Errorf("failed to marshal services: %w", err)
	}
	_, err = s.db.ExecContext(ctx, `
		INSERT INTO monorepo_deployments (id, org_id, repo, branch, root_path, services, status, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
		m.ID, m.OrgID, m.Repo, m.Branch, m.RootPath, servicesJSON, m.Status, m.CreatedAt, m.UpdatedAt)
	if err != nil {
		return fmt.Errorf("failed to create monorepo deployment %s: %w", m.ID, err)
	}
	return nil
}

func (s *PostgresStore) GetMonorepoDeployment(ctx context.Context, id, orgID string) (MonorepoDeployment, error) {
	var m MonorepoDeployment
	var servicesJSON string
	err := s.db.QueryRowContext(ctx, `
		SELECT id, org_id, repo, branch, root_path, services, status, created_at, updated_at
		FROM monorepo_deployments WHERE id=$1 AND org_id=$2`, id, orgID,
	).Scan(&m.ID, &m.OrgID, &m.Repo, &m.Branch, &m.RootPath, &servicesJSON, &m.Status, &m.CreatedAt, &m.UpdatedAt)
	if err == sql.ErrNoRows {
		return m, fmt.Errorf("monorepo deployment not found: %w", ErrJobNotFound)
	}
	if err != nil {
		return m, fmt.Errorf("failed to get monorepo deployment %s: %w", id, err)
	}
	m.Services, err = JSONBToServices(servicesJSON)
	if err != nil {
		return m, fmt.Errorf("failed to unmarshal services: %w", err)
	}
	return m, nil
}

func (s *PostgresStore) ListMonorepoDeployments(ctx context.Context, orgID string, limit, offset int) ([]MonorepoDeployment, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, org_id, repo, branch, root_path, services, status, created_at, updated_at
		FROM monorepo_deployments WHERE org_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`, orgID, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to list monorepo deployments: %w", err)
	}
	defer rows.Close()
	var list []MonorepoDeployment
	for rows.Next() {
		var m MonorepoDeployment
		var servicesJSON string
		if err := rows.Scan(&m.ID, &m.OrgID, &m.Repo, &m.Branch, &m.RootPath, &servicesJSON, &m.Status, &m.CreatedAt, &m.UpdatedAt); err != nil {
			return nil, fmt.Errorf("failed to scan monorepo deployment: %w", err)
		}
		m.Services, err = JSONBToServices(servicesJSON)
		if err != nil {
			return nil, fmt.Errorf("failed to unmarshal services: %w", err)
		}
		list = append(list, m)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating monorepo deployments: %w", err)
	}
	return list, nil
}

func (s *PostgresStore) UpdateMonorepoDeploymentStatus(ctx context.Context, id, status string) error {
	_, err := s.db.ExecContext(ctx, `
		UPDATE monorepo_deployments SET status=$1, updated_at=$2 WHERE id=$3`, status, time.Now(), id)
	if err != nil {
		return fmt.Errorf("failed to update monorepo deployment status for %s: %w", id, err)
	}
	return nil
}

func (s *PostgresStore) DeleteMonorepoDeployment(ctx context.Context, id, orgID string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM monorepo_deployments WHERE id=$1 AND org_id=$2`, id, orgID)
	if err != nil {
		return fmt.Errorf("failed to delete monorepo deployment %s: %w", id, err)
	}
	return nil
}

// --- Port Allocation ---------------------------------------------------------

// AllocatePorts allocates unique ports for a list of services using transactional locking.
// Returns a map of service name to allocated port.
func (s *PostgresStore) AllocatePorts(ctx context.Context, services []Service, deploymentID string) (map[string]int, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("begin transaction: %w", err)
	}
	defer tx.Rollback()

	portMap := make(map[string]int)
	startPort := 8000 // Start allocating from port 8000

	for _, svc := range services {
		// Find next available port
		var port int
		for port = startPort; port < 9999; port++ {
			var exists bool
			err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM ports WHERE port=$1)`, port).Scan(&exists)
			if err != nil {
				continue
			}
			if !exists {
				break
			}
		}

		if port >= 9999 {
			return nil, fmt.Errorf("no available ports in range 8000-9999")
		}

		// Allocate the port
		_, err = tx.ExecContext(ctx, `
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
func (s *PostgresStore) ReleasePorts(ctx context.Context, deploymentID string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM ports WHERE deployment_id=$1`, deploymentID)
	if err != nil {
		return fmt.Errorf("failed to release ports for deployment %s: %w", deploymentID, err)
	}
	return nil
}

// GetServicePort returns the allocated port for a specific service.
func (s *PostgresStore) GetServicePort(ctx context.Context, serviceName, deploymentID string) (int, error) {
	var port int
	err := s.db.QueryRowContext(ctx, `
		SELECT port FROM ports WHERE service_id=$1 AND deployment_id=$2`,
		serviceName, deploymentID).Scan(&port)
	if err == sql.ErrNoRows {
		return 0, fmt.Errorf("service port not found: %w", ErrJobNotFound)
	}
	if err != nil {
		return 0, fmt.Errorf("failed to get service port: %w", err)
	}
	return port, nil
}

// --- Multi-Service Rollback -------------------------------------------------

// RollbackMonorepoDeployment rolls back all services in a monorepo deployment
// to their previous successful commit SHAs.
func (s *PostgresStore) RollbackMonorepoDeployment(ctx context.Context, id, orgID string) error {
	// Get the monorepo deployment
	m, err := s.GetMonorepoDeployment(ctx, id, orgID)
	if err != nil {
		return fmt.Errorf("failed to get monorepo deployment: %w", err)
	}

	// Rollback each service individually
	for _, svc := range m.Services {
		// Find previous successful deployment for this service
		var prevCommitSHA, prevArtifactPath string
		err := s.db.QueryRowContext(ctx, `
			SELECT previous_commit_sha, previous_artifact_path
			FROM deployments
			WHERE org_id=$1 AND repo=$2 AND status='live'
			ORDER BY created_at DESC LIMIT 1`,
			orgID, m.Repo).Scan(&prevCommitSHA, &prevArtifactPath)
		if err == sql.ErrNoRows {
			// No previous deployment for this service - skip
			continue
		}
		if err != nil {
			return fmt.Errorf("failed to query previous deployment for service %s: %w", svc.Name, err)
		}

		// Update service with previous commit
		svc.EnvVars["_rollback_commit"] = prevCommitSHA
		svc.EnvVars["_rollback_artifact"] = prevArtifactPath
	}

	// Update the monorepo deployment with rolled back services
	servicesJSON, err := ServicesToJSONB(m.Services)
	if err != nil {
		return fmt.Errorf("failed to marshal services: %w", err)
	}

	_, err = s.db.ExecContext(ctx, `
		UPDATE monorepo_deployments
		SET services=$1, status='rolling_back', updated_at=$2
		WHERE id=$3 AND org_id=$4`,
		servicesJSON, time.Now(), id, orgID)
	if err != nil {
		return fmt.Errorf("failed to update monorepo deployment: %w", err)
	}
	return nil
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
func (s *PostgresStore) CreateBlueGreenDeployment(ctx context.Context, bg BlueGreenDeployment) error {
	_, err := s.db.ExecContext(ctx, `
		INSERT INTO blue_green_deployments (id, org_id, deployment_id, blue_version, green_version, active_color, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
		bg.ID, bg.OrgID, bg.DeploymentID, bg.BlueVersion, bg.GreenVersion, bg.ActiveColor, bg.CreatedAt, bg.UpdatedAt)
	if err != nil {
		return fmt.Errorf("failed to create blue-green deployment %s: %w", bg.ID, err)
	}
	return nil
}

// SwitchBlueGreen switches traffic from blue to green or vice versa.
func (s *PostgresStore) SwitchBlueGreen(ctx context.Context, id, orgID, newColor string) error {
	_, err := s.db.ExecContext(ctx, `
		UPDATE blue_green_deployments
		SET active_color=$1, updated_at=$2
		WHERE id=$3 AND org_id=$4`,
		newColor, time.Now(), id, orgID)
	if err != nil {
		return fmt.Errorf("failed to switch blue-green deployment %s: %w", id, err)
	}
	return nil
}

// --- Shared Resource Pooling -----------------------------------------------

// CreateSharedResource creates a shared resource entry.
func (s *PostgresStore) CreateSharedResource(ctx context.Context, r SharedResource) error {
	credsJSON, err := json.Marshal(r.Credentials)
	if err != nil {
		return fmt.Errorf("failed to marshal credentials: %w", err)
	}
	_, err = s.db.ExecContext(ctx, `
		INSERT INTO shared_resources (id, org_id, type, host, port, database, username, password, credentials, allocated_at, expires_at, last_used_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
		r.ID, r.OrgID, r.Type, r.Host, r.Port, r.Database, r.Username, r.Password, credsJSON, r.AllocatedAt, r.ExpiresAt, r.LastUsedAt)
	if err != nil {
		return fmt.Errorf("failed to create shared resource %s: %w", r.ID, err)
	}
	return nil
}

// GetSharedResource retrieves a shared resource by ID.
func (s *PostgresStore) GetSharedResource(ctx context.Context, id string) (SharedResource, error) {
	var r SharedResource
	var credsJSON []byte
	var db sql.NullString
	err := s.db.QueryRowContext(ctx, `
		SELECT id, org_id, type, host, port, database, username, password, credentials, allocated_at, expires_at, last_used_at
		FROM shared_resources WHERE id=$1`, id,
	).Scan(&r.ID, &r.OrgID, &r.Type, &r.Host, &r.Port, &db, &r.Username, &r.Password, &credsJSON, &r.AllocatedAt, &r.ExpiresAt, &r.LastUsedAt)
	if err == sql.ErrNoRows {
		return r, fmt.Errorf("shared resource not found: %w", ErrJobNotFound)
	}
	if err != nil {
		return r, fmt.Errorf("failed to get shared resource %s: %w", id, err)
	}
	if db.Valid {
		r.Database = db.String
	}
	if err := json.Unmarshal(credsJSON, &r.Credentials); err != nil {
		return r, fmt.Errorf("failed to unmarshal credentials: %w", err)
	}
	return r, nil
}

// DeleteSharedResource deletes a shared resource.
func (s *PostgresStore) DeleteSharedResource(ctx context.Context, id string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM shared_resources WHERE id=$1`, id)
	if err != nil {
		return fmt.Errorf("failed to delete shared resource %s: %w", id, err)
	}
	return nil
}

// RefreshSharedResource extends the TTL of a resource.
func (s *PostgresStore) RefreshSharedResource(ctx context.Context, id string, ttl time.Duration) error {
	_, err := s.db.ExecContext(ctx, `
		UPDATE shared_resources
		SET expires_at=$1, last_used_at=$2
		WHERE id=$3`,
		time.Now().Add(ttl), time.Now(), id)
	if err != nil {
		return fmt.Errorf("failed to refresh shared resource %s: %w", id, err)
	}
	return nil
}

// GCSharedResources performs garbage collection on expired resources.
func (s *PostgresStore) GCSharedResources(ctx context.Context) (int, error) {
	result, err := s.db.ExecContext(ctx, `DELETE FROM shared_resources WHERE expires_at < NOW()`)
	if err != nil {
		return 0, fmt.Errorf("failed to GC shared resources: %w", err)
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

// AuditLog tracks important operations for compliance and debugging.
type AuditLog struct {
	ID        string    `json:"id"`
	OrgID     string    `json:"org_id"`
	UserID    string    `json:"user_id"`
	Action    string    `json:"action"`      // delete_deployment, update_status, etc.
	Resource  string    `json:"resource"`    // deployment:abc123
	Details   string    `json:"details"`     // JSON-encoded details
	CreatedAt time.Time `json:"created_at"`
}

// CreateAuditLog creates an audit log entry.
func (s *PostgresStore) CreateAuditLog(ctx context.Context, log AuditLog) error {
	_, err := s.db.ExecContext(ctx, `
		INSERT INTO audit_logs (id, org_id, user_id, action, resource, details, created_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7)`,
		log.ID, log.OrgID, log.UserID, log.Action, log.Resource, log.Details, log.CreatedAt)
	if err != nil {
		return fmt.Errorf("failed to create audit log: %w", err)
	}
	return nil
}

// ListAuditLogs retrieves audit logs for an organization.
func (s *PostgresStore) ListAuditLogs(ctx context.Context, orgID string, limit, offset int) ([]AuditLog, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, org_id, user_id, action, resource, details, created_at
		FROM audit_logs WHERE org_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`, orgID, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to list audit logs: %w", err)
	}
	defer rows.Close()
	var list []AuditLog
	for rows.Next() {
		var log AuditLog
		if err := rows.Scan(&log.ID, &log.OrgID, &log.UserID, &log.Action, &log.Resource, &log.Details, &log.CreatedAt); err != nil {
			return nil, fmt.Errorf("failed to scan audit log: %w", err)
		}
		list = append(list, log)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating audit logs: %w", err)
	}
	return list, nil
}

// CreateDeploymentEnvironment creates a new environment for a deployment.
func (s *PostgresStore) CreateDeploymentEnvironment(ctx context.Context, env DeploymentEnvironment) error {
	envVarsJSON, err := json.Marshal(env.EnvVars)
	if err != nil {
		return fmt.Errorf("failed to marshal env vars: %w", err)
	}
	_, err = s.db.ExecContext(ctx, `
		INSERT INTO deployment_environments (id, deployment_id, name, env_vars, is_default, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7)`,
		env.ID, env.DeploymentID, env.Name, envVarsJSON, env.IsDefault, env.CreatedAt, env.UpdatedAt)
	if err != nil {
		return fmt.Errorf("failed to create deployment environment %s: %w", env.ID, err)
	}
	return nil
}

// GetDeploymentEnvironment retrieves a specific environment.
func (s *PostgresStore) GetDeploymentEnvironment(ctx context.Context, id string) (DeploymentEnvironment, error) {
	var env DeploymentEnvironment
	var envVarsJSON []byte
	err := s.db.QueryRowContext(ctx, `
		SELECT id, deployment_id, name, env_vars, is_default, created_at, updated_at
		FROM deployment_environments WHERE id=$1`, id,
	).Scan(&env.ID, &env.DeploymentID, &env.Name, &envVarsJSON, &env.IsDefault, &env.CreatedAt, &env.UpdatedAt)
	if err == sql.ErrNoRows {
		return env, fmt.Errorf("deployment environment not found: %w", ErrJobNotFound)
	}
	if err != nil {
		return env, fmt.Errorf("failed to get deployment environment %s: %w", id, err)
	}
	if err := json.Unmarshal(envVarsJSON, &env.EnvVars); err != nil {
		return env, fmt.Errorf("failed to unmarshal env vars: %w", err)
	}
	return env, nil
}

// ListDeploymentEnvironments lists all environments for a deployment.
func (s *PostgresStore) ListDeploymentEnvironments(ctx context.Context, deploymentID string) ([]DeploymentEnvironment, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, deployment_id, name, env_vars, is_default, created_at, updated_at
		FROM deployment_environments WHERE deployment_id=$1 ORDER BY created_at`, deploymentID)
	if err != nil {
		return nil, fmt.Errorf("failed to list deployment environments: %w", err)
	}
	defer rows.Close()
	var list []DeploymentEnvironment
	for rows.Next() {
		var env DeploymentEnvironment
		var envVarsJSON []byte
		if err := rows.Scan(&env.ID, &env.DeploymentID, &env.Name, &envVarsJSON, &env.IsDefault, &env.CreatedAt, &env.UpdatedAt); err != nil {
			return nil, fmt.Errorf("failed to scan deployment environment: %w", err)
		}
		if err := json.Unmarshal(envVarsJSON, &env.EnvVars); err != nil {
			return nil, fmt.Errorf("failed to unmarshal env vars: %w", err)
		}
		list = append(list, env)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating deployment environments: %w", err)
	}
	return list, nil
}

// UpdateDeploymentEnvironment updates an environment's env vars.
func (s *PostgresStore) UpdateDeploymentEnvironment(ctx context.Context, id string, envVars map[string]string) error {
	envVarsJSON, err := json.Marshal(envVars)
	if err != nil {
		return fmt.Errorf("failed to marshal env vars: %w", err)
	}
	_, err = s.db.ExecContext(ctx, `
		UPDATE deployment_environments
		SET env_vars=$1, updated_at=$2
		WHERE id=$3`,
		envVarsJSON, time.Now(), id)
	if err != nil {
		return fmt.Errorf("failed to update deployment environment %s: %w", id, err)
	}
	return nil
}

// SetDefaultEnvironment sets an environment as the default for its deployment.
func (s *PostgresStore) SetDefaultEnvironment(ctx context.Context, id, deploymentID string) error {
	// First, unset all defaults for this deployment
	_, err := s.db.ExecContext(ctx, `
		UPDATE deployment_environments
		SET is_default=false
		WHERE deployment_id=$1`, deploymentID)
	if err != nil {
		return fmt.Errorf("failed to unset default environments: %w", err)
	}
	// Then set the new default
	_, err = s.db.ExecContext(ctx, `
		UPDATE deployment_environments
		SET is_default=true, updated_at=$1
		WHERE id=$2`, time.Now(), id)
	if err != nil {
		return fmt.Errorf("failed to set default environment %s: %w", id, err)
	}
	return nil
}

// DeleteDeploymentEnvironment deletes an environment.
func (s *PostgresStore) DeleteDeploymentEnvironment(ctx context.Context, id string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM deployment_environments WHERE id=$1`, id)
	if err != nil {
		return fmt.Errorf("failed to delete deployment environment %s: %w", id, err)
	}
	return nil
}
