# Savannah Cloud Console Engine

Interactive REPL console for managing Savannah Cloud infrastructure with a custom DSL (Domain-Specific Language).

## Features

✨ **Interactive Shell** — `savannah>` prompt with command history
🎯 **Natural Language DSL** — Write commands in plain English
📊 **Real-time Output** — Tables, JSON, and formatted text responses
💾 **Command History** — Access previous commands with `!!` or `!N`
🔧 **Batch Operations** — Run multiple commands from scripts
🎨 **Beautiful Output** — Progress bars, spinners, and formatted tables

## Installation

### Build from Source

```bash
cd cmd/console
go build -o savannah-console
```

### Install System-wide

```bash
sudo mv savannah-console /usr/local/bin/savannah
savannah --version
```

## Quick Start

### 1. Set Your API Key

```bash
export SAVANNAH_API_KEY="rtq_your_key_here"
```

### 2. Start the Console

```bash
savannah-console
```

You should see:

```
╔════════════════════════════════════════════════════════════════╗
║     Welcome to Savannah Cloud Console v1.0.0                  ║
║     Type 'help' for commands or 'exit' to quit                ║
╚════════════════════════════════════════════════════════════════╝

savannah>
```

### 3. Try a Command

```
savannah> send sms to +254712345678 message "Hello from Console!"
✓ SMS sent to +254712345678
  status: sent
  message: Hello from Console!
```

## Command Syntax

### Send SMS

```
send sms to <phone> message "<text>" [from "<id>"]
```

**Examples:**
```
savannah> send sms to +254712345678 message "Hello"
savannah> send sms to +254712345678 message "Alert!" from "MyApp"
```

### Send Email

```
send email to <email> subject "<subject>" body "<body>" [from "<sender>"]
```

**Examples:**
```
savannah> send email to user@example.com subject "Welcome" body "Hello there!"
savannah> send email to user@example.com subject "Test" body "Testing" from "noreply@example.com"
```

### DNS Records

#### List Records

```
list dns records for <domain>
```

**Example:**
```
savannah> list dns records for example.com
DNS Records for example.com:
  name: example.com.
  type: A
  ttl: 3600
  records: [1.2.3.4]
```

#### Add Record

```
add dns record to <domain> name <name> type <type> value "<value>" [ttl <ttl>]
```

**Examples:**
```
savannah> add dns record to example.com name www type A value "1.2.3.4"
savannah> add dns record to example.com name @ type MX value "10 mail.example.com." ttl 3600
savannah> add dns record to example.com name @ type TXT value "v=spf1 include:savannahcloud.com ~all"
```

#### Delete Record

```
delete dns record from <domain> name <name> type <type>
```

**Example:**
```
savannah> delete dns record from example.com name www type A
```

### API Keys

#### List Keys

```
list api keys [scope <scope>]
```

**Examples:**
```
savannah> list api keys
savannah> list api keys scope sms
```

#### Create Key

```
create api key name "<name>" [scopes "<scope1>,<scope2>"]
```

**Examples:**
```
savannah> create api key name "Production SMS" scopes "sms"
savannah> create api key name "Full Access" scopes "sms,email,dns"
```

#### Delete Key

```
delete api key <id>
```

**Example:**
```
savannah> delete api key key_abc123xyz
```

### Domains

#### List Domains

```
list domains
```

#### Add Domain

```
add domain <hostname> [delegated]
```

**Examples:**
```
savannah> add domain example.com
savannah> add domain example.com delegated
```

#### Delete Domain

```
delete domain <hostname>
```

**Example:**
```
savannah> delete domain example.com
```

## Special Commands

| Command | Description |
|---------|-------------|
| `help` | Show all available commands |
| `version` | Show console version |
| `exit` / `quit` | Exit the console |
| `!!` | Repeat last command |
| `!history` / `!h` | Show command history |
| `!N` | Execute Nth command from history |

## Script Mode

Run commands from a file:

```bash
savannah-console script.savannah
```

**Example script.savannah:**
```
# Create a domain
add domain mail.example.com delegated

# Add DNS records
add dns record to mail.example.com name @ type A value "178.105.152.34"
add dns record to mail.example.com name @ type MX value "10 mail.example.com."
add dns record to mail.example.com name @ type TXT value "v=spf1 include:savannahcloud.com ~all"

# Create API keys
create api key name "Email Service" scopes "email"
create api key name "SMS Service" scopes "sms"

# List what we created
list domains
list api keys
```

Run it:
```bash
savannah-console script.savannah
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `SAVANNAH_API_KEY` | Your API key (required) | — |
| `SAVANNAH_BASE_URL` | API base URL | `https://api.savannahcloud.com` |

## Examples

### Send bulk SMS

```bash
cat > bulk_sms.savannah << 'EOF'
send sms to +254712345678 message "Message 1"
send sms to +254787654321 message "Message 2"
send sms to +254798765432 message "Message 3"
EOF

savannah-console bulk_sms.savannah
```

### Set up email domain

```
savannah> add domain mail.example.com delegated
savannah> add dns record to mail.example.com name @ type A value "178.105.152.34"
savannah> add dns record to mail.example.com name @ type MX value "10 mail.example.com."
savannah> add dns record to mail.example.com name @ type TXT value "v=spf1 include:savannahcloud.com ~all"
savannah> create api key name "Email" scopes "email"
```

### Create multiple API keys

```
savannah> create api key name "SMS Only" scopes "sms"
savannah> create api key name "Email Only" scopes "email"
savannah> create api key name "DNS Only" scopes "dns"
savannah> create api key name "Full Access" scopes "sms,email,dns,deployments"
savannah> list api keys
```

## Troubleshooting

### "API key required"

Make sure you've set the `SAVANNAH_API_KEY` environment variable:

```bash
export SAVANNAH_API_KEY="rtq_your_key_here"
savannah-console
```

### "Unknown command"

Check the syntax with `help`:

```
savannah> help
```

### "Domain not found"

Make sure the domain exists and is owned by your organization. List domains:

```
savannah> list domains
```

## Architecture

The console engine consists of:

- **Parser** (`parser.go`) — Converts natural language to structured commands
- **Console** (`console.go`) — Executes commands and formats output
- **API Client** (`api_client.go`) — Communicates with Savannah Cloud API
- **History** (`history.go`) — Manages command history
- **Main** (`main.go`) — REPL loop and script execution

## Performance

- **Command Parsing:** < 1ms
- **API Calls:** Depends on network (typically 100-500ms)
- **Output Formatting:** < 10ms

## Future Enhancements

- [ ] Auto-completion for commands and domains
- [ ] Colored output with syntax highlighting
- [ ] Progress bars for long operations
- [ ] Variable storage (`$var = value`)
- [ ] Command aliases (`alias sms = send sms`)
- [ ] Piping between commands (`list domains | grep example`)
- [ ] Scheduled commands (`every 5m send sms...`)
- [ ] Webhooks and event listeners

## License

MIT
