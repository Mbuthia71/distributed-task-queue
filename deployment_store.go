package taskqueue

import (
	"database/sql"
	"encoding/json"
	"time"
)

// Deployment tracks a single static-site deploy triggered from the console.
type Deployment struct {
	ID        string    `json:"id"`
	OrgID     string    `json:"org_id"`
	Name      string    `json:"name"`
	Repo      string    `json:"repo"`
	Branch    string    `json:"branch"`
	Slug      string    `json:"slug"`
	Status    string    `json:"status"`
	URL       string    `json:"url"`
	BuildLogs string    `json:"build_logs,omitempty"`
	CommitSHA string    `json:"commit_sha"`
	JobID     string    `json:"job_id"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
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
	_, err := s.db.Exec(`
		INSERT INTO deployments
			(id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
		d.ID, d.OrgID, d.Name, d.Repo, d.Branch, d.Slug, d.Status,
		d.URL, d.BuildLogs, d.CommitSHA, d.JobID, d.CreatedAt, d.UpdatedAt,
	)
	return err
}

func (s *PostgresStore) GetDeployment(id, orgID string) (Deployment, error) {
	var d Deployment
	err := s.db.QueryRow(`
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, created_at, updated_at
		FROM deployments WHERE id=$1 AND org_id=$2`, id, orgID,
	).Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Slug,
		&d.Status, &d.URL, &d.BuildLogs, &d.CommitSHA, &d.JobID,
		&d.CreatedAt, &d.UpdatedAt)
	if err == sql.ErrNoRows {
		return d, ErrJobNotFound
	}
	return d, err
}

func (s *PostgresStore) ListDeployments(orgID string) ([]Deployment, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, name, repo, branch, slug, status, url, build_logs, commit_sha, job_id, created_at, updated_at
		FROM deployments WHERE org_id=$1 ORDER BY created_at DESC`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []Deployment
	for rows.Next() {
		var d Deployment
		if err := rows.Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Slug,
			&d.Status, &d.URL, &d.BuildLogs, &d.CommitSHA, &d.JobID,
			&d.CreatedAt, &d.UpdatedAt); err != nil {
			return nil, err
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
	return i, json.Unmarshal(cfgJSON, &i.Config)
}
