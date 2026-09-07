package taskqueue

import (
	"context"
	"database/sql"
	"encoding/json"
	"time"
)

// NullString is a sql.NullString that JSON-marshals to a string or null
// instead of exposing the internal {String, Valid} fields.
type NullString struct {
	sql.NullString
}

func (s NullString) MarshalJSON() ([]byte, error) {
	if !s.Valid {
		return []byte("null"), nil
	}
	return json.Marshal(s.String)
}

func (s *NullString) UnmarshalJSON(data []byte) error {
	if string(data) == "null" {
		s.String, s.Valid = "", false
		return nil
	}
	err := json.Unmarshal(data, &s.String)
	s.Valid = err == nil
	return err
}

// StackService is a single deployable service that belongs to a Stack.
// Services in the same stack share a Docker network and can reach each
// other by container name (e.g. http://fineract:8080).
type StackService struct {
	ID            string            `json:"id"`
	StackID       string            `json:"stack_id"`
	Name          string            `json:"name"` // container name + DNS hostname on the stack network
	Repo          string            `json:"repo"`
	Branch        string            `json:"branch"`
	Subdirectory  string            `json:"subdirectory,omitempty"` // path within repo for monorepo support
	Framework     FrameworkType     `json:"framework,omitempty"`
	ContainerPort int               `json:"container_port"` // port the service listens on inside its container
	Expose        bool              `json:"expose"`          // allocate a public host port + nginx route
	EnvVars       map[string]string `json:"env_vars,omitempty"`
	BuildCommand  string            `json:"build_command,omitempty"` // custom build command override
	Status        string            `json:"status"`
	URL           string            `json:"url,omitempty"`
	Port          int               `json:"port,omitempty"` // allocated host port, only set if Expose
	CreatedAt     time.Time         `json:"created_at"`
	UpdatedAt     time.Time         `json:"updated_at"`
}

// Stack groups multiple StackServices that are deployed together on a shared
// Docker network, so services can reference each other by name instead of
// localhost. This is what real multi-service apps (e.g. a backend + bridge +
// admin panel) need instead of one-container-per-deployment.
type Stack struct {
	ID                  string         `json:"id"`
	OrgID               string         `json:"org_id"`
	Name                string         `json:"name"`
	Slug                string         `json:"slug"`
	NetworkName         string         `json:"network_name"`
	Status              string         `json:"status"`
	JobID               string         `json:"job_id"`
	CustomDomain        NullString     `json:"custom_domain"`
	CustomDomainVerified bool          `json:"custom_domain_verified"`
	CustomDomainSSL     NullString     `json:"custom_domain_ssl"`
	Services            []StackService `json:"services"`
	CreatedAt           time.Time      `json:"created_at"`
	UpdatedAt           time.Time      `json:"updated_at"`
}

// StackDeployPayload is the job payload for "stack_deploy" jobs.
type StackDeployPayload struct {
	JobID   string `json:"job_id"`
	StackID string `json:"stack_id"`
	OrgID   string `json:"org_id"`
}

// --- Store methods ----------------------------------------------------------

