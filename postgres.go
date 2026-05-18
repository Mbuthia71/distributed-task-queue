package taskqueue

import (
	"database/sql"
	"fmt"
	"time"

	_ "github.com/lib/pq"
)

const schema = `
CREATE TABLE IF NOT EXISTS orgs (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    slug       TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    org_id        TEXT NOT NULL REFERENCES orgs(id),
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'member',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_keys (
    id           TEXT PRIMARY KEY,
    org_id       TEXT NOT NULL REFERENCES orgs(id),
    name         TEXT NOT NULL,
    prefix       TEXT NOT NULL,
    key_hash     TEXT NOT NULL UNIQUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS jobs (
    id          TEXT        PRIMARY KEY,
    org_id      TEXT,
    type        TEXT        NOT NULL,
    payload     BYTEA,
    status      TEXT        NOT NULL DEFAULT 'pending',
    priority    INT         NOT NULL DEFAULT 0,
    retries     INT         NOT NULL DEFAULT 0,
    max_retries INT         NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS org_id TEXT;
`

// PostgresStore implements JobStore using PostgreSQL as the durable backing store.
type PostgresStore struct {
	db *sql.DB
}

// NewPostgresStore opens a connection, pings it, and applies the schema.
func NewPostgresStore(dsn string) (*PostgresStore, error) {
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		return nil, fmt.Errorf("open postgres: %w", err)
	}
	if err := db.Ping(); err != nil {
		return nil, fmt.Errorf("ping postgres: %w", err)
	}
	if _, err := db.Exec(schema); err != nil {
		return nil, fmt.Errorf("apply schema: %w", err)
	}
	return &PostgresStore{db: db}, nil
}

func (s *PostgresStore) Close() error { return s.db.Close() }

// Save inserts a new job row. Duplicate IDs are silently ignored so that
// callers can safely retry without risking double-inserts.
func (s *PostgresStore) Save(job Job) error {
	_, err := s.db.Exec(`
		INSERT INTO jobs
			(id, org_id, type, payload, status, priority, retries, max_retries, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
		ON CONFLICT (id) DO NOTHING`,
		job.ID, job.OrgID, job.Type, job.Payload, string(job.Status),
		job.Priority, job.Retries, job.MaxRetries,
		job.CreatedAt, job.UpdatedAt,
	)
	return err
}

// UpdateStatus changes a job's status and, when retries >= 0, its retry count.
func (s *PostgresStore) UpdateStatus(jobID string, status Status, retries int) error {
	now := time.Now()
	if retries >= 0 {
		_, err := s.db.Exec(
			`UPDATE jobs SET status=$1, retries=$2, updated_at=$3 WHERE id=$4`,
			string(status), retries, now, jobID,
		)
		return err
	}
	_, err := s.db.Exec(
		`UPDATE jobs SET status=$1, updated_at=$2 WHERE id=$3`,
		string(status), now, jobID,
	)
	return err
}

func (s *PostgresStore) GetByID(id string) (Job, error) {
	row := s.db.QueryRow(`
		SELECT id, org_id, type, payload, status, priority, retries, max_retries, created_at, updated_at
		FROM jobs WHERE id=$1`, id)
	return scanJob(row)
}

func (s *PostgresStore) List(filter *Status) ([]Job, error) {
	return s.ListByOrg("", filter)
}

