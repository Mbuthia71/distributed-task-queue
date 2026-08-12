# Savannah Cloud CLI

Command-line interface for managing Savannah Cloud infrastructure and deployments.

## Installation

### From Source

```bash
git clone https://github.com/Mbuthia71/distributed-task-queue.git
cd distributed-task-queue/cmd/cli
go build -o savannah
sudo mv savannah /usr/local/bin/
```

### Verify Installation

```bash
savannah version
```

## Configuration

### Authentication

Login to Savannah Cloud:

```bash
savannah login --email your@email.com --password yourpassword
```

This saves your authentication token to `~/.savannah/token.txt`. You can also set the `SAVANNAH_API_KEY` environment variable instead.

### API Key

Set your API key as an environment variable:

```bash
export SAVANNAH_API_KEY="rtq_your_api_key_here"
```

Or pass it with each command using `--key`:

```bash
savannah sms send --to +254712345678 --message "Hello" --key rtq_your_api_key_here
```

## Commands

### Authentication

#### `login`
Authenticate with Savannah Cloud.

```bash
savannah login --email your@email.com --password yourpassword
```

**Options:**
- `--email` (required) — Email address
- `--password` (required) — Password
- `--url` (optional) — API base URL (default: https://api.savannahcloud.com)

#### `logout`
Log out and clear stored credentials.

```bash
savannah logout
```

#### `whoami`
Show current authenticated user.

```bash
savannah whoami
```

### Deployments

#### `deploy`
Create and trigger deployments.

```bash
# List all deployments
savannah deploy list

# Create a new deployment
savannah deploy create --name myapp --repo owner/repo --branch main

# Trigger a deployment
savannah deploy trigger --id deployment_id

# Delete a deployment
savannah deploy delete --id deployment_id
```

**Subcommands:**

##### `list`
List all deployments.

**Options:**
- `--key` (optional) — API key

##### `create`
Create a new deployment.

**Options:**
- `--name` (required) — Deployment name
- `--repo` (required) — GitHub repo (owner/repo)
- `--branch` (optional, default: main) — Git branch
- `--key` (optional) — API key

##### `trigger`
Trigger a deployment.

**Options:**
- `--id` (required) — Deployment ID
- `--key` (optional) — API key

##### `delete`
Delete a deployment.

**Options:**
- `--id` (required) — Deployment ID
- `--key` (optional) — API key

#### `logs`
View deployment logs.

```bash
savannah logs --id deployment_id
```

**Options:**
- `--id` (required) — Deployment ID
- `--follow` (optional) — Follow logs in real-time (not yet implemented)
- `--key` (optional) — API key

#### `status`
Check deployment status.

```bash
savannah status --id deployment_id
```

**Options:**
- `--id` (required) — Deployment ID
- `--key` (optional) — API key

#### `env`
Manage environment variables for deployments.

```bash
# List environment variables
savannah env list --id deployment_id

# Set an environment variable
savannah env set --id deployment_id --name API_KEY --value secret

# Delete an environment variable
savannah env delete --id deployment_id --name API_KEY
```

**Subcommands:**

##### `list`
List environment variables for a deployment.

**Options:**
- `--id` (required) — Deployment ID
- `--key` (optional) — API key

##### `set`
Set an environment variable.

**Options:**
- `--id` (required) — Deployment ID
- `--name` (required) — Variable name
- `--value` (required) — Variable value
- `--key` (optional) — API key

##### `delete`
Delete an environment variable.

**Options:**
- `--id` (required) — Deployment ID
- `--name` (required) — Variable name
- `--key` (optional) — API key

### Development

#### `init`
Initialize a new Savannah Cloud project.

```bash
savannah init --name myapp --framework vite
```

**Options:**
- `--name` (required) — Project name
- `--framework` (optional, default: vite) — Framework (vite, next, nuxt, tanstack-start, go, python)

This creates:
- `savannah.json` — Project configuration
- `.gitignore` — Git ignore file

#### `dev`
Start local development server.

```bash
savannah dev --port 3000
```

**Options:**
- `--port` (optional, default: 3000) — Port to run on

Automatically detects project type (Node.js, Go, Python) and runs the appropriate dev command.

#### `build`
Build project for deployment.

```bash
savannah build --output dist
```

**Options:**
- `--output` (optional, default: dist) — Output directory

Automatically detects framework from `package.json` and runs the appropriate build command.

### SMS

Send SMS messages:

```bash
# Basic send
savannah sms send --to +254712345678 --message "Hello World"

# With custom sender ID
savannah sms send --to +254712345678 --message "Hello" --from "MyApp"

# With custom API key
savannah sms send --to +254712345678 --message "Hello" --key rtq_xxx
```

**Options:**
- `--to` (required) — Recipient phone number (E.164 format: +254712345678)
- `--message` (required) — Message text
- `--from` (optional) — Sender ID
- `--key` (optional) — API key (defaults to SAVANNAH_API_KEY env var)

### Email

Send emails:

```bash
# Basic send
savannah email send --to user@example.com --subject "Hello" --body "Welcome"

# With HTML
savannah email send --to user@example.com --subject "Hello" --body "Welcome" --html "<h1>Welcome</h1>"

# With custom sender
savannah email send --to user@example.com --subject "Hello" --body "Welcome" --from "noreply@example.com"
```

**Options:**
- `--to` (required) — Recipient email address
- `--subject` (required) — Email subject
- `--body` (required) — Email body (plain text)
- `--html` (optional) — HTML body
- `--from` (optional) — Sender email address
- `--key` (optional) — API key

### DNS Records

Manage DNS records for your domains:

```bash
# List all records for a domain
savannah dns list --domain example.com

# Add an A record
savannah dns add --domain example.com --name www --type A --value 1.2.3.4

# Add an MX record
savannah dns add --domain example.com --name @ --type MX --value "10 mail.example.com."

# Add a TXT record (SPF)
savannah dns add --domain example.com --name @ --type TXT --value "v=spf1 include:savannahcloud.com ~all"

# Delete a record
savannah dns delete --domain example.com --name www --type A
```

**Subcommands:**

#### `list`
List all DNS records for a domain.

**Options:**
- `--domain` (required) — Domain name
- `--key` (optional) — API key

#### `add`
Add a DNS record.

**Options:**
- `--domain` (required) — Domain name
- `--name` (required) — Record name (subdomain or @ for root)
- `--type` (optional, default: A) — Record type (A, AAAA, CNAME, MX, TXT, NS, SRV)
- `--value` (required) — Record value
- `--ttl` (optional, default: 300) — Time to live in seconds
- `--key` (optional) — API key

#### `delete`
Delete a DNS record.

**Options:**
- `--domain` (required) — Domain name
- `--name` (required) — Record name
- `--type` (optional, default: A) — Record type
- `--key` (optional) — API key

### API Keys

Manage your API keys:

```bash
# List all API keys
savannah keys list

# Create a new API key
savannah keys create --name "Production SMS" --scopes "sms"

# Create with multiple scopes
savannah keys create --name "Full Access" --scopes "sms,email,dns"

# Delete an API key
savannah keys delete --id key_id_here
```

**Subcommands:**

#### `list`
List all API keys for your organization.

**Options:**
- `--key` (optional) — API key

#### `create`
Create a new API key.

**Options:**
- `--name` (required) — Key name
- `--scopes` (optional, default: *) — Comma-separated scopes (sms, email, dns, deployments, *)
- `--key` (optional) — API key

#### `delete`
Delete an API key.

**Options:**
- `--id` (required) — Key ID
- `--key` (optional) — API key

### Domains

Manage custom domains:

```bash
# List all domains
savannah domains list

# Add a domain
savannah domains add --hostname example.com

# Add with DNS delegation
savannah domains add --hostname example.com --delegated

# Delete a domain
savannah domains delete --hostname example.com
```

**Subcommands:**

#### `list`
List all custom domains.

**Options:**
- `--key` (optional) — API key

#### `add`
Add a custom domain.

**Options:**
- `--hostname` (required) — Domain hostname
- `--delegated` (optional) — Enable DNS delegation (point nameservers to ns1/ns2.savannahcloud.com)
- `--key` (optional) — API key

#### `delete`
Delete a custom domain.

**Options:**
- `--hostname` (required) — Domain hostname
- `--key` (optional) — API key

## Examples

### Deploy a new project

```bash
# Initialize project
savannah init --name myapp --framework vite

# Login
savannah login --email your@email.com --password yourpassword

# Create deployment
savannah deploy create --name myapp --repo owner/repo --branch main

# Check status
savannah status --id deployment_id

# View logs
savannah logs --id deployment_id
```

### Local development workflow

```bash
# Start dev server
savannah dev --port 3000

# Build for production
savannah build --output dist

# Trigger deployment
savannah deploy trigger --id deployment_id
```

### Send an SMS to multiple recipients

```bash
for phone in +254712345678 +254787654321; do
  savannah sms send --to "$phone" --message "Hello from Savannah Cloud"
done
```

### Set up email domain with DNS records

```bash
# Add domain
savannah domains add --hostname mail.example.com --delegated

# Add SPF record
savannah dns add --domain mail.example.com --name @ --type TXT \
  --value "v=spf1 include:savannahcloud.com ~all"

# Add MX record
savannah dns add --domain mail.example.com --name @ --type MX \
  --value "10 mail.example.com."

# List all records
savannah dns list --domain mail.example.com
```

### Bulk create API keys

```bash
for scope in sms email dns; do
  savannah keys create --name "Key for $scope" --scopes "$scope"
done
```

## Environment Variables

- `SAVANNAH_API_KEY` — Your API key (used if --key is not provided)
- `SAVANNAH_BASE_URL` — API base URL (defaults to https://api.savannahcloud.com)

## Troubleshooting

### "Not logged in"
Run `savannah login` to authenticate, or set the `SAVANNAH_API_KEY` environment variable.

### "API key required"
Make sure you've set the `SAVANNAH_API_KEY` environment variable or passed `--key` with your command.

### "API error: HTTP 401"
Your API key is invalid or expired. Generate a new one in the dashboard.

### "Domain not found"
Make sure the domain exists and is owned by your organization.

### "DNS not delegated"
To manage DNS records, you must enable DNS delegation when adding the domain:
```bash
savannah domains add --hostname example.com --delegated
```

Then point your domain's nameservers to:
- ns1.savannahcloud.com
- ns2.savannahcloud.com

### "Could not detect project type"
Make sure you're in a project directory with one of:
- `package.json` (Node.js)
- `go.mod` (Go)
- `requirements.txt` (Python)

## Getting Help

```bash
savannah help
savannah [command] -h
savannah [command] [subcommand] -h
```

## License

MIT
