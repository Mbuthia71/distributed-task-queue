# Savannah Cloud

> **A Siohioma Group Company**
> A full-stack cloud platform for developers — deploy apps, manage custom domains, send email & SMS, run background jobs, and automate workflows through a unified API and MCP interface.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Prerequisites](#prerequisites)
3. [Environment Variables](#environment-variables)
4. [Running Locally (Docker)](#running-locally-docker)
5. [Health & Status Checks](#health--status-checks)
6. [API Reference](#api-reference)
7. [Dashboard (Frontend)](#dashboard-frontend)
8. [Deployments](#deployments)
9. [Custom Domains & DNS](#custom-domains--dns)
10. [Email System](#email-system)
11. [SMS System](#sms-system)
12. [MCP Server](#mcp-server)
13. [Job Queue & Worker](#job-queue--worker)
14. [Team & Invitations](#team--invitations)
15. [Deploying to Hetzner VPS](#deploying-to-hetzner-vps)
16. [Postgres Auth Notes](#postgres-auth-notes)
17. [Project Structure](#project-structure)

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
               │  email · sms · mcp │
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
        │  React Dashboard  :80          │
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
- **MCP:** JSON-RPC 2.0 over `POST /mcp` + SSE stream `GET /mcp/sse`
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide icons, React Router v6
- **Container:** Docker + Docker Compose (5 services)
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
# 1. Clone
git clone https://github.com/Mbuthia71/distributed-task-queue.git
cd distributed-task-queue

# 2. Create .env with at minimum:
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
echo "RESEND_API_KEY=re_..." >> .env
echo "AT_API_KEY=atsk_..." >> .env
echo "AT_USERNAME=your_at_username" >> .env

# 3. Build and start all 5 services
docker compose up -d --build
```

**Containers started:**
| Container | Role | Port |
|---|---|---|
| `riftcloud-app-1` | Go API + Worker pool | 8080 |
| `riftcloud-dashboard-1` | React UI (Nginx) | 80 |
| `riftcloud-postgres-1` | PostgreSQL 16 | 5432 |
| `riftcloud-redis-1` | Redis 7 | 6379 |
| `riftcloud-pdns-1` | PowerDNS Auth 4.9 | 53, 8081 |

### Common commands

```bash
# Start (no rebuild)
docker compose up -d

# Rebuild after code changes (app + dashboard only, preserves postgres)
docker compose up -d --build app dashboard

# Stop
docker compose down

# Wipe all data (fresh start)
docker compose down -v

# Live logs
docker compose logs -f app
```

> **Important:** Never rebuild the postgres container unless you intend to wipe data.
> Use `--build app` or `--build dashboard` specifically.

---

## Health & Status Checks

```bash
# API health
curl http://localhost:8080/health
# → {"status":"ok","postgres":"ok","redis":"ok"}

# Prometheus metrics
curl http://localhost:8080/metrics

# All containers healthy
docker compose ps
```

Expected container statuses: `Up (healthy)` for app, postgres, redis.

---

## API Reference

**Base URL (production):** `https://api.savannahcloud.com`
**Base URL (local):** `http://localhost:8080`

### Authentication

Every protected endpoint accepts one of:
- `Authorization: Bearer <jwt>` — JWT from login/register
- `X-API-Key: sc_...` — org API key
- `Cookie: sc_session=...` — Redis-backed HttpOnly session cookie (set on login)

---

### Auth

```http
POST /auth/register          # Create org + first user → { token, user, org }
POST /auth/login             # → { token, user }
GET  /auth/me                # → current user + org
POST /auth/logout            # Invalidates Redis session + clears cookie
```

---

### Jobs

```http
POST   /jobs                 # Push a job (API key or JWT)
GET    /jobs                 # List jobs (?status=pending|processing|completed|failed)
GET    /jobs/{id}            # Get single job
GET    /jobs/{id}/logs       # Execution log lines
```

**Push payload:**
```json
{
  "type": "send_email",
  "payload": { "to": "user@example.com", "subject": "Hi", "body": "Hello" },
  "max_retries": 3
}
```

**Built-in job types:**

| Type | Handler | Key payload fields |
|---|---|---|
| `send_email` | Resend API | `to`, `from`, `subject`, `body` |
| `send_sms` | Africa's Talking | `to`, `message`, `from` (optional) |
| `webhook` | HTTP POST | `url`, `payload` |
| `generate_pdf` | Template render | `template`, `data` |
| `compress_image` | Image pipeline | `url`, `width`, `quality` |
| `ai_summarize` | AI pipeline | `text`, `length` |
| `mpesa_stk` | Daraja API | `phone`, `amount`, `ref` |
| `slack_notify` | Slack webhook | `channel`, `text` |

---

### Deployments

```http
GET    /deployments          # List all deployments for org
POST   /deployments          # Create deployment (triggers build)
GET    /deployments/{id}     # Deployment detail + status
DELETE /deployments/{id}     # Stop + remove deployment
POST   /deployments/{id}/redeploy   # Redeploy from latest commit
GET    /deployments/{id}/logs       # Build + runtime logs (WebSocket)
POST   /deployments/{id}/env        # Set env vars
GET    /deployments/{id}/env        # List env vars
```

**Supported frameworks:** Vite, Next.js (static export + SSR), CRA, Python, Go

---

### Custom Domains

```http
GET    /domains              # List org's custom domains
POST   /domains              # Add domain → { hostname, txt_record, nameservers }
DELETE /domains/{id}         # Remove domain
POST   /domains/{id}/verify  # Trigger DNS verification check
```

DNS verification runs automatically every **5 minutes** as a background goroutine — checks the domain's A record against the VPS IP (`178.105.152.34`) and flips `verified=true` when matched.

**Nameservers for full delegation:**
- `ns1.savannahcloud.com`
- `ns2.savannahcloud.com`

---

### Email

```http
POST /jobs     # type: "send_email" → queued via worker pool
```

Emails are sent via **Resend** from `noreply@savannahcloud.com` (verified domain).
The compose UI shows a **From** dropdown — defaults to `noreply@savannahcloud.com`, shows org's verified custom domains as additional options.

---

### SMS

```http
POST /sms/send
Authorization: Bearer <token>
Content-Type: application/json

{ "to": "+254712345678", "message": "Hello from Savannah", "from": "SavCloud" }
```

Also available as a job: `POST /jobs` with `type: "send_sms"`.
Provider: **Africa's Talking** (`AT_API_KEY` + `AT_USERNAME`).

---

### MCP Server

Savannah Cloud exposes a **Model Context Protocol** server for AI agent integration.

```http
POST /mcp        # JSON-RPC 2.0 — tool calls
GET  /mcp/sse   # Server-Sent Events stream for real-time results
```

**Auth:** `X-API-Key: sc_...` or `Authorization: Bearer sc_...`

**Available tools:**

| Tool | Description |
|---|---|
| `list_deployments` | List all deployments for the authenticated org |
| `create_deployment` | Create a new deployment from a GitHub repo |
| `delete_deployment` | Stop and remove a deployment |
| `get_logs` | Fetch build/runtime logs for a deployment |
| `set_env_vars` | Set environment variables on a deployment |
| `redeploy` | Trigger a redeploy on a deployment |

**Example tool call:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "list_deployments",
    "arguments": {}
  }
}
```

---

### Usage & Team

```http
GET    /usage                # Job stats: total, pending, done, failed, success_rate
GET    /org/members          # List members
POST   /org/invite           # Invite by email → { invite_url, expires_at }
DELETE /org/members/{id}     # Remove member (owner only)
GET    /invite?token=        # Validate invite
POST   /invite/accept        # Accept invite + set password
```

---

### API Keys

```http
GET    /api-keys             # List keys
POST   /api-keys             # Create → { raw_key } shown once
DELETE /api-keys/{id}        # Revoke
```

---

## Dashboard (Frontend)

### Pages

| Route | Description |
|---|---|
| `/dashboard` | Live job feed, WebSocket updates, quick stats |
| `/deployments` | App deployments — create, logs, env vars, redeploy |
| `/pipelines` | CI/CD pipeline view |
| `/domains` | Custom domain management + DNS verification status |
| `/email` | 3-column inbox UI — compose, sent folder, from-selector with verified domains |
| `/sms` | SMS compose + delivery history (Africa's Talking) |
| `/team` | Members, invite by email, role management |
| `/billing` | Plan + usage + Paystack integration |
| `/api-keys` | Create and revoke API keys |
| `/settings` | Org settings |
| `/login` | Sign in |
| `/join?token=` | Accept team invite |

### Local dev

```bash
cd dashboard
npm install
npm run dev     # → http://localhost:5173
```

The dev server proxies `/api` to `http://localhost:8080`.

---

## Deployments

The platform supports deploying apps directly from GitHub repos.

**Supported runtimes:**
- **Vite** — `npm run build` → serve `dist/`
- **Next.js (static)** — `next build` with `output: 'export'` → serve `out/`
- **Next.js (SSR)** — containerised (Node server)
- **Create React App** — `npm run build` → serve `build/`
- **Python** — containerised (auto-detects `requirements.txt`)
- **Go** — containerised (auto-detects `go.mod`)

Deployments run as Docker containers with ports assigned from `9100–9999`.
Build artefacts are stored in **Cloudflare R2**.
A **Savannah Cloud badge** is injected into the served HTML.

---

## Custom Domains & DNS

1. User adds a domain in the dashboard (`/domains`)
2. System creates a PowerDNS zone and returns nameservers (`ns1/ns2.savannahcloud.com`)
3. User points their domain's nameservers to Savannah's nameservers at their registrar
4. Background DNS verifier (runs every 5 min) resolves the domain's A record via Google DNS (`8.8.8.8`) and sets `verified=true` when it resolves to `178.105.152.34`
5. Once verified, the domain can be used as an email sender and custom app URL

---

## Email System

- **Provider:** Resend (`RESEND_API_KEY`)
- **Sender:** `noreply@savannahcloud.com` (domain verified on Resend via Cloudflare DNS)
- **Job type:** `send_email` — queued via worker pool
- **Direct API:** `POST /jobs` with `type: "send_email"`
- **From selector:** Dashboard compose UI shows `mail.savannahcloud.com` as default + any org-verified custom domains
- **Payload fields:** `to`, `from`, `subject`, `body`

---

## SMS System

- **Provider:** Africa's Talking (`AT_API_KEY`, `AT_USERNAME`)
- **Job type:** `send_sms` — queued via worker pool
- **Direct API:** `POST /sms/send`
- **Dashboard:** `/sms` page with compose form + send history
- **Payload fields:** `to` (E.164 format e.g. `+254712345678`), `message`, `from` (optional sender ID)

---

## MCP Server

The MCP server enables AI agents (Claude, Cursor, etc.) to manage Savannah Cloud resources programmatically.

**Connect from Claude Desktop** (`claude_desktop_config.json`):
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

## Job Queue & Worker

The worker pool runs 4 concurrent goroutines (configurable via `WORKER_COUNT`).
Each goroutine does a `BLPOP` on the Redis queue with a 5s timeout.

**Job lifecycle:**
```
pending → processing → completed
                    ↘ failed (retried up to MaxRetries times, backoff)
```

**Registering a custom handler:**
```go
// cmd/server/main.go
pool.Register("my_job_type", func(payload []byte) error {
    // process payload
    return nil
})
```

---

## Team & Invitations

1. Owner → `/team` → enter email → **Send invite**
2. Invite URL generated: `https://api.savannahcloud.com/join?token=<token>`
3. Recipient opens link → sets password → signed into the org
4. Expires **72 hours**, single-use

**Roles:** `owner` · `admin` · `member`

---

## Deploying to Hetzner VPS

**Production instance:** `178.105.152.34` · App dir: `/opt/riftcloud`

### Initial server setup

```bash
ssh root@YOUR_SERVER_IP
apt update && apt install -y docker.io docker-compose-plugin git
git clone https://github.com/Mbuthia71/distributed-task-queue.git /opt/riftcloud
cd /opt/riftcloud
# Create .env with all required variables (see Environment Variables above)
docker compose up -d --build
```

### Updating after code changes

```bash
ssh -i ~/.ssh/id_ed25519 root@178.105.152.34
cd /opt/riftcloud
git pull
docker compose up -d --build app dashboard
```

> Do NOT use `--build` on postgres. Use `--build app dashboard` specifically.

### If postgres auth fails after a rebuild

```bash
cd /opt/riftcloud
bash fix_scram.sh
```

This resets the SCRAM-SHA-256 password hash and restarts the app.
The `pg_hba.conf` (tracked in repo, mounted into the container) uses `trust` for Docker's `172.x.x.x` network — auth failures should not recur after any container recreation.

---

## Postgres Auth Notes

The postgres container uses a **custom `pg_hba.conf`** (tracked in the repo at `./pg_hba.conf` and mounted read-only into the container).

Auth rules:
- `local` / `127.0.0.1` / `::1` / `172.0.0.0/8` → **trust** (no password needed within Docker)
- External connections (`0.0.0.0/0`) → **scram-sha-256**

This permanently resolves the "SCRAM auth failed" issue that occurs when the Go app container is rebuilt — Docker containers communicate via `172.x.x.x` addresses and always get `trust` auth regardless of stored hash format.

If you ever wipe the postgres data volume and reinitialise, the `POSTGRES_PASSWORD: postgres` env var in docker-compose sets the initial password correctly.

---

## Running Tests

```bash
go test ./... -v
go test -run TestPushJob -v
go test -race ./...
```

---

## Project Structure

```
distributed-task-queue/
├── cmd/server/main.go       # Entry point — wires all services, registers job handlers
├── dashboard/
│   └── src/
│       ├── components/      # Sidebar, AppShell, UI primitives (Button, Input, Badge, Toast)
│       ├── context/         # AuthContext
│       ├── lib/             # api.ts — typed API client
│       └── pages/           # Dashboard, Deployments, Pipelines, Domains,
│                            #   Email, SMS, Team, Billing, APIKeys, Settings,
│                            #   Login, Join
├── api.go                   # HTTP router + all handlers
├── auth.go                  # JWT, bcrypt, API key, session helpers
├── deploy.go                # Deployment engine (framework detection, Docker build/run)
├── dns.go                   # Custom domain handlers + background DNS verifier goroutine
├── email.go                 # send_email job handler (Resend)
├── sms.go                   # send_sms job handler + /sms/send handler (Africa's Talking)
├── mcp.go                   # MCP server (JSON-RPC 2.0 + SSE)
├── metrics.go               # Prometheus counters
├── postgres.go              # All PostgreSQL queries (jobs, orgs, users, domains, deployments)
├── session.go               # Redis session engine (sliding 30min TTL, HttpOnly cookie)
├── worker.go                # Worker pool (BLPOP, retry, backoff)
├── redis_queue.go           # Redis queue implementation
├── docker-compose.yml       # 5-service stack (app, dashboard, postgres, redis, pdns)
├── Dockerfile               # Multi-stage Go + Node build
├── pg_hba.conf              # Custom postgres auth rules (trust for Docker network)
├── pdns.conf                # PowerDNS configuration
└── fix_scram.sh             # One-shot postgres SCRAM password reset script
```

---

## Quick Reference

```bash
# Health check
curl https://api.savannahcloud.com/health

# Register
curl -X POST https://api.savannahcloud.com/auth/register \
  -H "Content-Type: application/json" \
  -d '{"org_name":"Acme","email":"you@acme.com","password":"secret"}'

# Push email job
curl -X POST https://api.savannahcloud.com/jobs \
  -H "X-API-Key: sc_your_key" \
  -H "Content-Type: application/json" \
  -d '{"type":"send_email","payload":{"to":"user@example.com","subject":"Hi","body":"Hello"}}'

# Send SMS directly
curl -X POST https://api.savannahcloud.com/sms/send \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{"to":"+254712345678","message":"Hello from Savannah"}'

# MCP tool call
curl -X POST https://api.savannahcloud.com/mcp \
  -H "X-API-Key: sc_your_key" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_deployments","arguments":{}}}'
```

---

*Built by Allan Mbuthia — Siohioma Group · Savannah Cloud*
