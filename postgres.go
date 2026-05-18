package taskqueue

import (
	"database/sql"
	"fmt"
	"time"

	_ "github.com/lib/pq"
)

const schema = `
CREATE TABLE IF NOT EXISTS jobs (
    id          TEXT        PRIMARY KEY,
    type        TEXT        NOT NULL,
    payload     BYTEA,
    status      TEXT        NOT NULL DEFAULT 'pending',
    priority    INT         NOT NULL DEFAULT 0,
    retries     INT         NOT NULL DEFAULT 0,
    max_retries INT         NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`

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
			(id, type, payload, status, priority, retries, max_retries, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
		ON CONFLICT (id) DO NOTHING`,
		job.ID, job.Type, job.Payload, string(job.Status),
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
		SELECT id, type, payload, status, priority, retries, max_retries, created_at, updated_at
		FROM jobs WHERE id=$1`, id)
	return scanJob(row)
}

func (s *PostgresStore) List(filter *Status) ([]Job, error) {
	var (
		rows *sql.Rows
		err  error
	)
	const base = `SELECT id, type, payload, status, priority, retries, max_retries, created_at, updated_at FROM jobs`
	if filter == nil {
		rows, err = s.db.Query(base + ` ORDER BY created_at DESC`)
	} else {
		rows, err = s.db.Query(base+` WHERE status=$1 ORDER BY created_at DESC`, string(*filter))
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
	err := s.Scan(
		&j.ID, &j.Type, &j.Payload, &status,
		&j.Priority, &j.Retries, &j.MaxRetries,
		&j.CreatedAt, &j.UpdatedAt,
	)
	j.Status = Status(status)
	return j, err
}
