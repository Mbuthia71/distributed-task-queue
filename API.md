# Savannah Cloud API Documentation

## Base URL
```
https://api.savannahcloud.com
```

## Authentication

### JWT Authentication
Most endpoints require JWT authentication. Include the JWT in the `Authorization` header:
```
Authorization: Bearer <your-jwt-token>
```

### API Key Authentication
For programmatic access, use an API key with the appropriate scope:
```
Authorization: Bearer rtq_<your-api-key>
```

API keys can be scoped to specific services:
- `*` - Full access (admin)
- `email` - Email sending only
- `sms` - SMS sending only
- `maps` - Mapbox proxy only
- `deployments` - Deployment management only

---

## Deployments

### List Deployments
```
GET /deployments
```
**Auth:** Session or JWT

**Response:**
```json
[
  {
    "id": "dep_abc123",
    "name": "my-app",
    "repo": "owner/repo",
    "branch": "main",
    "slug": "my-app",
    "status": "live",
    "url": "https://my-app.savannahcloud.com",
    "commit_sha": "abc123def",
    "created_at": "2024-01-01T00:00:00Z"
  }
]
```

### Create Deployment
```
POST /deployments
```
**Auth:** Session or JWT

**Request Body:**
```json
{
  "repo": "owner/repo",
  "branch": "main",
  "name": "my-app",
  "slug": "my-app",
  "framework": "vite",
  "build_command": "npm run build",
  "output_dir": "dist"
}
```

**Response:**
```json
{
  "id": "dep_abc123",
  "name": "my-app",
  "status": "queued"
}
```

### Get Deployment
```
GET /deployments/{id}
```
**Auth:** Session or JWT

### Delete Deployment
```
DELETE /deployments/{id}
```
**Auth:** Session or JWT

### Get Deployment Logs
```
GET /deployments/{id}/logs
```
**Auth:** Session or JWT

**Response:** Plain text log output

### Stream Deployment Logs (SSE)
```
GET /deployments/{id}/logs/stream
```
**Auth:** Session or JWT

Returns Server-Sent Events stream with real-time log output.

### Environment Variables
```
GET /deployments/{id}/env-vars
PUT /deployments/{id}/env-vars
```
**Auth:** Session or JWT

**Request Body (PUT):**
```json
{
  "API_KEY": "secret",
  "DATABASE_URL": "postgres://..."
}
```

### Custom Domains
```
POST /deployments/{id}/domain
GET /deployments/{id}/domain
DELETE /deployments/{id}/domain
POST /deployments/{id}/domain/verify
```
**Auth:** Session or JWT

**Request Body (POST):**
```json
{
  "domain": "example.com"
}
```

### Rollback Deployment
```
POST /deployments/{id}/rollback
```
**Auth:** Session or JWT

Rolls back to the previous successful deployment.

---

## API Keys

### List API Keys
```
GET /api-keys
```
**Auth:** Session or JWT

### Create API Key
```
POST /api-keys
```
**Auth:** Session or JWT

**Request Body:**
```json
{
  "name": "Production Deploy Hook",
  "scopes": ["deployments"]
}
```

**Response:**
```json
{
  "key": {
    "id": "k_xyz789",
    "name": "Production Deploy Hook",
    "prefix": "rtq_live_...",
    "scopes": ["deployments"]
  },
  "raw_key": "rtq_live_abc123..."
}
```

**Note:** The `raw_key` is only shown once. Save it securely.

### Delete API Key
```
DELETE /api-keys/{id}
```
**Auth:** Session or JWT

---

## SMS

### Send SMS
```
POST /sms/send
```
**Auth:** API key with `sms` scope or JWT

**Request Body:**
```json
{
  "to": "+254700000000",
  "message": "Your verification code is 123456"
}
```

**Response:**
```json
{
  "success": true,
  "message_id": "msg_abc123",
  "cost": 1
}
```

---

## Email

### Send Email
```
POST /email/send
```
**Auth:** API key with `email` scope or JWT

**Request Body:**
```json
{
  "to": "user@example.com",
  "subject": "Welcome",
  "html": "<h1>Welcome!</h1>",
  "text": "Welcome!"
}
```

**Response:**
```json
{
  "success": true,
  "message_id": "msg_abc123"
}
```

---

## Maps (Mapbox Proxy)

### Mapbox Tiles
```
GET /v1/maps/{style}/{z}/{x}/{y}{@2x}
```
**Auth:** API key with `maps` scope or JWT

Proxies requests to Mapbox API with platform credentials.

---

## DNS / Domains

### Get Nameservers
```
GET /dns/nameservers
```
**Auth:** Public

**Response:**
```json
{
  "ns1": "ns1.savannahcloud.com",
  "ns2": "ns2.savannahcloud.com"
}
```

### List DNS Zones
```
GET /dns/zones
```
**Auth:** Session or JWT

### Create DNS Zone
```
POST /dns/zones
```
**Auth:** Session or JWT

**Request Body:**
```json
{
  "hostname": "example.com"
}
```

### List DNS Records
```
GET /dns/zones/{hostname}/records
```
**Auth:** Session or JWT

### Create/Update DNS Record
```
POST /dns/zones/{hostname}/records
```
**Auth:** Session or JWT

**Request Body:**
```json
{
  "name": "www",
  "type": "A",
  "ttl": 300,
  "content": ["178.105.152.34"]
}
```

### Delete DNS Record
```
DELETE /dns/zones/{hostname}/records
```
**Auth:** Session or JWT

---

## Billing

### Get Billing Plans
```
GET /billing/plans
```
**Auth:** Public

### Get Subscription
```
GET /billing/subscription
```
**Auth:** Session or JWT

### Initialize Billing
```
POST /billing/initialize
```
**Auth:** Session or JWT

Initiates Paystack checkout for subscription payment.

### Get Transactions
```
GET /billing/transactions
```
**Auth:** Session or JWT

---

## MCP Server

### Execute MCP Command
```
POST /mcp
```
**Auth:** API key or JWT

### MCP SSE Stream
```
GET /mcp/sse
```
**Auth:** API key or JWT

Returns Server-Sent Events stream for MCP responses.

---

## Console API (Frontend)

The following endpoints are specifically for the Savannah Cloud console UI:

### Dashboard
```
GET /dashboard
GET /pipelines
GET /workflows
GET /domains
GET /infrastructure
GET /monitoring
GET /approvals
GET /console/deployments
```

These return display-ready, camelCase payloads for the console UI.

---

## Status & Health

### Health Check
```
GET /health
```
**Auth:** Public

### System Status
```
GET /status
```
**Auth:** Public

### Metrics (Prometheus)
```
GET /metrics
```
**Auth:** Public

Returns Prometheus metrics for monitoring.

---

## Error Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `429` - Rate Limited
- `500` - Internal Server Error

---

## Rate Limiting

API requests are rate limited to 100 requests per minute per organization by default.

---

## Webhooks

### GitHub Webhook
```
POST /webhooks/github
```
**Auth:** GitHub webhook secret

Triggers automatic deployments on push events when a GitHub repo is connected.

---

## Support

### Create Support Ticket
```
POST /support/tickets
```
**Auth:** Session or JWT

### List Support Tickets
```
GET /support/tickets
```
**Auth:** Session or JWT

### Get Support Ticket
```
GET /support/tickets/{id}
```
**Auth:** Session or JWT

### Add Message to Ticket
```
POST /support/tickets/{id}/messages
```
**Auth:** Session or JWT
