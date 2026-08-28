package taskqueue

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

const schema = `
CREATE TABLE IF NOT EXISTS orgs (
    id             TEXT PRIMARY KEY,
    name           TEXT NOT NULL,
    slug           TEXT NOT NULL UNIQUE,
    remove_branding BOOLEAN NOT NULL DEFAULT false,
    ns1_host       TEXT NOT NULL DEFAULT '',
    ns2_host       TEXT NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
    last_used_at TIMESTAMPTZ,
    expires_at   TIMESTAMPTZ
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

ALTER TABLE orgs ADD COLUMN IF NOT EXISTS remove_branding BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS ns1_host TEXT NOT NULL DEFAULT '';
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS ns2_host TEXT NOT NULL DEFAULT '';
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS email_domain TEXT NOT NULL DEFAULT '';
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS email_domain_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS org_id TEXT;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS env_vars TEXT NOT NULL DEFAULT '{}';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS scopes TEXT NOT NULL DEFAULT '*';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS custom_domain TEXT;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS custom_domain_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS custom_domain_ssl BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS previous_commit_sha TEXT;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS previous_artifact_path TEXT;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS deployment_metrics (
    id              TEXT PRIMARY KEY,
    deployment_id   TEXT NOT NULL REFERENCES deployments(id) ON DELETE CASCADE,
    org_id          TEXT NOT NULL REFERENCES orgs(id),
    cpu_percent     REAL NOT NULL DEFAULT 0,
    memory_mb       INTEGER NOT NULL DEFAULT 0,
    memory_percent  REAL NOT NULL DEFAULT 0,
    disk_mb         INTEGER NOT NULL DEFAULT 0,
    network_in_mb   INTEGER NOT NULL DEFAULT 0,
    network_out_mb  INTEGER NOT NULL DEFAULT 0,
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS deployment_metrics_deployment_id_idx ON deployment_metrics(deployment_id);
CREATE INDEX IF NOT EXISTS deployment_metrics_org_id_idx ON deployment_metrics(org_id);
CREATE INDEX IF NOT EXISTS deployment_metrics_timestamp_idx ON deployment_metrics(timestamp DESC);

CREATE TABLE IF NOT EXISTS cloud_sms_keys (
    id                  TEXT PRIMARY KEY,
    org_id              TEXT NOT NULL REFERENCES orgs(id),
    name                TEXT NOT NULL,
    api_key             TEXT NOT NULL UNIQUE,
    sender_id           TEXT NOT NULL DEFAULT 'SAVANNAH',
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sms_logs (
    id                  TEXT PRIMARY KEY,
    key_id              TEXT NOT NULL REFERENCES cloud_sms_keys(id),
    to_number           TEXT NOT NULL,
    message_length      INT NOT NULL,
    status              TEXT NOT NULL,
    cost_in_credits     INT NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sms_logs_key_id_idx ON sms_logs(key_id);
CREATE INDEX IF NOT EXISTS sms_logs_created_at_idx ON sms_logs(created_at);

CREATE TABLE IF NOT EXISTS cloud_email_keys (
    id                      TEXT PRIMARY KEY,
    org_id                  TEXT NOT NULL REFERENCES orgs(id),
    name                    TEXT NOT NULL,
    api_key                 TEXT NOT NULL UNIQUE,
    verified_sender_domain  TEXT,
    is_active               BOOLEAN NOT NULL DEFAULT true,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS email_logs (
    id              TEXT PRIMARY KEY,
    key_id          TEXT NOT NULL REFERENCES cloud_email_keys(id),
    recipient       TEXT NOT NULL,
    subject         TEXT NOT NULL,
    status          TEXT NOT NULL,
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS email_logs_key_id_idx ON email_logs(key_id);
CREATE INDEX IF NOT EXISTS email_logs_timestamp_idx ON email_logs(timestamp);

CREATE TABLE IF NOT EXISTS cloud_mapping_keys (
    id              TEXT PRIMARY KEY,
    org_id          TEXT NOT NULL REFERENCES orgs(id),
    name            TEXT NOT NULL,
    api_key         TEXT NOT NULL UNIQUE,
    allowed_domains TEXT[] NOT NULL DEFAULT '{}',
    is_active       BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invites (
    id          TEXT PRIMARY KEY,
    org_id      TEXT NOT NULL REFERENCES orgs(id),
    email       TEXT NOT NULL,
    role        TEXT NOT NULL DEFAULT 'member',
    token       TEXT NOT NULL UNIQUE,
    invited_by  TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS job_logs (
    id         TEXT PRIMARY KEY,
    job_id     TEXT NOT NULL,
    timestamp  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    level      TEXT NOT NULL DEFAULT 'info',
    message    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS job_logs_job_id_idx ON job_logs(job_id);

CREATE TABLE IF NOT EXISTS audit_events (
    id          TEXT PRIMARY KEY,
    org_id      TEXT NOT NULL REFERENCES orgs(id),
    action      TEXT NOT NULL,
    actor       TEXT NOT NULL,
    actor_type  TEXT NOT NULL DEFAULT 'user',
    target      TEXT NOT NULL,
    target_type TEXT NOT NULL DEFAULT 'unknown',
    metadata    TEXT NOT NULL DEFAULT '{}',
    ip_address  TEXT,
    user_agent  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS audit_events_org_id_idx ON audit_events(org_id);
CREATE INDEX IF NOT EXISTS audit_events_created_at_idx ON audit_events(created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_action_idx ON audit_events(action);
CREATE INDEX IF NOT EXISTS audit_events_actor_idx ON audit_events(actor);

CREATE TABLE IF NOT EXISTS deployments (
    id           TEXT PRIMARY KEY,
    org_id       TEXT NOT NULL REFERENCES orgs(id),
    name         TEXT NOT NULL,
    repo         TEXT NOT NULL,
    branch       TEXT NOT NULL DEFAULT 'main',
    slug         TEXT NOT NULL,
    status       TEXT NOT NULL DEFAULT 'queued',
    url          TEXT NOT NULL DEFAULT '',
    build_logs   TEXT NOT NULL DEFAULT '',
    commit_sha   TEXT NOT NULL DEFAULT '',
    job_id       TEXT NOT NULL DEFAULT '',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS integrations (
    id         TEXT PRIMARY KEY,
    org_id     TEXT NOT NULL REFERENCES orgs(id),
    type       TEXT NOT NULL,
    name       TEXT NOT NULL,
    config     TEXT NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (org_id, type)
);

CREATE TABLE IF NOT EXISTS custom_domains (
    id            TEXT PRIMARY KEY,
    org_id        TEXT NOT NULL REFERENCES orgs(id),
    hostname      TEXT NOT NULL UNIQUE,
    zone          TEXT NOT NULL,
    type          TEXT NOT NULL DEFAULT 'custom',
    dns_delegated BOOLEAN NOT NULL DEFAULT false,
    verified      BOOLEAN NOT NULL DEFAULT false,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dns_api_keys (
    id            TEXT PRIMARY KEY,
    org_id        TEXT NOT NULL REFERENCES orgs(id),
    zone          TEXT NOT NULL,
    name          TEXT NOT NULL,
    prefix        TEXT NOT NULL,
    hashed_token  TEXT NOT NULL,
    scopes        TEXT NOT NULL DEFAULT 'records:read',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (org_id, name)
);

CREATE TABLE IF NOT EXISTS support_tickets (
    id          TEXT PRIMARY KEY,
    org_id      TEXT NOT NULL REFERENCES orgs(id),
    user_id     TEXT NOT NULL REFERENCES users(id),
    title       TEXT NOT NULL,
    description TEXT NOT NULL,
    category    TEXT NOT NULL DEFAULT 'general',
    priority    TEXT NOT NULL DEFAULT 'medium',
    status      TEXT NOT NULL DEFAULT 'open',
    assigned_to TEXT REFERENCES users(id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS support_messages (
    id          TEXT PRIMARY KEY,
    ticket_id   TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL REFERENCES users(id),
    message     TEXT NOT NULL,
    is_internal BOOLEAN DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_attachments (
    id          TEXT PRIMARY KEY,
    message_id  TEXT NOT NULL REFERENCES support_messages(id) ON DELETE CASCADE,
    file_name   TEXT NOT NULL,
    file_url    TEXT NOT NULL,
    file_size   INT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE orgs ADD COLUMN IF NOT EXISTS email_domain TEXT DEFAULT '';
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS email_domain_verified BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS actor_type TEXT NOT NULL DEFAULT 'user';
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS target_type TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS metadata TEXT NOT NULL DEFAULT '{}';
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS ip_address TEXT;
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS user_agent TEXT;

CREATE TABLE IF NOT EXISTS plans (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    price_cents INTEGER NOT NULL,
    currency    TEXT NOT NULL DEFAULT 'KES',
    quotas      JSONB NOT NULL DEFAULT '{}',
    features    JSONB NOT NULL DEFAULT '[]',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE IF EXISTS billing_subscriptions RENAME TO org_subscriptions;

CREATE TABLE IF NOT EXISTS org_subscriptions (
    id                   TEXT PRIMARY KEY,
    org_id               TEXT NOT NULL REFERENCES orgs(id),
    plan_id              TEXT NOT NULL DEFAULT 'starter',
    status               TEXT NOT NULL DEFAULT 'active',
    wallet_cents         INTEGER NOT NULL DEFAULT 0,
    auto_refill_cents    INTEGER,
    period_start         TIMESTAMPTZ,
    period_end           TIMESTAMPTZ,
    ps_customer_code     TEXT,
    ps_subscription_code TEXT,
    current_period_end   TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (org_id)
);

ALTER TABLE org_subscriptions ADD COLUMN IF NOT EXISTS wallet_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE org_subscriptions ADD COLUMN IF NOT EXISTS auto_refill_cents INTEGER;
ALTER TABLE org_subscriptions ADD COLUMN IF NOT EXISTS period_start TIMESTAMPTZ;
ALTER TABLE org_subscriptions ADD COLUMN IF NOT EXISTS period_end TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS billing_settings (
    id               TEXT PRIMARY KEY,
    org_id           TEXT NOT NULL UNIQUE REFERENCES orgs(id),
    billing_model    TEXT NOT NULL DEFAULT 'subscription',
    payment_method   TEXT NOT NULL DEFAULT 'paystack',
    payment_details  JSONB NOT NULL DEFAULT '{}',
    credit_balance_cents INTEGER NOT NULL DEFAULT 0,
    billing_email    TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO plans (id, name, price_cents, currency, quotas, features) VALUES
  ('starter','Starter',0,'KES','{"build_minutes":100,"bandwidth_gb":5,"deployments":3,"seats":1,"custom_domains":0,"sms_count":0,"email_count":100}','["Savannah badge","3 deployments","100 build minutes","5 GB bandwidth","1 seat","Community support"]')
  ON CONFLICT (id) DO NOTHING;
INSERT INTO plans (id, name, price_cents, currency, quotas, features) VALUES
  ('pro','Pro',300000,'KES','{"build_minutes":1000,"bandwidth_gb":100,"deployments":20,"seats":3,"custom_domains":3,"sms_count":0,"email_count":10000}','["No Savannah badge","20 deployments","1,000 build minutes","100 GB bandwidth","3 seats","3 custom domains","Email support"]')
  ON CONFLICT (id) DO NOTHING;
INSERT INTO plans (id, name, price_cents, currency, quotas, features) VALUES
  ('scale','Scale',950000,'KES','{"build_minutes":5000,"bandwidth_gb":1024,"deployments":100,"seats":10,"custom_domains":20,"sms_count":0,"email_count":100000}','["No Savannah badge","100 deployments","5,000 build minutes","1 TB bandwidth","10 seats","20 custom domains","Priority support"]')
  ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS github_app_installations (
    id                TEXT PRIMARY KEY,
    org_id            TEXT NOT NULL REFERENCES orgs(id),
    account_login     TEXT NOT NULL,
    account_id        BIGINT,
    installation_id   BIGINT NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (org_id)
);

CREATE TABLE IF NOT EXISTS github_app_state (
    state      TEXT PRIMARY KEY,
    org_id     TEXT NOT NULL REFERENCES orgs(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS billing_transactions (
    id                TEXT PRIMARY KEY,
    org_id            TEXT NOT NULL REFERENCES orgs(id),
    plan_id           TEXT NOT NULL,
    amount            INTEGER NOT NULL,
    currency          TEXT NOT NULL DEFAULT 'KES',
    status            TEXT NOT NULL DEFAULT 'pending',
    ps_reference      TEXT UNIQUE,
    ps_transaction_id TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stacks (
    id                     TEXT PRIMARY KEY,
    org_id                 TEXT NOT NULL REFERENCES orgs(id),
    name                   TEXT NOT NULL,
    slug                   TEXT NOT NULL,
    network_name           TEXT NOT NULL DEFAULT '',
    status                 TEXT NOT NULL DEFAULT 'queued',
    job_id                 TEXT NOT NULL DEFAULT '',
    custom_domain          TEXT,
    custom_domain_verified BOOLEAN NOT NULL DEFAULT false,
    custom_domain_ssl      TEXT,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE stacks ADD COLUMN IF NOT EXISTS custom_domain TEXT;
ALTER TABLE stacks ADD COLUMN IF NOT EXISTS custom_domain_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stacks ADD COLUMN IF NOT EXISTS custom_domain_ssl TEXT;

CREATE TABLE IF NOT EXISTS stack_services (
    id              TEXT PRIMARY KEY,
    stack_id        TEXT NOT NULL REFERENCES stacks(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    repo            TEXT NOT NULL,
    branch          TEXT NOT NULL DEFAULT 'main',
    subdirectory    TEXT NOT NULL DEFAULT '',
    framework       TEXT NOT NULL DEFAULT '',
    container_port  INTEGER NOT NULL DEFAULT 8080,
    expose          BOOLEAN NOT NULL DEFAULT false,
    env_vars        TEXT NOT NULL DEFAULT '{}',
    status          TEXT NOT NULL DEFAULT 'queued',
    url             TEXT NOT NULL DEFAULT '',
    port            INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE stack_services ADD COLUMN IF NOT EXISTS subdirectory TEXT NOT NULL DEFAULT '';
ALTER TABLE stack_services ADD COLUMN IF NOT EXISTS build_command TEXT NOT NULL DEFAULT '';
`

