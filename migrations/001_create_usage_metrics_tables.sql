-- Migration: Create usage metrics tables for telemetry and billing
-- This migration creates tables for tracking resource usage per organization

-- Table: usage_metrics
-- Stores individual usage events (CPU, memory, bandwidth, emails, SMS)
CREATE TABLE IF NOT EXISTS usage_metrics (
    id BIGSERIAL PRIMARY KEY,
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    metric_type VARCHAR(50) NOT NULL, -- cpu_seconds, memory_mb, bandwidth_bytes, emails_sent, sms_sent
    value DECIMAL(15, 2) NOT NULL,
    deployment_id UUID REFERENCES deployments(id) ON DELETE SET NULL,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for efficient queries by org_id and metric_type
CREATE INDEX IF NOT EXISTS idx_usage_metrics_org_metric_time 
    ON usage_metrics(org_id, metric_type, timestamp DESC);

-- Index for time-based cleanup queries
CREATE INDEX IF NOT EXISTS idx_usage_metrics_timestamp 
    ON usage_metrics(timestamp DESC);

-- Table: daily_usage_aggregates
-- Stores aggregated usage per day per organization per metric type
CREATE TABLE IF NOT EXISTS daily_usage_aggregates (
    id BIGSERIAL PRIMARY KEY,
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    metric_type VARCHAR(50) NOT NULL,
    date DATE NOT NULL,
    total_value DECIMAL(15, 2) NOT NULL DEFAULT 0,
    event_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE(org_id, metric_type, date)
);

-- Index for efficient monthly aggregation queries
CREATE INDEX IF NOT EXISTS idx_daily_aggregates_org_date 
    ON daily_usage_aggregates(org_id, date DESC);

-- Table: billing_events
-- Tracks billing events (charges, overage fees, refunds)
CREATE TABLE IF NOT EXISTS billing_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- charge, overage, refund, suspension
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'KES',
    metric_type VARCHAR(50),
    description TEXT,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for querying billing events by organization
CREATE INDEX IF NOT EXISTS idx_billing_events_org_date 
    ON billing_events(org_id, created_at DESC);

-- Table: usage_quotas
-- Stores plan-specific usage quotas
CREATE TABLE IF NOT EXISTS usage_quotas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id VARCHAR(50) NOT NULL, -- starter, pro, enterprise
    metric_type VARCHAR(50) NOT NULL,
    limit_value DECIMAL(15, 2) NOT NULL,
    overage_price DECIMAL(10, 4), -- Price per unit for overage
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE(plan_id, metric_type)
);

-- Insert default quotas
INSERT INTO usage_quotas (plan_id, metric_type, limit_value, overage_price) VALUES
    -- Starter plan
    ('starter', 'cpu_seconds', 3600, 0.0001),
    ('starter', 'memory_mb', 10240, 0.00001),
    ('starter', 'bandwidth_bytes', 1073741824, 0.0000001),
    ('starter', 'emails_sent', 1000, 0.01),
    ('starter', 'sms_sent', 100, 0.5),
    -- Pro plan
    ('pro', 'cpu_seconds', 36000, 0.00005),
    ('pro', 'memory_mb', 102400, 0.000005),
    ('pro', 'bandwidth_bytes', 10737418240, 0.00000005),
    ('pro', 'emails_sent', 10000, 0.005),
    ('pro', 'sms_sent', 1000, 0.25),
    -- Enterprise plan
    ('enterprise', 'cpu_seconds', 360000, 0.00001),
    ('enterprise', 'memory_mb', 1048576, 0.000001),
    ('enterprise', 'bandwidth_bytes', 107374182400, 0.00000001),
    ('enterprise', 'emails_sent', 100000, 0.001),
    ('enterprise', 'sms_sent', 10000, 0.05)
ON CONFLICT DO NOTHING;
