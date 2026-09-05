# Savannah Cloud

> A full-stack cloud platform for developers — deploy apps, manage custom domains, send email & SMS, run background jobs, and automate workflows through a unified API and MCP interface.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Prerequisites](#prerequisites)
3. [Environment Variables](#environment-variables)
4. [Running Locally (Docker)](#running-locally-docker)
5. [API Reference](#api-reference)
6. [Deployments](#deployments)
7. [Custom Domains & DNS](#custom-domains--dns)
8. [Job Queue & Worker](#job-queue--worker)
9. [Billing & Usage](#billing--usage)
10. [Security & WAF](#security--waf)
11. [High Availability](#high-availability)
12. [Monitoring & Metrics](#monitoring--metrics)
13. [MCP Server](#mcp-server)
14. [CLI Tool](#cli-tool)
15. [Project Structure](#project-structure)

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────┐
│                  Client / Deployed App               │
│    (API Key · JWT · MCP tool call · Dashboard UI)    │
└────────────────────────┬─────────────────────────────┘
                         │
               ┌─────────▼──────────┐
               │   Go API Server    │  :8080
               │  auth · jobs       │
               │  deploy · domains  │
               │  email · sms · mcp · ml │
               └──┬──────────────┬──┘
                  │              │
        ┌─────────▼──┐   ┌───────▼────────┐
        │   Redis    │   │   PostgreSQL   │
        │  Job Queue │   │  orgs · users  │
        │  Sessions  │   │  jobs · domains│
        └────────────┘   │  deployments   │
                         │  api_keys      │
                         └───────────────-┘
                  │
        ┌─────────▼──────────┐     ┌─────────────────┐
        │  Worker Pool (x4)  │     │  PowerDNS       │
        │  send_email        │     │  (custom domains │
        │  send_sms          │     │   ns1/ns2        │
        │  webhook · deploy  │     │   savannahcloud) │
        └────────────────────┘     └─────────────────┘
                  │  WebSocket
        ┌─────────▼──────────────────────┐
        │  TanStack Console :3000        │
        │  Deployments · Domains · Email │
        │  SMS · Pipelines · Team · Billing│
        └────────────────────────────────┘
```

**Stack:**
- **Backend:** Go 1.25, `net/http`, `pgx/v5`, `golang-jwt/jwt`, `bcrypt`
- **Queue:** Redis (BLPOP-based worker pool, 4 workers, FIFO with retries)
- **Database:** PostgreSQL 16 (pgx driver, SCRAM-SHA-256 → trust auth via custom pg_hba.conf)
- **DNS:** PowerDNS Auth 4.9 with REST API
- **Storage:** Cloudflare R2 (deployment artefacts)
- **Email:** Resend API (`send_email` job handler), sender `noreply@savannahcloud.com`
- **SMS:** Africa's Talking API (`send_sms` job handler + `POST /sms/send`)
- **SSL:** Let's Encrypt ACME (automated certificate provisioning)
- **Billing:** Paystack integration (subscription + pay-as-you-go)
- **Security:** WAF with ML-based threat detection, rate limiting, audit logging
- **HA:** Redis Cluster, PostgreSQL streaming replication, automatic failover
- **Metrics:** Prometheus (jobs, CPU, memory, bandwidth per org)
- **Isolation:** cgroup v2 resource limits (CPU, memory, disk I/O, network)
- **MCP:** JSON-RPC 2.0 over `POST /mcp` + SSE stream `GET /mcp/sse`
- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide icons, TanStack Start
- **CLI:** Go CLI tool for deployments, job management, and admin operations
- **Container:** Docker + Docker Compose (6 services)
- **Reverse proxy:** Nginx (production, port 80)

---

## Prerequisites

| Tool | Version |
|---|---|
| Docker Desktop / Docker Engine | 24+ |
| Docker Compose plugin | v2+ |
| Go | 1.25+ (local dev without Docker) |
| Node.js | 18+ (local dashboard dev) |

---

## Environment Variables

Create a `.env` file at the project root. Docker Compose reads it automatically.

| Variable | Required | Description |
|---|---|---|
| `JWT_SECRET` | **Yes** | Secret for signing JWTs. Use a long random string in production. |
| `DATABASE_URL` | Auto (Docker) | PostgreSQL DSN. Set by docker-compose. |
| `REDIS_URL` | Auto (Docker) | Redis URL. Set by docker-compose. |
| `APP_URL` | No | Base URL for invite/email links. Default: `https://api.savannahcloud.com` |
| `RESEND_API_KEY` | Yes (email) | Resend API key for transactional email. |
| `EMAIL_FROM` | No | Sender address. Default: `Savannah Cloud <noreply@savannahcloud.com>` |
| `AT_API_KEY` | Yes (SMS) | Africa's Talking API key. |
| `AT_USERNAME` | Yes (SMS) | Africa's Talking username (e.g. `allan711`). |
| `GITHUB_TOKEN` | No | GitHub PAT for deployment triggers and repo access. |
| `GITHUB_WEBHOOK_SECRET` | No | HMAC secret for validating GitHub webhook payloads. |
| `R2_ENDPOINT` | No | Cloudflare R2 endpoint URL for deployment artefact storage. |
| `R2_ACCESS_KEY_ID` | No | R2 access key. |
| `R2_SECRET_ACCESS_KEY` | No | R2 secret key. |
| `R2_BUCKET` | No | R2 bucket name. Default: `savannah-cloud`. |
| `ENCRYPTION_KEY` | No | Key for encrypting stored secrets (env vars). |
| `PDNS_API_URL` | Auto (Docker) | PowerDNS API endpoint. Default: `http://pdns:8081`. |
| `PDNS_API_KEY` | No | PowerDNS REST API key. |
| `PAYSTACK_SECRET_KEY` | No | Paystack secret key for billing. |
| `PAYSTACK_PUBLIC_KEY` | No | Paystack public key. |
| `CLERK_SECRET_KEY` | Yes (SSO) | Clerk secret key for JWT verification and user API. |
| `CLERK_PUBLISHABLE_KEY` | Yes (SSO) | Clerk publishable key for frontend authentication (Google/GitHub OAuth). |
| `ML_SERVICE_URL` | No | ML threat detection service URL. Default: `http://ml-service:8001`. |
| `ACME_EMAIL` | No | Email for Let's Encrypt ACME account. |
| `WORKER_COUNT` | No | Number of worker goroutines. Default: 4. |
| `WORKER_EMAIL_URL` | No | Fallback email worker endpoint. |
| `WORKER_SECRET` | No | Shared secret for worker/internal endpoints. |
| `MAPBOX_PUBLIC_KEY` | No | Mapbox token for console maps. |
| `VITE_API_BASE_URL` | No | Console API base path. Default: `http://localhost:8080`. |

**Generate a secure JWT_SECRET:**
```bash
# Linux / WSL / macOS
openssl rand -hex 32

# PowerShell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Max 256 }))
```

---

## Running Locally (Docker)

### First-time setup

```bash
# 1. Clone the repo and enter the directory
# 2. Create .env with at minimum:
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
echo "RESEND_API_KEY=re_..." >> .env
echo "AT_API_KEY=atsk_..." >> .env
echo "AT_USERNAME=your_at_username" >> .env

# 3. Build and start all 6 services
docker compose up -d --build
```

**Services started:** Go API (`:8080`), TanStack Start console (`:3000`), PostgreSQL 16, Redis 7, PowerDNS Auth 4.9, ML service (`:8001`).

### Common commands

```bash
docker compose up -d                          # start
docker compose up -d --build app console    # rebuild after code changes
docker compose down                           # stop
docker compose down -v                        # wipe all data
docker compose logs -f app                    # live logs
```

> **Important:** Never use `--build` on the postgres service — it will wipe your data.
> Always specify `--build app console` explicitly.

---

## API Reference

**Base URL:** `https://api.savannahcloud.com`  
**Auth:** `Authorization: Bearer <jwt>` or `X-API-Key: sc_...`

### Core endpoints

```http
POST /auth/register          # Create org + owner account
POST /auth/login             # → { token, user }
GET  /auth/me                # Current user + org

POST   /jobs                 # Push a background job
GET    /jobs                 # List jobs (?status=pending|done|failed)

GET    /deployments          # List deployments
POST   /deployments          # Create deployment → triggers build
DELETE /deployments/{id}     # Remove deployment
GET    /deployments/{id}/logs/stream  # SSE build log stream

GET    /dns/zones            # List custom domains
POST   /dns/zones            # Add domain
POST   /dns/zones/{host}/records   # Add DNS record

GET    /usage                # Job stats
POST   /org/invite           # Invite team member by email
```

**Built-in job types:** `send_email`, `send_sms`, `webhook`, `generate_pdf`, `git_deploy`, `stack_deploy`

### Billing & Usage endpoints

```http
GET    /billing/plans           # List available plans
POST   /billing/subscribe       # Subscribe to a plan
GET    /billing/subscription    # Current subscription
GET    /billing/invoices        # List invoices
GET    /billing/usage           # Usage stats (current month)
POST   /billing/invoice/{id}/pay  # Pay invoice
```

### Security & WAF endpoints

```http
GET    /security/audit-log      # Audit log entries
GET    /security/waf-config     # WAF configuration
PUT    /security/waf-config     # Update WAF rules
POST   /security/block-ip       # Block an IP address
DELETE /security/block-ip/{ip}  # Unblock IP
```

### Support endpoints

```http
POST   /support/tickets         # Create support ticket
GET    /support/tickets         # List tickets
GET    /support/tickets/{id}    # Ticket details
POST   /support/tickets/{id}/messages  # Add message
```

---

## Deployments

Push a GitHub repo → the platform clones, detects (or uses your selected) framework, builds, and deploys automatically.

**17 supported frameworks:**

| Category | Frameworks |
|---|---|
| Static | Vite, Next.js (static export), Create React App, Astro, TanStack Start |
| Full-stack | Next.js (SSR), Nuxt, SvelteKit, Remix, NestJS |
| Backend | Go, Python, FastAPI, Django, Laravel, Spring Boot, Rust |

**Auto-deploy:** add `POST /webhooks/github` as a webhook on your GitHub repo. Every push to the tracked branch triggers a rebuild — no manual redeploy needed.

**Build output** is served from `/var/deployments/{slug}.savannahcloud.com/` and synced to Cloudflare R2.

---

## Custom Domains & DNS

1. Add a domain in the dashboard → **Domains**
2. Either:
   - Point your registrar nameservers to `ns1.savannahcloud.com` / `ns2.savannahcloud.com` for full DNS management
   - Or add a CNAME / A record in your existing DNS provider
3. To attach a domain to a specific project: **Deployments → open project → Custom Domain tab**
4. DNS verification runs automatically every 5 minutes in the background

---

## Job Queue & Worker

- 4 concurrent worker goroutines (configurable via `WORKER_COUNT`)
- `BLPOP`-based Redis queue, FIFO with retries and exponential backoff
- Job lifecycle: `pending → processing → completed | failed`

**Custom handler:**
```go
worker.Register("my_job_type", func(payload []byte) error {
    // your logic
    return nil
})
```

---

## Billing & Usage

Savannah Cloud offers both subscription plans and pay-as-you-go billing via Paystack.

### Subscription Plans

| Plan | Price | Features |
|---|---|---|
| Starter | Free | 5 deployments/mo, 1 GB bandwidth, 100 emails/mo, 1 team member |
| Pro | KES 3,000/mo | Unlimited deployments, 50 GB bandwidth, 10,000 emails/mo, 10 team members, custom domains |
| Business | KES 9,000/mo | Everything in Pro + 5 custom domains, priority support, SLA guarantee, audit logs |

### Pay-As-You-Go Pricing

- **Deployments:** KES 1.00 per deployment + KES 0.01 per build minute
- **SMS:** KES 0.50 per message
- **Email:** KES 0.10 per message
- **Bandwidth:** KES 0.01 per MB
- **Storage:** KES 1.00 per GB per month

Usage is tracked per organization and billed monthly. Invoices are generated automatically and can be paid via Paystack.

---

## Security & WAF

The platform includes a comprehensive Web Application Firewall (WAF) with ML-based threat detection.

### WAF Features

- **SQL Injection Detection:** Pattern-based detection of SQLi attacks
- **XSS Protection:** Cross-site scripting attack prevention
- **Path Traversal:** Directory traversal attack blocking
- **Command Injection:** OS command injection detection
- **Rate Limiting:** Per-IP rate limiting with configurable windows
- **Geo-blocking:** Country-based allow/block lists
- **IP Blocking:** Manual IP blacklist/whitelist management
- **ML Threat Detection:** Integration with ML service for anomaly detection

### Audit Logging

All admin operations are automatically logged to the audit log, including:
- Actor information (user or API key)
- IP address and user agent
- Timestamp
- Action performed
- Target resource

### SSL/TLS

- Automated Let's Encrypt certificate provisioning via ACME
- Auto-renewal before expiration
- Certificate status tracking in database
- Support for wildcard certificates

---

## High Availability

The platform supports high-availability deployments with automatic failover.

### HA Components

- **Redis Cluster:** Distributed Redis with automatic sharding and failover
- **PostgreSQL Streaming Replication:** Primary-replica setup with automatic promotion
- **Health Checks:** HTTP, TCP, process, and log-based health monitoring
- **Automatic Failover:** Configurable heartbeat intervals and failover thresholds
- **Cluster Management:** Node registration, heartbeat tracking, and status monitoring

### Cluster Nodes

Each node in the cluster has:
- Unique ID and hostname
- Role (primary, replica, standby)
- Service type (postgres, redis, nameserver)
- Health status with last heartbeat timestamp

---

## Monitoring & Metrics

Prometheus metrics are exposed for monitoring platform health and usage.

### Available Metrics

- **Jobs:** `jobs_queued_total`, `jobs_completed_total`, `jobs_failed_total`
- **Workers:** `worker_pool_size`
- **CPU:** `cpu_seconds_total` (per organization)
- **Memory:** `memory_mb_total` (per organization)
- **Bandwidth:** Network transfer metrics
- **System:** CPU, memory, disk usage via system commands

### Metrics Endpoint

Metrics are available at `/metrics` in Prometheus format for scraping by monitoring systems.

---

## CLI Tool

A Go CLI tool is available for managing Savannah Cloud resources from the command line.

### Installation

```bash
go install github.com/savannahcloud/cli@latest
```

### Usage

```bash
# Authenticate
savannah login --api-key sc_your_key_here

# Deployments
savannah deploy list
savannah deploy create --repo user/repo --branch main
savannah deploy logs <deployment-id>

# Jobs
savannah job list
savannah job push --type send_email --payload '{"to":"user@example.com","subject":"Hello"}'

# Domains
savannah domain list
savannah domain add example.com
```

## MCP Server

AI agents (Claude, Cursor, etc.) can manage Savannah Cloud resources via the built-in MCP server.

```bash
POST /mcp      # JSON-RPC 2.0 tool calls
GET  /mcp/sse  # SSE stream
```

**Claude Desktop config:**
```json
{
  "mcpServers": {
    "savannah": {
      "url": "https://api.savannahcloud.com/mcp",
      "headers": { "X-API-Key": "sc_your_key_here" }
    }
  }
}
```

---

## Project Structure

```
├── cmd/
│   ├── server/main.go       # API server entry point — wires all services
│   ├── cli/                 # CLI tool for deployments and job management
│   ├── console/             # Console/admin UI entry point
│   └── admin/               # Admin CLI utility
├── frontend/                # React 19 + TypeScript + Vite + TanStack Start console
├── api.go                   # HTTP router + all endpoint handlers
├── console_api.go           # Console API adapter (camelCase responses)
├── deploy.go                # Framework detection + full build/deploy pipeline
├── webhook.go               # GitHub push webhook → auto-deploy jobs
├── dns.go                   # PowerDNS zone/record management + DNS verifier
├── deployment_store.go      # Deployment DB queries
├── github_build.go          # GitHub Actions builder (framework-aware)
├── worker.go                # Worker pool
├── billing.go               # Subscription plans and Paystack integration
├── billing_payg.go          # Pay-as-you-go billing and invoicing
├── billing_scheduler.go     # Billing job scheduler
├── waf.go                   # Web Application Firewall with ML integration
├── security_advanced.go     # Advanced security features
├── security_headers.go      # Security headers middleware
├── audit.go                 # Audit logging middleware
├── ha.go                    # High availability cluster management
├── health_check.go          # Health check implementation (HTTP/TCP/process/log)
├── metrics.go               # Prometheus metrics collection
├── isolation.go             # Container isolation with cgroup v2
├── resource_pool.go        # Shared resource pool (Postgres/Redis)
├── acme.go                  # Let's Encrypt ACME certificate management
├── ssl.go                   # SSL/TLS certificate handling
├── ml_client.go             # ML threat detection service client
├── support.go               # Support ticket system
├── tenant.go                # Tenant store interface and context helpers
├── clerk.go                 # Clerk SSO integration
├── rbac.go                  # Role-based access control
├── ratelimit.go             # Rate limiting implementation
├── postgres.go              # PostgreSQL connection and queries
├── redis.go                 # Redis client and operations
├── r2.go                    # Cloudflare R2 storage client
├── mcp.go                   # MCP server implementation
├── auth.go                  # Authentication (JWT, API keys)
├── secrets.go               # Secret management and encryption
├── crypto.go                # Cryptographic utilities
├── session.go               # Session management
├── sms.go                   # Africa's Talking SMS integration
├── deployment_logs.go       # Deployment log streaming
├── persistent_queue.go     # Persistent job queue
├── pool.go                  # Connection pool management
├── hub.go                   # WebSocket hub for real-time updates
├── events.go                # Event system
├── memory.go                # In-memory cache
├── store.go                 # Storage interface
├── job.go                   # Job types and definitions
├── queue.go                 # Queue interface
├── handlers.go              # HTTP handler utilities
├── routing.go               # Routing utilities
├── stack.go                 # Stack definitions
├── stack_deploy.go          # Stack-specific deployment logic
├── monorepo.go              # Monorepo support
├── registry.go              # Container registry operations
├── backup.go                # Database backup operations
├── database_provisioning.go # Database provisioning
├── docker-compose.yml       # 6-service stack
├── Dockerfile               # Multi-stage Go + Node build
├── pg_hba.conf              # Postgres auth (mounted by docker-compose)
├── pdns.conf                # PowerDNS config (mounted by docker-compose)
│
├── deploy/                  # Provisioning and server config
│   ├── *.sh, *.ps1          # VPS/DNS/SSL/release setup scripts
│   ├── nginx/               # Nginx vhosts, templates, Caddyfile
│   ├── ns2/                 # Secondary nameserver (compose + pdns conf)
│   └── sql/                 # schema.sql and ad-hoc queries
│
├── scripts/                 # Build-runner helpers
│   ├── gen_dockerfile.py    # Framework Dockerfile generator
│   ├── prepare_env.py       # Build env injection
│   ├── build_info.py        # Python entrypoint detection
│   └── ops/                 # Local deploy + one-off diagnostics
│
├── cmd/                     # Binaries (server, cli, migrate-domain)
├── frontend/                # React console
├── ml-service/              # Python threat-detection service
└── docs/                    # Architecture and API docs
```

> `pg_hba.conf` and `pdns.conf` must stay in the repo root — `docker-compose.yml`
> bind-mounts them via relative paths.

---

## Running Tests

```bash
go test ./... -v
go test -race ./...
```