func (s *PostgresStore) ListByOrg(orgID string, filter *Status) ([]Job, error) {
	const base = `SELECT id, org_id, type, payload, status, priority, retries, max_retries, created_at, updated_at FROM jobs`
	var (
		rows *sql.Rows
		err  error
	)
	switch {
	case orgID != "" && filter != nil:
		rows, err = s.db.Query(base+` WHERE org_id=$1 AND status=$2 ORDER BY created_at DESC`, orgID, string(*filter))
	case orgID != "":
		rows, err = s.db.Query(base+` WHERE org_id=$1 ORDER BY created_at DESC`, orgID)
	case filter != nil:
		rows, err = s.db.Query(base+` WHERE status=$1 ORDER BY created_at DESC`, string(*filter))
	default:
		rows, err = s.db.Query(base + ` ORDER BY created_at DESC`)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var jobs []Job
	for rows.Next() {
		j, err := scanJob(rows)
		if err != nil {
			return nil, err
		}
		jobs = append(jobs, j)
	}
	return jobs, rows.Err()
}

// scanner is satisfied by both *sql.Row and *sql.Rows.
type scanner interface {
	Scan(dest ...any) error
}

func (s *PostgresStore) UpdatePayload(jobID string, payload []byte) error {
	_, err := s.db.Exec(
		`UPDATE jobs SET payload=$1, updated_at=$2 WHERE id=$3`,
		payload, time.Now(), jobID,
	)
	return err
}

func scanJob(s scanner) (Job, error) {
	var j Job
	var status string
	var orgID sql.NullString
	err := s.Scan(
		&j.ID, &orgID, &j.Type, &j.Payload, &status,
		&j.Priority, &j.Retries, &j.MaxRetries,
		&j.CreatedAt, &j.UpdatedAt,
	)
	j.Status = Status(status)
	j.OrgID = orgID.String
	return j, err
}

// --- TenantStore implementation -------------------------------------------

func (s *PostgresStore) CreateOrg(org Org) error {
	_, err := s.db.Exec(
		`INSERT INTO orgs (id, name, slug, created_at) VALUES ($1,$2,$3,$4)`,
		org.ID, org.Name, org.Slug, org.CreatedAt,
	)
	return err
}

func (s *PostgresStore) GetOrgBySlug(slug string) (Org, error) {
	var o Org
	err := s.db.QueryRow(`SELECT id, name, slug, created_at FROM orgs WHERE slug=$1`, slug).
		Scan(&o.ID, &o.Name, &o.Slug, &o.CreatedAt)
	if err == sql.ErrNoRows {
		return o, ErrJobNotFound
	}
	return o, err
}

func (s *PostgresStore) CreateUser(u User) error {
	_, err := s.db.Exec(
		`INSERT INTO users (id, org_id, email, password_hash, role, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
		u.ID, u.OrgID, u.Email, u.PasswordHash, u.Role, u.CreatedAt,
	)
	return err
}

func (s *PostgresStore) GetUserByEmail(email string) (User, error) {
	var u User
	err := s.db.QueryRow(
		`SELECT id, org_id, email, password_hash, role, created_at FROM users WHERE email=$1`, email,
	).Scan(&u.ID, &u.OrgID, &u.Email, &u.PasswordHash, &u.Role, &u.CreatedAt)
	if err == sql.ErrNoRows {
		return u, ErrJobNotFound
	}
	return u, err
}

func (s *PostgresStore) GetUserByID(id string) (User, error) {
	var u User
	err := s.db.QueryRow(
		`SELECT id, org_id, email, password_hash, role, created_at FROM users WHERE id=$1`, id,
	).Scan(&u.ID, &u.OrgID, &u.Email, &u.PasswordHash, &u.Role, &u.CreatedAt)
	if err == sql.ErrNoRows {
		return u, ErrJobNotFound
	}
	return u, err
}

func (s *PostgresStore) CreateAPIKey(key APIKey) error {
	_, err := s.db.Exec(
		`INSERT INTO api_keys (id, org_id, name, prefix, key_hash, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
		key.ID, key.OrgID, key.Name, key.Prefix, key.KeyHash, key.CreatedAt,
	)
	return err
}

func (s *PostgresStore) GetAPIKeyByHash(hash string) (APIKey, error) {
	var k APIKey
	var lastUsed sql.NullTime
	err := s.db.QueryRow(
		`SELECT id, org_id, name, prefix, key_hash, created_at, last_used_at FROM api_keys WHERE key_hash=$1`, hash,
	).Scan(&k.ID, &k.OrgID, &k.Name, &k.Prefix, &k.KeyHash, &k.CreatedAt, &lastUsed)
	if err == sql.ErrNoRows {
		return k, ErrJobNotFound
	}
	if lastUsed.Valid {
		k.LastUsedAt = &lastUsed.Time
	}
	return k, err
}

func (s *PostgresStore) ListAPIKeys(orgID string) ([]APIKey, error) {
	rows, err := s.db.Query(
		`SELECT id, org_id, name, prefix, key_hash, created_at, last_used_at FROM api_keys WHERE org_id=$1 ORDER BY created_at DESC`, orgID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var keys []APIKey
	for rows.Next() {
		var k APIKey
		var lastUsed sql.NullTime
		if err := rows.Scan(&k.ID, &k.OrgID, &k.Name, &k.Prefix, &k.KeyHash, &k.CreatedAt, &lastUsed); err != nil {
			return nil, err
		}
		if lastUsed.Valid {
			k.LastUsedAt = &lastUsed.Time
		}
		keys = append(keys, k)
	}
	return keys, rows.Err()
}

func (s *PostgresStore) DeleteAPIKey(id, orgID string) error {
	_, err := s.db.Exec(`DELETE FROM api_keys WHERE id=$1 AND org_id=$2`, id, orgID)
	return err
}

func (s *PostgresStore) TouchAPIKey(id string) error {
	_, err := s.db.Exec(`UPDATE api_keys SET last_used_at=NOW() WHERE id=$1`, id)
	return err
}
