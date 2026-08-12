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
9. [MCP Server](#mcp-server)
10. [Project Structure](#project-structure)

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
| `CLERK_SECRET_KEY` | Yes (SSO) | Clerk secret key for JWT verification and user API. |
| `CLERK_PUBLISHABLE_KEY` | Yes (SSO) | Clerk publishable key for frontend authentication (Google/GitHub OAuth). |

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

# 3. Build and start all 5 services
docker compose up -d --build
```

**Services started:** Go API (`:8080`), React UI (`:80`), PostgreSQL 16, Redis 7, PowerDNS Auth 4.9.

### Common commands

```bash
docker compose up -d                          # start
docker compose up -d --build app dashboard    # rebuild after code changes
docker compose down                           # stop
docker compose down -v                        # wipe all data
docker compose logs -f app                    # live logs
```

> **Important:** Never use `--build` on the postgres service — it will wipe your data.
> Always specify `--build app dashboard` explicitly.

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

**Built-in job types:** `send_email`, `send_sms`, `webhook`, `generate_pdf`, `compress_image`, `ai_summarize`, `mpesa_stk`, `slack_notify`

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
├── cmd/server/main.go       # Entry point — wires all services
├── dashboard/src/           # React 18 + TypeScript + Tailwind frontend
├── api.go                   # HTTP router + all endpoint handlers
├── deploy.go                # Framework detection + full build/deploy pipeline
├── webhook.go               # GitHub push webhook → auto-deploy jobs
├── dns.go                   # PowerDNS zone/record management + DNS verifier
├── deployment_store.go      # Deployment DB queries
├── github_build.go          # GitHub Actions builder (framework-aware)
├── worker.go                # Worker pool
├── docker-compose.yml       # 5-service stack
└── Dockerfile               # Multi-stage Go + Node build
```

---

## Running Tests

```bash
go test ./... -v
go test -race ./...
```
