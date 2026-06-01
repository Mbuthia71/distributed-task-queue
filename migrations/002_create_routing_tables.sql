-- Migration: Create dynamic routing tables
-- This migration creates tables for database-driven routing configuration

-- Table: routing_rules
-- Stores dynamic routing rules that map domains to internal container ports
CREATE TABLE IF NOT EXISTS routing_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deployment_id UUID NOT NULL REFERENCES deployments(id) ON DELETE CASCADE,
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    domain VARCHAR(255) NOT NULL UNIQUE,
    internal_host VARCHAR(255) NOT NULL DEFAULT 'localhost', -- localhost or container IP
    internal_port INTEGER NOT NULL, -- 9100-9999 range for container ports
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- active, inactive, suspended
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for efficient lookups
CREATE INDEX IF NOT EXISTS idx_routing_rules_domain 
    ON routing_rules(domain);

CREATE INDEX IF NOT EXISTS idx_routing_rules_org_status 
    ON routing_rules(org_id, status);

CREATE INDEX IF NOT EXISTS idx_routing_rules_deployment 
    ON routing_rules(deployment_id);

-- Table: routing_health_checks
-- Tracks health check results for routing rules
CREATE TABLE IF NOT EXISTS routing_health_checks (
    id BIGSERIAL PRIMARY KEY,
    routing_rule_id UUID NOT NULL REFERENCES routing_rules(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL, -- healthy, unhealthy, timeout
    response_time_ms INTEGER,
    error_message TEXT,
    checked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for recent health checks
CREATE INDEX IF NOT EXISTS idx_health_checks_rule_time 
    ON routing_health_checks(routing_rule_id, checked_at DESC);

-- Table: domain_mappings
-- Maps custom domains to deployments
CREATE TABLE IF NOT EXISTS domain_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    deployment_id UUID NOT NULL REFERENCES deployments(id) ON DELETE CASCADE,
    domain VARCHAR(255) NOT NULL UNIQUE,
    is_custom BOOLEAN NOT NULL DEFAULT false, -- true for custom domains, false for *.savannahcloud.com
    verification_status VARCHAR(50) NOT NULL DEFAULT 'pending', -- pending, verified, failed
    dns_provider VARCHAR(50), -- cloudflare, route53, etc.
    dns_record_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for domain lookups
CREATE INDEX IF NOT EXISTS idx_domain_mappings_domain 
    ON domain_mappings(domain);

CREATE INDEX IF NOT EXISTS idx_domain_mappings_org_deployment 
    ON domain_mappings(org_id, deployment_id);

CREATE INDEX IF NOT EXISTS idx_domain_mappings_verification 
    ON domain_mappings(verification_status);