// rlsSchema enables Row-Level Security on all tenant-scoped tables.
// Policies use the session variable app.current_org_id which must be set
// via WithTenantIsolation before any query executes.
// Note: superuser connections bypass RLS; create a dedicated app role in
// production to enforce it fully.
const rlsSchema = `
DO $$ BEGIN
  ALTER TABLE jobs           ENABLE ROW LEVEL SECURITY;
  ALTER TABLE jobs           FORCE ROW LEVEL SECURITY;
  ALTER TABLE deployments    ENABLE ROW LEVEL SECURITY;
  ALTER TABLE deployments    FORCE ROW LEVEL SECURITY;
  ALTER TABLE integrations   ENABLE ROW LEVEL SECURITY;
  ALTER TABLE integrations   FORCE ROW LEVEL SECURITY;
  ALTER TABLE api_keys       ENABLE ROW LEVEL SECURITY;
  ALTER TABLE api_keys       FORCE ROW LEVEL SECURITY;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='jobs' AND policyname='tenant_isolation') THEN
    CREATE POLICY tenant_isolation ON jobs
      USING (org_id IS NULL OR org_id = current_setting('app.current_org_id', true));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='deployments' AND policyname='tenant_isolation') THEN
    CREATE POLICY tenant_isolation ON deployments
      USING (org_id = current_setting('app.current_org_id', true));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='integrations' AND policyname='tenant_isolation') THEN
    CREATE POLICY tenant_isolation ON integrations
      USING (org_id = current_setting('app.current_org_id', true));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='api_keys' AND policyname='tenant_isolation') THEN
    CREATE POLICY tenant_isolation ON api_keys
      USING (org_id = current_setting('app.current_org_id', true));
  END IF;
END $$;
`