func (s *PostgresStore) CreateStack(st Stack) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	_, err = tx.Exec(`
		INSERT INTO stacks (id, org_id, name, slug, network_name, status, job_id, custom_domain, custom_domain_verified, custom_domain_ssl, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
		st.ID, st.OrgID, st.Name, st.Slug, st.NetworkName, st.Status, st.JobID, st.CustomDomain, st.CustomDomainVerified, st.CustomDomainSSL, st.CreatedAt, st.UpdatedAt)
	if err != nil {
		return err
	}

	for _, svc := range st.Services {
		if svc.EnvVars == nil {
			svc.EnvVars = map[string]string{}
		}
		envJSON, _ := json.Marshal(svc.EnvVars)
		_, err = tx.Exec(`
			INSERT INTO stack_services (id, stack_id, name, repo, branch, subdirectory, framework, container_port, expose, env_vars, build_command, status, url, port, created_at, updated_at)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
			svc.ID, st.ID, svc.Name, svc.Repo, svc.Branch, svc.Subdirectory, string(svc.Framework), svc.ContainerPort, svc.Expose,
			string(envJSON), svc.BuildCommand, svc.Status, svc.URL, svc.Port, svc.CreatedAt, svc.UpdatedAt)
		if err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (s *PostgresStore) UpdateStack(st Stack) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	_, err = tx.Exec(`
		UPDATE stacks
		SET name=$1, slug=$2, network_name=$3, status=$4, job_id=$5, custom_domain=$6, custom_domain_verified=$7, custom_domain_ssl=$8, updated_at=$9
		WHERE id=$10 AND org_id=$11`,
		st.Name, st.Slug, st.NetworkName, st.Status, st.JobID, st.CustomDomain, st.CustomDomainVerified, st.CustomDomainSSL, st.UpdatedAt, st.ID, st.OrgID)
	if err != nil {
		return err
	}

	_, err = tx.Exec(`DELETE FROM stack_services WHERE stack_id=$1`, st.ID)
	if err != nil {
		return err
	}

	for _, svc := range st.Services {
		if svc.EnvVars == nil {
			svc.EnvVars = map[string]string{}
		}
		envJSON, _ := json.Marshal(svc.EnvVars)
		_, err = tx.Exec(`
			INSERT INTO stack_services (id, stack_id, name, repo, branch, subdirectory, framework, container_port, expose, env_vars, build_command, status, url, port, created_at, updated_at)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
			svc.ID, st.ID, svc.Name, svc.Repo, svc.Branch, svc.Subdirectory, string(svc.Framework), svc.ContainerPort, svc.Expose,
			string(envJSON), svc.BuildCommand, svc.Status, svc.URL, svc.Port, svc.CreatedAt, svc.UpdatedAt)
		if err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (s *PostgresStore) GetStack(id, orgID string) (Stack, error) {
	var st Stack
	err := s.db.QueryRow(`
		SELECT id, org_id, name, slug, network_name, status, job_id, custom_domain, custom_domain_verified, custom_domain_ssl, created_at, updated_at
		FROM stacks WHERE id=$1 AND org_id=$2`, id, orgID,
	).Scan(&st.ID, &st.OrgID, &st.Name, &st.Slug, &st.NetworkName, &st.Status, &st.JobID, &st.CustomDomain, &st.CustomDomainVerified, &st.CustomDomainSSL, &st.CreatedAt, &st.UpdatedAt)
	if err == sql.ErrNoRows {
		return st, ErrJobNotFound
	}
	if err != nil {
		return st, err
	}
	st.Services, err = s.listStackServices(id)
	return st, err
}

func (s *PostgresStore) ListStacks(orgID string) ([]Stack, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, name, slug, network_name, status, job_id, custom_domain, custom_domain_verified, custom_domain_ssl, created_at, updated_at
		FROM stacks WHERE org_id=$1 ORDER BY created_at DESC`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []Stack
	for rows.Next() {
		var st Stack
		if err := rows.Scan(&st.ID, &st.OrgID, &st.Name, &st.Slug, &st.NetworkName, &st.Status, &st.JobID, &st.CustomDomain, &st.CustomDomainVerified, &st.CustomDomainSSL, &st.CreatedAt, &st.UpdatedAt); err != nil {
			return nil, err
		}
		list = append(list, st)
	}
	for i := range list {
		list[i].Services, _ = s.listStackServices(list[i].ID)
	}
	return list, rows.Err()
}

func (s *PostgresStore) listStackServices(stackID string) ([]StackService, error) {
	rows, err := s.db.Query(`
		SELECT id, stack_id, name, repo, branch, subdirectory, framework, container_port, expose, env_vars, build_command, status, url, port, created_at, updated_at
		FROM stack_services WHERE stack_id=$1 ORDER BY created_at ASC`, stackID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []StackService
	for rows.Next() {
		var svc StackService
		var fw, envJSON string
		if err := rows.Scan(&svc.ID, &svc.StackID, &svc.Name, &svc.Repo, &svc.Branch, &svc.Subdirectory, &fw, &svc.ContainerPort,
			&svc.Expose, &envJSON, &svc.BuildCommand, &svc.Status, &svc.URL, &svc.Port, &svc.CreatedAt, &svc.UpdatedAt); err != nil {
			return nil, err
		}
		svc.Framework = FrameworkType(fw)
		_ = json.Unmarshal([]byte(envJSON), &svc.EnvVars)
		list = append(list, svc)
	}
	return list, rows.Err()
}

func (s *PostgresStore) UpdateStackStatus(id, status string) error {
	_, err := s.db.Exec(`UPDATE stacks SET status=$1, updated_at=$2 WHERE id=$3`, status, time.Now(), id)
	return err
}

func (s *PostgresStore) SetStackNetworkName(id, networkName string) error {
	_, err := s.db.Exec(`UPDATE stacks SET network_name=$1, updated_at=$2 WHERE id=$3`, networkName, time.Now(), id)
	return err
}

// UpdateStackServiceFramework persists an auto-detected framework onto a
// stack service. Stacks are created without a framework picker in the
// dashboard, so this is filled in at deploy time from the repo contents
// instead of staying blank forever.
func (s *PostgresStore) UpdateStackServiceFramework(id string, fw FrameworkType) error {
	_, err := s.db.Exec(`UPDATE stack_services SET framework=$1, updated_at=$2 WHERE id=$3`,
		string(fw), time.Now(), id)
	return err
}

func (s *PostgresStore) UpdateStackServiceStatus(id, status, url string, port int) error {
	_, err := s.db.Exec(`
		UPDATE stack_services SET status=$1, url=$2, port=$3, updated_at=$4 WHERE id=$5`,
		status, url, port, time.Now(), id)
	return err
}

func (s *PostgresStore) DeleteStack(id, orgID string) error {
	_, err := s.db.Exec(`DELETE FROM stacks WHERE id=$1 AND org_id=$2`, id, orgID)
	return err
}

func (s *PostgresStore) SetStackCustomDomain(ctx context.Context, id, orgID, domain string) error {
	var d NullString
	if domain != "" {
		d = NullString{sql.NullString{String: domain, Valid: true}}
	}
	_, err := s.db.ExecContext(ctx, `
		UPDATE stacks SET custom_domain=$1, custom_domain_verified=false, custom_domain_ssl=$2, updated_at=$3
		WHERE id=$4 AND org_id=$5`,
		d, NullString{}, time.Now(), id, orgID)
	return err
}
