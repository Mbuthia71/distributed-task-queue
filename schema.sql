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

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS org_id TEXT;
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS scopes TEXT NOT NULL DEFAULT '*';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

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

ALTER TABLE deployments ADD COLUMN IF NOT EXISTS env_vars TEXT NOT NULL DEFAULT '{}';
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS custom_domain TEXT;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS custom_domain_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS custom_domain_ssl BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS previous_commit_sha TEXT;
ALTER TABLE deployments ADD COLUMN IF NOT EXISTS previous_artifact_path TEXT;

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
    hostname      TEXT NOT NULL,
    zone          TEXT NOT NULL,
    type          TEXT NOT NULL DEFAULT 'custom',
    dns_delegated BOOLEAN NOT NULL DEFAULT false,
    verified      BOOLEAN NOT NULL DEFAULT false,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (org_id, hostname)
);

CREATE TABLE IF NOT EXISTS billing_subscriptions (
    id                   TEXT PRIMARY KEY,
    org_id               TEXT NOT NULL REFERENCES orgs(id),
    plan_id              TEXT NOT NULL DEFAULT 'starter',
    status               TEXT NOT NULL DEFAULT 'active',
    ps_customer_code     TEXT,
    ps_subscription_code TEXT,
    current_period_end   TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (org_id)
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

CREATE TABLE IF NOT EXISTS monorepo_deployments (
    id         TEXT PRIMARY KEY,
    org_id     TEXT NOT NULL REFERENCES orgs(id),
    repo       TEXT NOT NULL,
    branch     TEXT NOT NULL DEFAULT 'main',
    root_path  TEXT NOT NULL,
    services   JSONB NOT NULL DEFAULT '[]',
    status     TEXT NOT NULL DEFAULT 'queued',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ports (
    port      INTEGER PRIMARY KEY,
    service_id TEXT NOT NULL,
    deployment_id TEXT NOT NULL,
    allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (port)
);

CREATE TABLE IF NOT EXISTS blue_green_deployments (
    id           TEXT PRIMARY KEY,
    org_id       TEXT NOT NULL REFERENCES orgs(id),
    deployment_id TEXT NOT NULL,
    blue_version TEXT NOT NULL,
    green_version TEXT NOT NULL,
    active_color TEXT NOT NULL DEFAULT 'blue',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shared_resources (
    id          TEXT PRIMARY KEY,
    org_id      TEXT NOT NULL REFERENCES orgs(id),
    type        TEXT NOT NULL,
    host        TEXT NOT NULL,
    port        INTEGER NOT NULL,
    database    TEXT,
    username    TEXT NOT NULL,
    password    TEXT NOT NULL,
    credentials JSONB NOT NULL DEFAULT '{}',
    allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL,
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS deployment_environments (
    id             TEXT PRIMARY KEY,
    deployment_id  TEXT NOT NULL REFERENCES deployments(id) ON DELETE CASCADE,
    name           TEXT NOT NULL, -- production, staging, preview, etc.
    env_vars       JSONB NOT NULL DEFAULT '{}',
    is_default     BOOLEAN NOT NULL DEFAULT false,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (deployment_id, name)
);

CREATE TABLE IF NOT EXISTS usage_records (
    id              TEXT PRIMARY KEY,
    org_id          TEXT NOT NULL REFERENCES orgs(id),
    resource_type   TEXT NOT NULL, -- 'deployment', 'sms', 'email', 'bandwidth', 'storage'
    resource_id     TEXT, -- ID of the specific resource (deployment_id, etc.)
    quantity        NUMERIC NOT NULL DEFAULT 0, -- Units used
    unit            TEXT NOT NULL DEFAULT 'count', -- 'count', 'mb', 'gb', 'seconds', etc.
    cost_in_cents   INTEGER NOT NULL DEFAULT 0, -- Cost in cents (KES)
    period_start    TIMESTAMPTZ NOT NULL,
    period_end      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS usage_records_org_id_idx ON usage_records(org_id);
CREATE INDEX IF NOT EXISTS usage_records_period_idx ON usage_records(period_start, period_end);
CREATE INDEX IF NOT EXISTS usage_records_resource_type_idx ON usage_records(resource_type);

CREATE TABLE IF NOT EXISTS invoices (
    id                  TEXT PRIMARY KEY,
    org_id              TEXT NOT NULL REFERENCES orgs(id),
    invoice_number      TEXT NOT NULL UNIQUE,
    period_start        TIMESTAMPTZ NOT NULL,
    period_end          TIMESTAMPTZ NOT NULL,
    subtotal_cents      INTEGER NOT NULL DEFAULT 0,
    tax_cents           INTEGER NOT NULL DEFAULT 0,
    total_cents         INTEGER NOT NULL DEFAULT 0,
    currency            TEXT NOT NULL DEFAULT 'KES',
    status              TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'sent', 'paid', 'overdue'
    due_date            TIMESTAMPTZ NOT NULL,
    paid_at             TIMESTAMPTZ,
    pdf_url             TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS invoices_org_id_idx ON invoices(org_id);
CREATE INDEX IF NOT EXISTS invoices_status_idx ON invoices(status);
CREATE INDEX IF NOT EXISTS invoices_period_idx ON invoices(period_start, period_end);

CREATE TABLE IF NOT EXISTS invoice_line_items (
    id              TEXT PRIMARY KEY,
    invoice_id      TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    description     TEXT NOT NULL,
    quantity        NUMERIC NOT NULL DEFAULT 1,
    unit_price_cents INTEGER NOT NULL DEFAULT 0,
    total_cents     INTEGER NOT NULL DEFAULT 0,
    resource_type   TEXT,
    resource_id     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS invoice_line_items_invoice_id_idx ON invoice_line_items(invoice_id);

CREATE TABLE IF NOT EXISTS billing_settings (
    id              TEXT PRIMARY KEY,
    org_id          TEXT NOT NULL REFERENCES orgs(id) UNIQUE,
    billing_model   TEXT NOT NULL DEFAULT 'pay_as_you_go', -- 'pay_as_you_go', 'subscription'
    payment_method  TEXT, -- 'paystack', 'stripe', etc.
    payment_details JSONB NOT NULL DEFAULT '{}',
    credit_balance_cents INTEGER NOT NULL DEFAULT 0,
    billing_email   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