// PostgresStore implements JobStore using PostgreSQL as the durable backing store.
type PostgresStore struct {
	db *sql.DB
}

// NewPostgresStore opens a connection, pings it, and applies the schema.
func NewPostgresStore(dsn string) (*PostgresStore, error) {
	db, err := sql.Open("pgx", dsn)
	if err != nil {
		return nil, fmt.Errorf("open postgres: %w", err)
	}
	if err := db.Ping(); err != nil {
		return nil, fmt.Errorf("ping postgres: %w", err)
	}
	// Connection pool tuning
	db.SetMaxOpenConns(25)
	db.SetMaxIdleConns(10)
	db.SetConnMaxLifetime(5 * time.Minute)
	db.SetConnMaxIdleTime(2 * time.Minute)
	if _, err := db.Exec(schema); err != nil {
		return nil, fmt.Errorf("apply schema: %w", err)
	}
	if _, err := db.Exec(rlsSchema); err != nil {
		return nil, fmt.Errorf("apply rls schema: %w", err)
	}
	return &PostgresStore{db: db}, nil
}

func (s *PostgresStore) Close() error { return s.db.Close() }
func (s *PostgresStore) Ping(ctx context.Context) error   { return s.db.PingContext(ctx) }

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

// CountEmailJobsThisMonth returns how many send_email jobs the org has enqueued this calendar month.
func (s *PostgresStore) CountEmailJobsThisMonth(orgID string) (int, error) {
	var n int
	err := s.db.QueryRow(
		`SELECT COUNT(*) FROM jobs WHERE org_id=$1 AND type='send_email'
		 AND created_at >= date_trunc('month', NOW())`, orgID,
	).Scan(&n)
	return n, err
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
	deriveOrgNameservers(&org)
	_, err := s.db.Exec(
		`INSERT INTO orgs (id, name, slug, remove_branding, ns1_host, ns2_host, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
		org.ID, org.Name, org.Slug, org.RemoveBranding, org.NS1Host, org.NS2Host, org.CreatedAt,
	)
	return err
}

func (s *PostgresStore) GetOrgBySlug(slug string) (Org, error) {
	var o Org
	err := s.db.QueryRow(`SELECT id, name, slug, remove_branding, email_domain, email_domain_verified, ns1_host, ns2_host, created_at FROM orgs WHERE slug=$1`, slug).
		Scan(&o.ID, &o.Name, &o.Slug, &o.RemoveBranding, &o.EmailDomain, &o.EmailDomainVerified, &o.NS1Host, &o.NS2Host, &o.CreatedAt)
	if err == sql.ErrNoRows {
		return o, ErrJobNotFound
	}
	deriveOrgNameservers(&o)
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
	scopes := strings.Join(key.Scopes, ",")
	if scopes == "" {
		scopes = "*"
	}
	_, err := s.db.Exec(
		`INSERT INTO api_keys (id, org_id, name, prefix, key_hash, scopes, created_at, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
		key.ID, key.OrgID, key.Name, key.Prefix, key.KeyHash, scopes, key.CreatedAt, key.ExpiresAt,
	)
	return err
}

func (s *PostgresStore) GetAPIKeyByHash(hash string) (APIKey, error) {
	var k APIKey
	var lastUsed sql.NullTime
	var expires sql.NullTime
	var scopes string
	err := s.db.QueryRow(
		`SELECT id, org_id, name, prefix, key_hash, scopes, created_at, last_used_at, expires_at FROM api_keys WHERE key_hash=$1`, hash,
	).Scan(&k.ID, &k.OrgID, &k.Name, &k.Prefix, &k.KeyHash, &scopes, &k.CreatedAt, &lastUsed, &expires)
	if err == sql.ErrNoRows {
		return k, ErrJobNotFound
	}
	if scopes != "" && scopes != "*" {
		k.Scopes = strings.Split(scopes, ",")
	} else {
		k.Scopes = []string{"*"}
	}
	if lastUsed.Valid {
		k.LastUsedAt = &lastUsed.Time
	}
	if expires.Valid {
		k.ExpiresAt = &expires.Time
	}
	return k, err
}

func (s *PostgresStore) ListAPIKeys(orgID string) ([]APIKey, error) {
	rows, err := s.db.Query(
		`SELECT id, org_id, name, prefix, key_hash, scopes, created_at, last_used_at, expires_at FROM api_keys WHERE org_id=$1 ORDER BY created_at DESC`, orgID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var keys []APIKey
	for rows.Next() {
		var k APIKey
		var lastUsed sql.NullTime
		var expires sql.NullTime
		var scopes string
		if err := rows.Scan(&k.ID, &k.OrgID, &k.Name, &k.Prefix, &k.KeyHash, &scopes, &k.CreatedAt, &lastUsed, &expires); err != nil {
			return nil, err
		}
		if scopes != "" && scopes != "*" {
			k.Scopes = strings.Split(scopes, ",")
		} else {
			k.Scopes = []string{"*"}
		}
		if lastUsed.Valid {
			k.LastUsedAt = &lastUsed.Time
		}
		if expires.Valid {
			k.ExpiresAt = &expires.Time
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

// --- Org helpers ----------------------------------------------------------

func (s *PostgresStore) GetOrgByID(id string) (Org, error) {
	var o Org
	err := s.db.QueryRow(`SELECT id, name, slug, remove_branding, email_domain, email_domain_verified, ns1_host, ns2_host, created_at FROM orgs WHERE id=$1`, id).
		Scan(&o.ID, &o.Name, &o.Slug, &o.RemoveBranding, &o.EmailDomain, &o.EmailDomainVerified, &o.NS1Host, &o.NS2Host, &o.CreatedAt)
	if err == sql.ErrNoRows {
		return o, ErrJobNotFound
	}
	deriveOrgNameservers(&o)
	return o, err
}

func deriveOrgNameservers(o *Org) {
	if o.Slug == "" {
		return
	}
	if o.NS1Host == "" || o.NS1Host == NS1Host || o.NS1Host == NS1IP {
		o.NS1Host = "ns1-" + o.Slug + ".savannahcloud.com"
	}
	if o.NS2Host == "" || o.NS2Host == NS2Host || o.NS2Host == NS2IP {
		o.NS2Host = "ns2-" + o.Slug + ".savannahcloud.com"
	}
}

func (s *PostgresStore) UpdateOrgEmailDomain(orgID, domain string, verified bool) error {
	_, err := s.db.Exec(`UPDATE orgs SET email_domain=$2, email_domain_verified=$3 WHERE id=$1`, orgID, domain, verified)
	return err
}

func (s *PostgresStore) UpdateOrgRemoveBranding(orgID string, remove bool) error {
	_, err := s.db.Exec(`UPDATE orgs SET remove_branding=$2 WHERE id=$1`, orgID, remove)
	return err
}

func (s *PostgresStore) UpdateOrg(orgID, name, emailDomain string, removeBranding bool) error {
	_, err := s.db.Exec(
		`UPDATE orgs SET name=$2, email_domain=$3, remove_branding=$4 WHERE id=$1`,
		orgID, name, emailDomain, removeBranding,
	)
	return err
}

func (s *PostgresStore) ListOrgs(ctx context.Context) ([]Org, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, name, slug, remove_branding, email_domain, email_domain_verified, ns1_host, ns2_host, created_at FROM orgs ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var orgs []Org
	for rows.Next() {
		var o Org
		if err := rows.Scan(&o.ID, &o.Name, &o.Slug, &o.RemoveBranding, &o.EmailDomain, &o.EmailDomainVerified, &o.NS1Host, &o.NS2Host, &o.CreatedAt); err != nil {
			return nil, err
		}
		deriveOrgNameservers(&o)
		orgs = append(orgs, o)
	}
	if orgs == nil {
		orgs = []Org{}
	}
	return orgs, rows.Err()
}

func (s *PostgresStore) GetUsersByOrg(ctx context.Context, orgID string) ([]User, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, org_id, email, password_hash, role, created_at FROM users WHERE org_id=$1 ORDER BY created_at ASC`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var users []User
	for rows.Next() {
		var u User
		if err := rows.Scan(&u.ID, &u.OrgID, &u.Email, &u.PasswordHash, &u.Role, &u.CreatedAt); err != nil {
			return nil, err
		}
		users = append(users, u)
	}
	if users == nil {
		users = []User{}
	}
	return users, rows.Err()
}

// --- Team management ------------------------------------------------------

func (s *PostgresStore) ListOrgMembers(orgID string) ([]User, error) {
	rows, err := s.db.Query(
		`SELECT id, org_id, email, password_hash, role, created_at FROM users WHERE org_id=$1 ORDER BY created_at ASC`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var users []User
	for rows.Next() {
		var u User
		if err := rows.Scan(&u.ID, &u.OrgID, &u.Email, &u.PasswordHash, &u.Role, &u.CreatedAt); err != nil {
			return nil, err
		}
		users = append(users, u)
	}
	return users, rows.Err()
}

func (s *PostgresStore) RemoveOrgMember(userID, orgID string) error {
	_, err := s.db.Exec(`DELETE FROM users WHERE id=$1 AND org_id=$2`, userID, orgID)
	return err
}

// --- Invites --------------------------------------------------------------

func (s *PostgresStore) CreateInvite(inv Invite) error {
	_, err := s.db.Exec(
		`INSERT INTO invites (id, org_id, email, role, token, invited_by, created_at, expires_at)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
		inv.ID, inv.OrgID, inv.Email, inv.Role, inv.Token, inv.InvitedBy, inv.CreatedAt, inv.ExpiresAt,
	)
	return err
}

func (s *PostgresStore) GetInviteByToken(token string) (Invite, error) {
	var inv Invite
	var accepted sql.NullTime
	err := s.db.QueryRow(
		`SELECT id, org_id, email, role, token, invited_by, created_at, expires_at, accepted_at
		 FROM invites WHERE token=$1`, token,
	).Scan(&inv.ID, &inv.OrgID, &inv.Email, &inv.Role, &inv.Token, &inv.InvitedBy,
		&inv.CreatedAt, &inv.ExpiresAt, &accepted)
	if err == sql.ErrNoRows {
		return inv, ErrJobNotFound
	}
	if accepted.Valid {
		inv.AcceptedAt = &accepted.Time
	}
	return inv, err
}

func (s *PostgresStore) AcceptInvite(token, userID string) error {
	now := time.Now()
	_, err := s.db.Exec(`UPDATE invites SET accepted_at=$1 WHERE token=$2`, now, token)
	return err
}

// --- Audit events -----------------------------------------------------------

func (s *PostgresStore) GetAuditLog(orgID string) ([]AuditEvent, error) {
	rows, err := s.db.Query(
		`SELECT id, org_id, action, actor, actor_type, target, target_type, metadata, ip_address, user_agent, created_at FROM audit_events WHERE org_id=$1 ORDER BY created_at DESC LIMIT 100`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var events []AuditEvent
	for rows.Next() {
		var e AuditEvent
		if err := rows.Scan(&e.ID, &e.OrgID, &e.Action, &e.Actor, &e.ActorType, &e.Target, &e.TargetType, &e.Metadata, &e.IPAddress, &e.UserAgent, &e.CreatedAt); err != nil {
			return nil, err
		}
		events = append(events, e)
	}
	return events, rows.Err()
}

func (s *PostgresStore) CreateAuditEvent(e AuditEvent) error {
	_, err := s.db.Exec(
		`INSERT INTO audit_events (id, org_id, action, actor, actor_type, target, target_type, metadata, ip_address, user_agent, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
		e.ID, e.OrgID, e.Action, e.Actor, e.ActorType, e.Target, e.TargetType, e.Metadata, e.IPAddress, e.UserAgent, e.CreatedAt)
	return err
}

// --- Job logs -------------------------------------------------------------

func (s *PostgresStore) AppendJobLog(l JobLog) error {
	_, err := s.db.Exec(
		`INSERT INTO job_logs (id, job_id, timestamp, level, message) VALUES ($1,$2,$3,$4,$5)`,
		l.ID, l.JobID, l.Timestamp, l.Level, l.Message,
	)
	return err
}

// WithTenantIsolation runs queryFunc inside a transaction with the org-scoped
// session variable set so that RLS policies can enforce tenant isolation.
// Usage:
//
//	err := store.WithTenantIsolation(orgID, func(tx *sql.Tx) error {
//	    _, err := tx.Exec("SELECT * FROM deployments")
//	    return err
//	})
func (s *PostgresStore) WithTenantIsolation(orgID string, queryFunc func(tx *sql.Tx) error) error {
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()
	if _, err := tx.Exec("SET LOCAL app.current_org_id = $1", orgID); err != nil {
		return fmt.Errorf("set tenant context: %w", err)
	}
	if err := queryFunc(tx); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *PostgresStore) GetJobLogs(jobID string) ([]JobLog, error) {
	rows, err := s.db.Query(
		`SELECT id, job_id, timestamp, level, message FROM job_logs WHERE job_id=$1 ORDER BY timestamp ASC`, jobID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var logs []JobLog
	for rows.Next() {
		var l JobLog
		if err := rows.Scan(&l.ID, &l.JobID, &l.Timestamp, &l.Level, &l.Message); err != nil {
			return nil, err
		}
		logs = append(logs, l)
	}
	return logs, rows.Err()
}

// --- Usage stats ----------------------------------------------------------

// ---------------------------------------------------------------------------
// Custom Domains
// ---------------------------------------------------------------------------

func (s *PostgresStore) CreateCustomDomain(d CustomDomain) error {
	_, err := s.db.Exec(`
		INSERT INTO custom_domains (id, org_id, hostname, zone, type, dns_delegated, verified, created_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
		d.ID, d.OrgID, d.Hostname, d.Zone, d.Type, d.DNSDelegated, d.Verified, d.CreatedAt,
	)
	return err
}

func (s *PostgresStore) ListCustomDomains(orgID string) ([]CustomDomain, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, hostname, zone, type, dns_delegated, verified, created_at
		FROM custom_domains WHERE org_id=$1 ORDER BY created_at DESC`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []CustomDomain
	for rows.Next() {
		var d CustomDomain
		if err := rows.Scan(&d.ID, &d.OrgID, &d.Hostname, &d.Zone, &d.Type, &d.DNSDelegated, &d.Verified, &d.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	if out == nil {
		out = []CustomDomain{}
	}
	return out, rows.Err()
}

func (s *PostgresStore) GetCustomDomain(orgID, hostname string) (*CustomDomain, error) {
	var d CustomDomain
	err := s.db.QueryRow(`
		SELECT id, org_id, hostname, zone, type, dns_delegated, verified, created_at
		FROM custom_domains WHERE org_id=$1 AND hostname=$2`, orgID, hostname,
	).Scan(&d.ID, &d.OrgID, &d.Hostname, &d.Zone, &d.Type, &d.DNSDelegated, &d.Verified, &d.CreatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	return &d, err
}

func (s *PostgresStore) UpdateCustomDomain(orgID, hostname string, delegated, verified bool) error {
	_, err := s.db.Exec(`
		UPDATE custom_domains SET dns_delegated=$3, verified=$4
		WHERE org_id=$1 AND hostname=$2`, orgID, hostname, delegated, verified)
	return err
}

func (s *PostgresStore) ListAllCustomDomains() ([]CustomDomain, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, hostname, zone, type, dns_delegated, verified, created_at
		FROM custom_domains ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []CustomDomain
	for rows.Next() {
		var d CustomDomain
		if err := rows.Scan(&d.ID, &d.OrgID, &d.Hostname, &d.Zone, &d.Type, &d.DNSDelegated, &d.Verified, &d.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

func (s *PostgresStore) DeleteCustomDomain(orgID, hostname string) error {
	_, err := s.db.Exec(`DELETE FROM custom_domains WHERE org_id=$1 AND hostname=$2`, orgID, hostname)
	return err
}

// ---------------------------------------------------------------------------
// Billing
// ---------------------------------------------------------------------------

type Subscription struct {
	ID                  string    `json:"id"`
	OrgID               string    `json:"org_id"`
	PlanID              string    `json:"plan_id"`
	Status              string    `json:"status"`
	WalletCents         int       `json:"wallet_cents"`
	AutoRefillCents     int       `json:"auto_refill_cents"`
	PeriodStart         time.Time `json:"period_start,omitempty"`
	PeriodEnd           time.Time `json:"period_end,omitempty"`
	PSCustomerCode      string    `json:"ps_customer_code,omitempty"`
	PSSubscriptionCode  string    `json:"ps_subscription_code,omitempty"`
	CurrentPeriodEnd    time.Time `json:"current_period_end,omitempty"`
	CreatedAt           time.Time `json:"created_at"`
	UpdatedAt           time.Time `json:"updated_at"`
}

type BillingTransaction struct {
	ID            string    `json:"id"`
	OrgID         string    `json:"org_id"`
	PlanID        string    `json:"plan_id"`
	Amount        int       `json:"amount"`
	Currency      string    `json:"currency"`
	Status        string    `json:"status"`
	PSReference   string    `json:"ps_reference"`
	CreatedAt     time.Time `json:"created_at"`
}

func (s *PostgresStore) GetSubscription(orgID string) (*Subscription, error) {
	var sub Subscription
	var cpe, ps, pe sql.NullTime
	err := s.db.QueryRow(`
		SELECT id, org_id, plan_id, status, COALESCE(wallet_cents,0), COALESCE(auto_refill_cents,0),
		       period_start, period_end,
		       COALESCE(ps_customer_code,''), COALESCE(ps_subscription_code,''),
		       current_period_end, created_at, updated_at
		FROM org_subscriptions WHERE org_id=$1`, orgID,
	).Scan(&sub.ID, &sub.OrgID, &sub.PlanID, &sub.Status, &sub.WalletCents, &sub.AutoRefillCents,
		&ps, &pe, &sub.PSCustomerCode, &sub.PSSubscriptionCode, &cpe, &sub.CreatedAt, &sub.UpdatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if ps.Valid {
		sub.PeriodStart = ps.Time
	}
	if pe.Valid {
		sub.PeriodEnd = pe.Time
	}
	if cpe.Valid {
		sub.CurrentPeriodEnd = cpe.Time
	}
	return &sub, nil
}

func (s *PostgresStore) UpsertSubscription(sub Subscription) error {
	_, err := s.db.Exec(`
		INSERT INTO org_subscriptions (id, org_id, plan_id, status, wallet_cents, auto_refill_cents, period_start, period_end, ps_customer_code, ps_subscription_code, current_period_end, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
		ON CONFLICT (org_id) DO UPDATE
		  SET plan_id=$3, status=$4, auto_refill_cents=$6, period_start=$7, period_end=$8,
		      ps_customer_code=$9, ps_subscription_code=$10, current_period_end=$11, updated_at=$13`,
		sub.ID, sub.OrgID, sub.PlanID, sub.Status, sub.WalletCents, sub.AutoRefillCents,
		sub.PeriodStart, sub.PeriodEnd, sub.PSCustomerCode, sub.PSSubscriptionCode,
		sub.CurrentPeriodEnd, sub.CreatedAt, sub.UpdatedAt)
	return err
}

func (s *PostgresStore) DisableSubscriptionByCustomer(psCustomerCode string) error {
	_, err := s.db.Exec(`UPDATE org_subscriptions SET status='cancelled', updated_at=NOW() WHERE ps_customer_code=$1`, psCustomerCode)
	return err
}

func (s *PostgresStore) GetPlan(planID string) (*BillingPlan, error) {
	var p BillingPlan
	var quotas, features string
	err := s.db.QueryRow(`
		SELECT id, name, price_cents, currency, quotas, features
		FROM plans WHERE id=$1`, planID,
	).Scan(&p.ID, &p.Name, &p.Amount, &p.Currency, &quotas, &features)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	p.Interval = "monthly"
	_ = json.Unmarshal([]byte(quotas), &p.Quotas)
	_ = json.Unmarshal([]byte(features), &p.Features)
	return &p, nil
}

// ---------------------------------------------------------------------------
// GitHub App
// ---------------------------------------------------------------------------

type GitHubAppInstallation struct {
	ID             string    `json:"id"`
	OrgID          string    `json:"org_id"`
	AccountLogin   string    `json:"account_login"`
	AccountID      int64     `json:"account_id"`
	InstallationID int64     `json:"installation_id"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type GitHubAppState struct {
	State     string    `json:"state"`
	OrgID     string    `json:"org_id"`
	CreatedAt time.Time `json:"created_at"`
}

func (s *PostgresStore) CreateGitHubAppInstallation(inst *GitHubAppInstallation) error {
	_, err := s.db.Exec(`
		INSERT INTO github_app_installations (id, org_id, account_login, account_id, installation_id, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (org_id) DO UPDATE
		  SET account_login=$3, account_id=$4, installation_id=$5, updated_at=$7`,
		inst.ID, inst.OrgID, inst.AccountLogin, inst.AccountID, inst.InstallationID, inst.CreatedAt, inst.UpdatedAt)
	return err
}

func (s *PostgresStore) GetGitHubAppInstallation(orgID string) (*GitHubAppInstallation, error) {
	var inst GitHubAppInstallation
	err := s.db.QueryRow(`
		SELECT id, org_id, account_login, account_id, installation_id, created_at, updated_at
		FROM github_app_installations WHERE org_id=$1`, orgID,
	).Scan(&inst.ID, &inst.OrgID, &inst.AccountLogin, &inst.AccountID, &inst.InstallationID, &inst.CreatedAt, &inst.UpdatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	return &inst, err
}

func (s *PostgresStore) GetGitHubAppInstallationByAccount(login string) (*GitHubAppInstallation, error) {
	var inst GitHubAppInstallation
	err := s.db.QueryRow(`
		SELECT id, org_id, account_login, account_id, installation_id, created_at, updated_at
		FROM github_app_installations WHERE account_login=$1`, login,
	).Scan(&inst.ID, &inst.OrgID, &inst.AccountLogin, &inst.AccountID, &inst.InstallationID, &inst.CreatedAt, &inst.UpdatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	return &inst, err
}

func (s *PostgresStore) CreateGitHubAppState(st *GitHubAppState) error {
	_, err := s.db.Exec(`
		INSERT INTO github_app_state (state, org_id, created_at)
		VALUES ($1, $2, $3)
		ON CONFLICT (state) DO UPDATE
		  SET org_id=$2, created_at=$3`,
		st.State, st.OrgID, st.CreatedAt)
	return err
}

func (s *PostgresStore) GetGitHubAppState(state string) (*GitHubAppState, error) {
	var st GitHubAppState
	err := s.db.QueryRow(`
		SELECT state, org_id, created_at
		FROM github_app_state WHERE state=$1`, state,
	).Scan(&st.State, &st.OrgID, &st.CreatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	return &st, err
}

func (s *PostgresStore) DeleteGitHubAppState(state string) error {
	_, err := s.db.Exec(`DELETE FROM github_app_state WHERE state=$1`, state)
	return err
}

// ---------------------------------------------------------------------------
// DNS API keys
// ---------------------------------------------------------------------------

type DNSAPIKey struct {
	ID          string    `json:"id"`
	OrgID       string    `json:"org_id"`
	Zone        string    `json:"zone"`
	Name        string    `json:"name"`
	Prefix      string    `json:"prefix"`
	HashedToken string    `json:"-"`
	Scopes      []string  `json:"scopes"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

func (s *PostgresStore) CreateDNSAPIKey(k *DNSAPIKey) error {
	scopes := strings.Join(k.Scopes, ",")
	if scopes == "" {
		scopes = "records:read"
	}
	_, err := s.db.Exec(`
		INSERT INTO dns_api_keys (id, org_id, zone, name, prefix, hashed_token, scopes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		k.ID, k.OrgID, k.Zone, k.Name, k.Prefix, k.HashedToken, scopes, k.CreatedAt, k.UpdatedAt)
	return err
}

func (s *PostgresStore) ListDNSAPIKeys(orgID string) ([]DNSAPIKey, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, zone, name, prefix, hashed_token, scopes, created_at, updated_at
		FROM dns_api_keys WHERE org_id=$1 ORDER BY created_at DESC`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var keys []DNSAPIKey
	for rows.Next() {
		var k DNSAPIKey
		var scopes string
		if err := rows.Scan(&k.ID, &k.OrgID, &k.Zone, &k.Name, &k.Prefix, &k.HashedToken, &scopes, &k.CreatedAt, &k.UpdatedAt); err != nil {
			return nil, err
		}
		k.Scopes = strings.Split(scopes, ",")
		keys = append(keys, k)
	}
	return keys, rows.Err()
}

func (s *PostgresStore) DeleteDNSAPIKey(orgID, keyID string) error {
	_, err := s.db.Exec(`DELETE FROM dns_api_keys WHERE id=$1 AND org_id=$2`, keyID, orgID)
	return err
}

func (s *PostgresStore) GetDNSAPIKeyByTokenHash(hash string) (*DNSAPIKey, error) {
	var k DNSAPIKey
	var scopes string
	err := s.db.QueryRow(`
		SELECT id, org_id, zone, name, prefix, hashed_token, scopes, created_at, updated_at
		FROM dns_api_keys WHERE hashed_token=$1`, hash,
	).Scan(&k.ID, &k.OrgID, &k.Zone, &k.Name, &k.Prefix, &k.HashedToken, &scopes, &k.CreatedAt, &k.UpdatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	k.Scopes = strings.Split(scopes, ",")
	return &k, nil
}

func (s *PostgresStore) AddToWallet(ctx context.Context, orgID string, cents int, ref string) error {
	_, err := s.db.ExecContext(ctx, `
		UPDATE org_subscriptions
		SET wallet_cents = wallet_cents + $1, updated_at = NOW()
		WHERE org_id = $2`, cents, orgID)
	if err != nil {
		return err
	}
	return s.CreateTransaction(BillingTransaction{
		ID:          GenerateID(),
		OrgID:       orgID,
		PlanID:      "topup",
		Amount:      cents,
		Currency:    "KES",
		Status:      "success",
		PSReference: ref,
		CreatedAt:   time.Now(),
	})
}

func (s *PostgresStore) DeductFromWallet(ctx context.Context, orgID string, cents int, ref, planID string) error {
	_, err := s.db.ExecContext(ctx, `
		UPDATE org_subscriptions
		SET wallet_cents = wallet_cents - $1, updated_at = NOW()
		WHERE org_id = $2`, cents, orgID)
	if err != nil {
		return err
	}
	return s.CreateTransaction(BillingTransaction{
		ID:          GenerateID(),
		OrgID:       orgID,
		PlanID:      planID,
		Amount:      cents,
		Currency:    "KES",
		Status:      "success",
		PSReference: ref,
		CreatedAt:   time.Now(),
	})
}

func (s *PostgresStore) CreateTransaction(tx BillingTransaction) error {
	_, err := s.db.Exec(`
		INSERT INTO billing_transactions (id, org_id, plan_id, amount, currency, status, ps_reference, created_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
		tx.ID, tx.OrgID, tx.PlanID, tx.Amount, tx.Currency, tx.Status, tx.PSReference, tx.CreatedAt)
	return err
}

func (s *PostgresStore) GetTransactionByReference(ref string) (*BillingTransaction, error) {
	var tx BillingTransaction
	err := s.db.QueryRow(`
		SELECT id, org_id, plan_id, amount, currency, status, COALESCE(ps_reference,''), created_at
		FROM billing_transactions WHERE ps_reference=$1`, ref,
	).Scan(&tx.ID, &tx.OrgID, &tx.PlanID, &tx.Amount, &tx.Currency, &tx.Status, &tx.PSReference, &tx.CreatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	return &tx, err
}

func (s *PostgresStore) UpdateTransactionStatus(ref, status string) error {
	_, err := s.db.Exec(`UPDATE billing_transactions SET status=$2 WHERE ps_reference=$1`, ref, status)
	return err
}

func (s *PostgresStore) ListTransactions(orgID string) ([]BillingTransaction, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, plan_id, amount, currency, status, COALESCE(ps_reference,''), created_at
		FROM billing_transactions WHERE org_id=$1 ORDER BY created_at DESC LIMIT 50`, orgID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []BillingTransaction
	for rows.Next() {
		var tx BillingTransaction
		if err := rows.Scan(&tx.ID, &tx.OrgID, &tx.PlanID, &tx.Amount, &tx.Currency, &tx.Status, &tx.PSReference, &tx.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, tx)
	}
	if out == nil {
		out = []BillingTransaction{}
	}
	return out, rows.Err()
}

func (s *PostgresStore) GetUsageStats(orgID string) (UsageStats, error) {
	var st UsageStats
	var pending, processing, done, failed, today, week sql.NullInt64
	err := s.db.QueryRow(`
		SELECT
			COUNT(*),
			SUM(CASE WHEN status='pending'    THEN 1 ELSE 0 END),
			SUM(CASE WHEN status='processing' THEN 1 ELSE 0 END),
			SUM(CASE WHEN status='done'       THEN 1 ELSE 0 END),
			SUM(CASE WHEN status='failed'     THEN 1 ELSE 0 END),
			SUM(CASE WHEN created_at >= NOW()-INTERVAL '24 hours' THEN 1 ELSE 0 END),
			SUM(CASE WHEN created_at >= NOW()-INTERVAL '7 days'   THEN 1 ELSE 0 END)
		FROM jobs WHERE org_id=$1`, orgID,
	).Scan(&st.Total, &pending, &processing, &done, &failed, &today, &week)
	if err != nil {
		return st, err
	}
	st.Pending = int(pending.Int64)
	st.Processing = int(processing.Int64)
	st.Done = int(done.Int64)
	st.Failed = int(failed.Int64)
	st.JobsToday = int(today.Int64)
	st.JobsWeek = int(week.Int64)
	if st.Total > 0 {
		st.SuccessRate = float64(st.Done) / float64(st.Total) * 100
	}
	return st, nil
}

// --- Deployment Metrics ----------------------------------------------------

func (s *PostgresStore) CreateDeploymentMetrics(m DeploymentMetrics) error {
	_, err := s.db.Exec(`
		INSERT INTO deployment_metrics (id, deployment_id, org_id, cpu_percent, memory_mb, memory_percent, disk_mb, network_in_mb, network_out_mb, timestamp)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
		m.ID, m.DeploymentID, m.OrgID, m.CPUPercent, m.MemoryMB, m.MemoryPercent, m.DiskMB, m.NetworkInMB, m.NetworkOutMB, m.Timestamp)
	return err
}

func (s *PostgresStore) GetDeploymentMetrics(ctx context.Context, deploymentID string, orgID string, limit int) ([]DeploymentMetrics, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, deployment_id, org_id, cpu_percent, memory_mb, memory_percent, disk_mb, network_in_mb, network_out_mb, timestamp
		FROM deployment_metrics WHERE deployment_id=$1 AND org_id=$2 ORDER BY timestamp DESC LIMIT $3`, deploymentID, orgID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var metrics []DeploymentMetrics
	for rows.Next() {
		var m DeploymentMetrics
		if err := rows.Scan(&m.ID, &m.DeploymentID, &m.OrgID, &m.CPUPercent, &m.MemoryMB, &m.MemoryPercent, &m.DiskMB, &m.NetworkInMB, &m.NetworkOutMB, &m.Timestamp); err != nil {
			return nil, err
		}
		metrics = append(metrics, m)
	}
	if metrics == nil {
		metrics = []DeploymentMetrics{}
	}
	return metrics, rows.Err()
}

func (s *PostgresStore) GetDeploymentMetricsSummary(deploymentID string) (DeploymentMetrics, error) {
	var m DeploymentMetrics
	err := s.db.QueryRow(`
		SELECT 
			deployment_id, org_id,
			AVG(cpu_percent) as cpu_percent,
			AVG(memory_mb) as memory_mb,
			AVG(memory_percent) as memory_percent,
			AVG(disk_mb) as disk_mb,
			SUM(network_in_mb) as network_in_mb,
			SUM(network_out_mb) as network_out_mb,
			NOW() as timestamp
		FROM deployment_metrics 
		WHERE deployment_id=$1 AND timestamp >= NOW() - INTERVAL '1 hour'
		GROUP BY deployment_id, org_id`, deploymentID,
	).Scan(&m.DeploymentID, &m.OrgID, &m.CPUPercent, &m.MemoryMB, &m.MemoryPercent, &m.DiskMB, &m.NetworkInMB, &m.NetworkOutMB, &m.Timestamp)
	if err == sql.ErrNoRows {
		return DeploymentMetrics{}, nil
	}
	return m, err
}

func (s *PostgresStore) GetDeploymentByID(ctx context.Context, deploymentID string, orgID string) (Deployment, error) {
	var d Deployment
	err := s.db.QueryRowContext(ctx, `
		SELECT id, org_id, name, repo, branch, framework, status, url, 
		       commit_sha, created_at, updated_at, env_vars
		FROM deployments WHERE id=$1 AND org_id=$2`, deploymentID, orgID,
	).Scan(&d.ID, &d.OrgID, &d.Name, &d.Repo, &d.Branch, &d.Framework, &d.Status, 
		&d.URL, &d.CommitSHA, &d.CreatedAt, &d.UpdatedAt, &d.EnvVars)
	if err == sql.ErrNoRows {
		return d, ErrJobNotFound
	}
	return d, err
}

func (s *PostgresStore) UpdateDeployment(ctx context.Context, d Deployment) error {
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
	_, err := s.db.ExecContext(ctx, `
		UPDATE deployments
		SET name=$2, repo=$3, branch=$4, slug=$5, framework=$6, status=$7, url=$8,
		    env_vars=$9, job_id=$10, updated_at=$11
		WHERE id=$1 AND org_id=$12`,
		d.ID, d.Name, d.Repo, d.Branch, d.Slug, d.Framework, d.Status, d.URL,
		string(envJSON), d.JobID, d.UpdatedAt, d.OrgID)
	return err
}

func (s *PostgresStore) CleanupOldDeploymentMetrics(days int) error {
	_, err := s.db.Exec(`DELETE FROM deployment_metrics WHERE timestamp < NOW() - INTERVAL '1 day' * $1`, days)
	return err
}

// GetDeploymentHistory returns the last `limit` completed deploy snapshots for a deployment.
func (s *PostgresStore) GetDeploymentHistory(deploymentID, orgID string, limit int) ([]Deployment, error) {
	rows, err := s.db.Query(`
		SELECT id, org_id, repo, branch, slug, status,
		       COALESCE(commit_sha,''), COALESCE(url,''), created_at, updated_at
		FROM deployments
		WHERE (id = $1 OR slug = $1) AND org_id = $2
		  AND status IN ('live','failed')
		ORDER BY updated_at DESC
		LIMIT $3`,
		deploymentID, orgID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Deployment
	for rows.Next() {
		var d Deployment
		if err := rows.Scan(&d.ID, &d.OrgID, &d.Repo, &d.Branch, &d.Slug, &d.Status,
			&d.CommitSHA, &d.URL, &d.CreatedAt, &d.UpdatedAt); err != nil {
			continue
		}
		out = append(out, d)
	}
	return out, rows.Err()
}
