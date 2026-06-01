-- Migration: Create high-availability cluster tables for Phase 7
-- This migration creates tables for cluster management, failover, and replication

-- Table: cluster_nodes
-- Represents nodes in the Savannah Cloud cluster
CREATE TABLE IF NOT EXISTS cluster_nodes (
    id VARCHAR(255) PRIMARY KEY,
    hostname VARCHAR(255) NOT NULL UNIQUE,
    ip_address INET NOT NULL,
    port INTEGER NOT NULL DEFAULT 5432,
    role VARCHAR(50) NOT NULL, -- primary, replica, standby, worker
    service_type VARCHAR(50) NOT NULL, -- postgres, redis, nameserver, app
    status VARCHAR(50) NOT NULL DEFAULT 'healthy', -- healthy, unhealthy, offline, maintenance
    last_heartbeat TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_cluster_nodes_service_role 
    ON cluster_nodes(service_type, role);

CREATE INDEX IF NOT EXISTS idx_cluster_nodes_status 
    ON cluster_nodes(status);

CREATE INDEX IF NOT EXISTS idx_cluster_nodes_heartbeat 
    ON cluster_nodes(last_heartbeat DESC);

-- Table: replication_slots
-- Tracks PostgreSQL replication slots for streaming replication
CREATE TABLE IF NOT EXISTS replication_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slot_name VARCHAR(255) NOT NULL UNIQUE,
    replica_node_id VARCHAR(255) NOT NULL REFERENCES cluster_nodes(id) ON DELETE CASCADE,
    primary_node_id VARCHAR(255) NOT NULL REFERENCES cluster_nodes(id) ON DELETE CASCADE,
    slot_type VARCHAR(50) NOT NULL, -- physical, logical
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- active, inactive, failed
    restart_lsn PG_LSN,
    confirmed_flush_lsn PG_LSN,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for replica lookups
CREATE INDEX IF NOT EXISTS idx_replication_slots_replica 
    ON replication_slots(replica_node_id);

-- Table: failover_events
-- Tracks failover events and history
CREATE TABLE IF NOT EXISTS failover_events (
    id BIGSERIAL PRIMARY KEY,
    failed_node_id VARCHAR(255) NOT NULL REFERENCES cluster_nodes(id) ON DELETE SET NULL,
    promoted_node_id VARCHAR(255) REFERENCES cluster_nodes(id) ON DELETE SET NULL,
    service_type VARCHAR(50) NOT NULL,
    reason VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'completed', -- initiated, in_progress, completed, failed
    duration_seconds INTEGER,
    details JSONB,
    occurred_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for failover history
CREATE INDEX IF NOT EXISTS idx_failover_events_service_time 
    ON failover_events(service_type, occurred_at DESC);

-- Table: cluster_config
-- Stores cluster-wide configuration
CREATE TABLE IF NOT EXISTS cluster_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    config_key VARCHAR(255) NOT NULL UNIQUE,
    config_value TEXT NOT NULL,
    description TEXT,
    updated_by VARCHAR(255),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Insert default cluster configuration
INSERT INTO cluster_config (config_key, config_value, description) VALUES
    ('heartbeat_interval_seconds', '10', 'Interval between heartbeats'),
    ('health_check_ttl_seconds', '30', 'TTL for health check entries'),
    ('failover_threshold', '3', 'Number of missed heartbeats before failover'),
    ('quorum_required', 'true', 'Require quorum for operations'),
    ('auto_failover_enabled', 'true', 'Automatically failover on node failure'),
    ('replication_sync_mode', 'async', 'Replication mode: async or sync'),
    ('backup_retention_days', '30', 'Days to retain backups'),
    ('max_wal_senders', '10', 'Max WAL sender processes'),
    ('wal_keep_segments', '64', 'WAL segments to keep for replication')
ON CONFLICT (config_key) DO NOTHING;

-- Table: distributed_locks
-- Tracks distributed locks for coordination
CREATE TABLE IF NOT EXISTS distributed_locks (
    lock_key VARCHAR(255) PRIMARY KEY,
    owner_node_id VARCHAR(255) NOT NULL,
    acquired_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    metadata JSONB
);

-- Index for lock expiration cleanup
CREATE INDEX IF NOT EXISTS idx_distributed_locks_expires 
    ON distributed_locks(expires_at);

-- Table: cluster_metrics
-- Stores cluster-wide metrics for monitoring
CREATE TABLE IF NOT EXISTS cluster_metrics (
    id BIGSERIAL PRIMARY KEY,
    node_id VARCHAR(255) NOT NULL REFERENCES cluster_nodes(id) ON DELETE CASCADE,
    metric_name VARCHAR(255) NOT NULL,
    metric_value DECIMAL(15, 2) NOT NULL,
    unit VARCHAR(50),
    measured_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for time-series queries
CREATE INDEX IF NOT EXISTS idx_cluster_metrics_node_time 
    ON cluster_metrics(node_id, measured_at DESC);

CREATE INDEX IF NOT EXISTS idx_cluster_metrics_name_time 
    ON cluster_metrics(metric_name, measured_at DESC);

-- Table: backup_metadata
-- Tracks backup information for disaster recovery
CREATE TABLE IF NOT EXISTS backup_metadata (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_name VARCHAR(255) NOT NULL UNIQUE,
    backup_type VARCHAR(50) NOT NULL, -- full, incremental, differential
    source_node_id VARCHAR(255) NOT NULL REFERENCES cluster_nodes(id) ON DELETE SET NULL,
    database_name VARCHAR(255),
    size_bytes BIGINT,
    backup_path VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'completed', -- pending, in_progress, completed, failed
    retention_until TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE
);

-- Index for backup queries
CREATE INDEX IF NOT EXISTS idx_backup_metadata_retention 
    ON backup_metadata(retention_until);

CREATE INDEX IF NOT EXISTS idx_backup_metadata_source_time 
    ON backup_metadata(source_node_id, created_at DESC);

-- Table: disaster_recovery_plans
-- Stores disaster recovery procedures and runbooks
CREATE TABLE IF NOT EXISTS disaster_recovery_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    recovery_type VARCHAR(50) NOT NULL, -- node_failure, datacenter_failure, data_corruption
    rto_minutes INTEGER, -- Recovery Time Objective
    rpo_minutes INTEGER, -- Recovery Point Objective
    procedures JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Insert default disaster recovery plans
INSERT INTO disaster_recovery_plans (plan_name, description, recovery_type, rto_minutes, rpo_minutes, procedures) VALUES
    (
        'postgres_node_failure',
        'Recovery procedure for PostgreSQL node failure',
        'node_failure',
        15,
        5,
        '{"steps": ["detect_failure", "promote_replica", "update_dns", "notify_users"]}'::jsonb
    ),
    (
        'redis_cluster_failure',
        'Recovery procedure for Redis cluster failure',
        'node_failure',
        5,
        1,
        '{"steps": ["detect_failure", "failover_cluster", "verify_data"]}'::jsonb
    ),
    (
        'nameserver_failure',
        'Recovery procedure for nameserver failure',
        'node_failure',
        10,
        0,
        '{"steps": ["detect_failure", "promote_standby", "update_glue_records"]}'::jsonb
    )
ON CONFLICT (plan_name) DO NOTHING;
