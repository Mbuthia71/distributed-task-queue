-- Migration: Create container isolation tables for Phase 6
-- This migration creates tables for resource limits and cgroup management

-- Table: container_isolation_configs
-- Stores resource limit configurations for deployed containers
CREATE TABLE IF NOT EXISTS container_isolation_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deployment_id UUID NOT NULL UNIQUE REFERENCES deployments(id) ON DELETE CASCADE,
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    container_name VARCHAR(255) NOT NULL,
    cpu_cores DECIMAL(4, 2) NOT NULL DEFAULT 0.5, -- 0.5 = 50% of one core
    memory_mb BIGINT NOT NULL DEFAULT 512, -- Memory in MB
    disk_io_bps BIGINT NOT NULL DEFAULT 10485760, -- Bytes per second (10 MB/s)
    network_bps BIGINT NOT NULL DEFAULT 10485760, -- Bytes per second (10 MB/s)
    pid_limit INTEGER NOT NULL DEFAULT 100, -- Max processes
    file_limit INTEGER NOT NULL DEFAULT 1024, -- Max open files
    cgroup_path VARCHAR(255), -- Path to cgroup directory
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- active, suspended, failed
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for efficient lookups
CREATE INDEX IF NOT EXISTS idx_isolation_configs_org_status 
    ON container_isolation_configs(org_id, status);

CREATE INDEX IF NOT EXISTS idx_isolation_configs_container 
    ON container_isolation_configs(container_name);

-- Table: resource_usage_history
-- Tracks historical resource usage for billing and monitoring
CREATE TABLE IF NOT EXISTS resource_usage_history (
    id BIGSERIAL PRIMARY KEY,
    deployment_id UUID NOT NULL REFERENCES deployments(id) ON DELETE CASCADE,
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    cpu_usage_seconds DECIMAL(15, 2),
    memory_usage_mb BIGINT,
    disk_io_bytes BIGINT,
    network_bytes BIGINT,
    measured_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for time-series queries
CREATE INDEX IF NOT EXISTS idx_usage_history_org_time 
    ON resource_usage_history(org_id, measured_at DESC);

CREATE INDEX IF NOT EXISTS idx_usage_history_deployment_time 
    ON resource_usage_history(deployment_id, measured_at DESC);

-- Table: cgroup_events
-- Tracks cgroup events (OOM kills, throttling, etc.)
CREATE TABLE IF NOT EXISTS cgroup_events (
    id BIGSERIAL PRIMARY KEY,
    deployment_id UUID NOT NULL REFERENCES deployments(id) ON DELETE CASCADE,
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- oom_kill, cpu_throttle, io_throttle, memory_limit_exceeded
    severity VARCHAR(50) NOT NULL, -- warning, critical
    details JSONB,
    occurred_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for event queries
CREATE INDEX IF NOT EXISTS idx_cgroup_events_org_type 
    ON cgroup_events(org_id, event_type, occurred_at DESC);
