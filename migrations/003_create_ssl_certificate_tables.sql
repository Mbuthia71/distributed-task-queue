-- Migration: Create SSL certificate tables for ACME automation
-- This migration creates tables for Let's Encrypt certificate management

-- Table: ssl_certificates
-- Stores SSL certificates provisioned via Let's Encrypt
CREATE TABLE IF NOT EXISTS ssl_certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    domain VARCHAR(255) NOT NULL UNIQUE,
    cert_pem TEXT NOT NULL, -- PEM-encoded certificate
    key_pem TEXT NOT NULL, -- PEM-encoded private key
    issued_at TIMESTAMP WITH TIME ZONE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    auto_renew BOOLEAN NOT NULL DEFAULT true,
    status VARCHAR(50) NOT NULL DEFAULT 'valid', -- valid, expired, pending, failed
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for efficient certificate lookups
CREATE INDEX IF NOT EXISTS idx_ssl_certificates_domain 
    ON ssl_certificates(domain);

CREATE INDEX IF NOT EXISTS idx_ssl_certificates_org_status 
    ON ssl_certificates(org_id, status);

CREATE INDEX IF NOT EXISTS idx_ssl_certificates_expires 
    ON ssl_certificates(expires_at) WHERE status = 'valid';

-- Table: acme_accounts
-- Stores ACME account information for Let's Encrypt
CREATE TABLE IF NOT EXISTS acme_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    account_url VARCHAR(255) NOT NULL,
    private_key_pem TEXT NOT NULL, -- ACME account private key
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- active, inactive
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Table: certificate_renewal_logs
-- Tracks certificate renewal attempts and results
CREATE TABLE IF NOT EXISTS certificate_renewal_logs (
    id BIGSERIAL PRIMARY KEY,
    certificate_id UUID NOT NULL REFERENCES ssl_certificates(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL,
    status VARCHAR(50) NOT NULL, -- success, failed, pending
    error_message TEXT,
    renewed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for renewal history queries
CREATE INDEX IF NOT EXISTS idx_renewal_logs_cert_date 
    ON certificate_renewal_logs(certificate_id, renewed_at DESC);

-- Table: dns_challenges
-- Tracks DNS challenges for ACME validation
CREATE TABLE IF NOT EXISTS dns_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_id UUID NOT NULL REFERENCES ssl_certificates(id) ON DELETE CASCADE,
    domain VARCHAR(255) NOT NULL,
    token VARCHAR(255) NOT NULL,
    validation_string TEXT NOT NULL,
    dns_record_name VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'pending', -- pending, validated, failed
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    validated_at TIMESTAMP WITH TIME ZONE
);

-- Index for challenge lookups
CREATE INDEX IF NOT EXISTS idx_dns_challenges_domain_status 
    ON dns_challenges(domain, status);

-- Table: http_challenges
-- Tracks HTTP challenges for ACME validation
CREATE TABLE IF NOT EXISTS http_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_id UUID NOT NULL REFERENCES ssl_certificates(id) ON DELETE CASCADE,
    domain VARCHAR(255) NOT NULL,
    token VARCHAR(255) NOT NULL,
    key_authorization TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending', -- pending, validated, failed
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    validated_at TIMESTAMP WITH TIME ZONE
);

-- Index for challenge lookups
CREATE INDEX IF NOT EXISTS idx_http_challenges_domain_status 
    ON http_challenges(domain, status);
