# Savannah Cloud — Distributed Task Queue

> **A Siohioma Group Company**
> Background job infrastructure for developers. Push jobs via API, monitor them in real-time, and manage your team — all from one platform.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Prerequisites](#prerequisites)
3. [Environment Variables](#environment-variables)
4. [Running Locally (Docker)](#running-locally-docker)
5. [Health & Status Checks](#health--status-checks)
6. [API Reference](#api-reference)
7. [Dashboard (Frontend)](#dashboard-frontend)
8. [Worker Templates](#worker-templates)
9. [Team & Invitations](#team--invitations)
10. [Deploying to Hetzner VPS](#deploying-to-hetzner-vps)
11. [Running Tests](#running-tests)
12. [Project Structure](#project-structure)

---

## Architecture Overview

```
┌─────────────────────────────────────────────┐
│             Client / Your App               │
│   (API Key or JWT → POST /jobs)             │
└─────────────────────┬───────────────────────┘
                      │
              ┌───────▼────────┐
              │   Go API Server │  :8080
              │  (auth, jobs,   │
              │  team, usage)   │
              └──┬──────────┬──┘
                 │          │
         ┌───────▼──┐  ┌────▼──────┐
         │  Redis   │  │ Postgres  │
         │  Queue   │  │  (jobs,   │
         │          │  │  orgs,    │
         └──────────┘  │  users,   │
                       │  api_keys,│
                       │  invites, │
                       │  job_logs)│
                       └───────────┘
                 │
         ┌───────▼──────┐
         │    Worker    │
         │  (pulls from │
         │  Redis queue)│
         └──────────────┘
                 │  WebSocket events
         ┌───────▼──────────────┐
         │  React Dashboard     │  :5173 (dev) / :3000
         │  (live job feed,     │
         │   templates, team,   │
         │   usage, integrations)│
         └──────────────────────┘
```

**Stack:**
- **Backend:** Go 1.25, `net/http`, `golang-jwt/jwt`, `bcrypt`, `lib/pq`
- **Queue:** Redis (BLPOP-based worker, FIFO with priority)
- **Database:** PostgreSQL 16
- **Frontend:** React 18, Vite, Tailwind CSS, React Router v6
- **Container:** Docker + Docker Compose
- **Reverse proxy (production):** Caddy (auto-HTTPS)

---

## Prerequisites

| Tool | Version |
|---|---|
| Docker Desktop / Docker Engine | 24+ |
| Docker Compose plugin | v2+ |
| Go | 1.25+ (only for local dev without Docker) |
| Node.js | 18+ (only for local dashboard dev) |

---

## Environment Variables

All variables go in a `.env` file at the project root, or are set in `docker-compose.yml`.

| Variable | Required | Description |
|---|---|---|
| `JWT_SECRET` | **Yes** | Secret key for signing JWT tokens. Use a long random string in production. |
| `DATABASE_URL` | Yes (Docker sets it) | PostgreSQL DSN, e.g. `postgres://user:pass@host:5432/db?sslmode=disable` |
| `REDIS_URL` | Yes (Docker sets it) | Redis connection string, e.g. `redis://localhost:6379` |
| `APP_URL` | No | Base URL for invite links. Defaults to `http://localhost:5173` |
| `GITHUB_WEBHOOK_SECRET` | No | HMAC secret for GitHub webhook integration |
| `GITHUB_TOKEN` | No | GitHub personal access token for deployment triggers |

**Generate a secure JWT_SECRET:**
```bash
# Linux / WSL
openssl rand -hex 32

# PowerShell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Max 256 }))
```

---

## Running Locally (Docker)

### First-time setup

```bash
# 1. Clone the repo
git clone https://github.com/Mbuthia71/distributed-task-queue.git
cd distributed-task-queue

# 2. Set your JWT secret (edit docker-compose.yml or create .env)
#    Find the line: JWT_SECRET=changeme-set-JWT_SECRET-in-production
#    Replace with:  JWT_SECRET=your-random-secret-here

# 3. Build and start all services
docker compose up -d --build
```

This starts **4 containers:**
- `distributed-task-queue-app-1` → Go API on port 8080
- `distributed-task-queue-postgres-1` → PostgreSQL
- `distributed-task-queue-redis-1` → Redis
- *(worker runs inside the app container)*

### Subsequent starts (no code changes)

```bash
docker compose up -d
```

### Rebuild after code changes

```bash
docker compose up -d --build
```

### Stop all services

```bash
docker compose down
```

### Stop and wipe all data (fresh start)

```bash
docker compose down -v
```

### View live logs

```bash
# All services
docker compose logs -f

# API only
docker compose logs -f app
```

---

## Health & Status Checks

### API health endpoint

```bash
curl http://localhost:8080/health
# → {"status":"ok"}
```

### Prometheus metrics

```bash
curl http://localhost:8080/metrics
```

Key metrics exposed:
- `jobs_pushed_total` — jobs received by the API
- `jobs_processed_total` — jobs completed by the worker
- `jobs_failed_total` — jobs that exhausted retries
- `job_processing_duration_seconds` — execution time histogram

### Check running containers

```bash
docker compose ps
```

Expected output (all should show `Up` / `healthy`):

```
NAME                                  STATUS
distributed-task-queue-app-1          Up (healthy)
distributed-task-queue-postgres-1     Up (healthy)
distributed-task-queue-redis-1        Up (healthy)
```

### Check Postgres is accepting connections

```bash
docker compose exec postgres psql -U taskqueue -d taskqueue -c "\dt"
```

Expected: lists tables `jobs`, `orgs`, `users`, `api_keys`, `invites`, `job_logs`.

### Check Redis

```bash
docker compose exec redis redis-cli ping
# → PONG
```

---

## API Reference

Base URL: `http://localhost:8080` (or your server IP/domain)

### Authentication

All protected endpoints require one of:
- **JWT:** `Authorization: Bearer <token>`
- **API Key:** `X-API-Key: rtq_...` or `Authorization: Bearer rtq_...`

---

### Auth

#### Register (creates org + first user)
```http
POST /auth/register
Content-Type: application/json

{
  "org_name": "Acme Corp",
  "email": "admin@acme.com",
  "password": "yourpassword"
}
```
Returns `{ token, user, org }`

#### Login
```http
POST /auth/login
Content-Type: application/json

{ "email": "admin@acme.com", "password": "yourpassword" }
```
Returns `{ token, user }`

#### Get current user
```http
GET /auth/me
Authorization: Bearer <token>
```

---

### API Keys

#### List keys
```http
GET /api-keys
Authorization: Bearer <token>
```

#### Create key
```http
POST /api-keys
Authorization: Bearer <token>
Content-Type: application/json

{ "name": "CI pipeline" }
```
Returns `{ key, raw_key }` — **`raw_key` is shown once only.**

#### Delete / Revoke key
```http
DELETE /api-keys/{id}
Authorization: Bearer <token>
```

---

### Jobs

#### Push a job
```http
POST /jobs
X-API-Key: rtq_your_key_here
Content-Type: application/json

{
  "ID":         "unique-job-id",
  "Type":       "send_email",
  "Payload":    { "to": "user@example.com", "subject": "Hello" },
  "MaxRetries": 3
}
```

**Job types (built-in templates):**
`send_email`, `send_whatsapp`, `webhook`, `generate_pdf`, `compress_image`, `ai_summarize`, `mpesa_stk`, `slack_notify`

#### List jobs
```http
GET /jobs
GET /jobs?status=pending
GET /jobs?status=processing
GET /jobs?status=done
GET /jobs?status=failed
Authorization: Bearer <token>
```

#### Get single job
```http
GET /jobs/{id}
Authorization: Bearer <token>
```

#### Get job execution logs
```http
GET /jobs/{id}/logs
Authorization: Bearer <token>
```

---

### Usage / Metrics

```http
GET /usage
Authorization: Bearer <token>
```
Returns `{ total, pending, processing, done, failed, success_rate, jobs_today, jobs_week }`

---

### Team Management

#### List org members
```http
GET /org/members
Authorization: Bearer <token>
```

#### Invite a member (owner only)
```http
POST /org/invite
Authorization: Bearer <token>
Content-Type: application/json

{ "email": "dev@company.com", "role": "member" }
```
Returns `{ invite_url, email, expires_at }` — share the URL with the invitee. Expires in 72 hours.

#### Remove a member (owner only)
```http
DELETE /org/members/{user_id}
Authorization: Bearer <token>
```

---

### Invites (Public)

#### Validate invite token
```http
GET /invite?token=<invite_token>
```

#### Accept invite (set password)
```http
POST /invite/accept
Content-Type: application/json

{ "token": "<invite_token>", "password": "newpassword" }
```
Returns `{ token, user }` — user is now logged in.

---

## Dashboard (Frontend)

### Start the dev server

```bash
cd dashboard
npm install
npm run dev
# Open http://localhost:5173
```

### Pages

| Route | Description |
|---|---|
| `/login` | Sign in / create account |
| `/dashboard` | Live job feed with WebSocket updates. Click any row → job detail |
| `/jobs/:id` | Job detail: timeline, payload, execution logs |
| `/templates` | 8 one-click worker templates. Configure → queue instantly |
| `/usage` | Job stats, success rate, status breakdown, plan quotas |
| `/team` | List members, invite by email, remove members |
| `/api-keys` | Create, list, revoke API keys |
| `/integrations` | Integration catalog (Resend, Twilio, OpenAI, M-Pesa, Slack, etc.) |
| `/health` | Live API health and metrics viewer |
| `/join?token=` | Public invite acceptance page |

### Build for production

```bash
cd dashboard
npm run build
# Output in dashboard/dist/ — serve with any static host (Cloudflare Pages, Nginx, etc.)
```

---

## Worker Templates

Templates are pre-defined job types available from the **Templates** page in the dashboard.
They submit to `POST /jobs` with a typed `Payload`.

| Template | Job Type | Key Payload Fields |
|---|---|---|
| Send Email | `send_email` | `to`, `subject`, `body` |
| WhatsApp | `send_whatsapp` | `to`, `message` |
| Webhook | `webhook` | `url`, `payload` |
| Generate PDF | `generate_pdf` | `template`, `data` |
| Image Compression | `compress_image` | `url`, `width`, `quality` |
| AI Summarizer | `ai_summarize` | `text`, `length` |
| M-Pesa STK Push | `mpesa_stk` | `phone`, `amount`, `ref` |
| Slack Notify | `slack_notify` | `channel`, `text` |

To **actually execute** these job types, implement the handler in `worker.go`:

```go
// worker.go — inside the Process function switch
case "send_email":
    // call Resend/SMTP API here
case "mpesa_stk":
    // call Safaricom Daraja here
```

---

## Team & Invitations

1. Owner goes to `/team` → enters invitee email → clicks **Send invite**
2. A shareable link is generated: `http://your-app/join?token=<token>`
3. Send the link to the colleague (copy button in dashboard)
4. Colleague opens link → sets password → automatically signed in to the org
5. Invite expires after **72 hours** and can only be used once

Roles:
- **owner** — full access, can invite/remove members
- **admin** — (configurable) full access except cannot remove owner
- **member** — read/write jobs and API keys, no team management

---

## Deploying to Hetzner VPS

### Step 1 — Create the server

1. Go to [hetzner.com/cloud](https://hetzner.com/cloud)
2. New Project → **New Server**
   - Location: **Nuremberg** (EU) or **Falkenstein**
   - OS Image: **Ubuntu 24.04**
   - Type: **CX22** (2 vCPU / 4 GB RAM — €3.79/mo)
3. Add your SSH public key
4. Click **Create & Buy Now** → note the public IP

### Step 2 — Bootstrap the server (one command)

```bash
ssh root@YOUR_SERVER_IP

curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/deploy/setup-server.sh | bash
```

This script:
- Installs Docker
- Clones the repo to `/opt/riftcloud`
- Auto-generates a `JWT_SECRET`
- Runs `docker compose up -d --build`
- Prints the API URL when done

### Step 3 — Add SSL with a custom domain (optional but recommended)

Point an `A` DNS record at your server IP, then:

```bash
bash /opt/riftcloud/deploy/setup-ssl.sh api.yourdomain.com
```

This installs Caddy and issues a free Let's Encrypt certificate automatically.
Your API is then live at `https://api.yourdomain.com`.

### Step 4 — Update dashboard to point to production API

```bash
# dashboard/.env.production
VITE_API_BASE=https://api.yourdomain.com
```

Then redeploy the dashboard to Cloudflare Pages (framework: **Vite**).

### Updating the server after code changes

```bash
ssh root@YOUR_SERVER_IP
cd /opt/riftcloud
git pull origin master
docker compose up -d --build
```

---

## Running Tests

```bash
# From the project root (requires Go installed)
go test ./... -v

# Run a specific test
go test -run TestPushJob -v

# With race detector
go test -race ./...
```

Test coverage includes:
- Job push, list, and status update
- Rate limiter
- Auth middleware (JWT + API key)
- Worker retry logic
- Redis store operations

---

## Project Structure

```
distributed-task-queue/
├── cmd/
│   └── server/
│       └── main.go          # Entry point — wires everything together
├── dashboard/
│   ├── public/
│   │   ├── sav.png          # Savannah Cloud logo
│   │   └── fav.png          # Favicon
│   └── src/
│       ├── components/      # Nav, ProtectedRoute, StatusBadge
│       ├── context/         # AuthContext (JWT state)
│       ├── hooks/           # useWebSocket
│       ├── lib/             # api.js (API client)
│       └── pages/           # Dashboard, Templates, Usage, Team,
│                            # Integrations, JobDetail, APIKeys,
│                            # Login, Join, Health, Deployments
├── deploy/
│   ├── setup-server.sh      # Hetzner bootstrap script
│   └── setup-ssl.sh         # Caddy SSL setup
├── api.go                   # HTTP handlers and routing
├── api_test.go              # Integration tests
├── auth.go                  # JWT, bcrypt, API key helpers + models
├── docker-compose.yml       # Local development stack
├── Dockerfile               # Multi-stage Go build
├── job.go                   # Job struct and Status type
├── metrics.go               # Prometheus counters and histograms
├── postgres.go              # PostgreSQL store (JobStore + TenantStore)
├── queue.go                 # Queue interface
├── redis_queue.go           # Redis BLPOP implementation
├── redis_test.go            # Redis store tests
├── store.go                 # In-memory store (testing / dev)
├── tenant.go                # TenantStore interface + auth middleware
└── worker.go                # Background job processor
```

---

## Quick Reference Card

```bash
# Start stack
docker compose up -d --build

# Check health
curl http://localhost:8080/health

# Register
curl -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{"org_name":"My Org","email":"me@example.com","password":"secret123"}'

# Push a job
curl -X POST http://localhost:8080/jobs \
  -H "X-API-Key: rtq_your_key_here" \
  -H "Content-Type: application/json" \
  -d '{"ID":"job-001","Type":"send_email","Payload":{"to":"user@example.com"}}'

# View jobs
curl http://localhost:8080/jobs \
  -H "Authorization: Bearer YOUR_JWT"

# View usage stats
curl http://localhost:8080/usage \
  -H "Authorization: Bearer YOUR_JWT"

# Invite a team member
curl -X POST http://localhost:8080/org/invite \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{"email":"dev@company.com","role":"member"}'

# View Prometheus metrics
curl http://localhost:8080/metrics

# Stop stack
docker compose down

# Fresh restart (wipes all data)
docker compose down -v && docker compose up -d --build
```

---

*Built by Allan Mbuthia — Siohioma Group · Savannah Cloud*
