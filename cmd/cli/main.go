package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
)

const Version = "1.0.0"

func main() {
	if len(os.Args) < 2 {
		printUsage()
		os.Exit(1)
	}

	command := os.Args[1]
	args := os.Args[2:]

	switch command {
	case "sms":
		handleSMS(args)
	case "email":
		handleEmail(args)
	case "dns":
		handleDNS(args)
	case "keys":
		handleKeys(args)
	case "domains":
		handleDomains(args)
	case "deploy":
		handleDeploy(args)
	case "logs":
		handleLogs(args)
	case "status":
		handleStatus(args)
	case "env":
		handleEnv(args)
	case "login":
		handleLogin(args)
	case "logout":
		handleLogout(args)
	case "whoami":
		handleWhoami(args)
	case "dev":
		handleDev(args)
	case "init":
		handleInit(args)
	case "build":
		handleBuild(args)
	case "version":
		fmt.Printf("Savannah Cloud CLI v%s\n", Version)
	case "help", "-h", "--help":
		printUsage()
	default:
		fmt.Printf("Unknown command: %s\n", command)
		printUsage()
		os.Exit(1)
	}
}

func printUsage() {
	fmt.Println(`
Savannah Cloud CLI - Manage your cloud infrastructure from the command line

Usage:
  savannah [command] [options]

Commands:
  sms       Send SMS messages
  email     Send emails
  dns       Manage DNS records
  keys      Manage API keys
  domains   Manage custom domains
  deploy    Create and trigger deployments
  logs      View deployment logs
  status    Check deployment status
  env       Manage environment variables
  login     Authenticate with Savannah Cloud
  logout    Log out and clear stored credentials
  whoami    Show current authenticated user
  dev       Start local development server
  init      Initialize a new Savannah Cloud project
  build     Build project for deployment
  version   Show version
  help      Show this help message

Examples:
  savannah sms send --to +254712345678 --message "Hello"
  savannah email send --to user@example.com --subject "Test" --body "Hello"
  savannah dns add --domain example.com --name www --type A --value 1.2.3.4
  savannah keys list
  savannah domains list
  savannah deploy create --name myapp --repo owner/repo --branch main
  savannah deploy trigger --id deployment_id
  savannah logs --id deployment_id
  savannah status --id deployment_id
  savannah env set --id deployment_id --name API_KEY --value secret
  savannah login
  savannah whoami
  savannah dev
  savannah init
  savannah build

Use 'savannah [command] -h' for more information about a command.
`)
}

func handleSMS(args []string) {
	fs := flag.NewFlagSet("sms", flag.ExitOnError)
	
	if len(args) == 0 {
		fmt.Println("sms: send SMS messages")
		fmt.Println("\nUsage: savannah sms [subcommand] [options]")
		fmt.Println("\nSubcommands:")
		fmt.Println("  send    Send an SMS message")
		return
	}

	subcommand := args[0]
	switch subcommand {
	case "send":
		sendSMS(args[1:])
	case "-h", "--help":
		fmt.Println("savannah sms send - Send an SMS message")
		fmt.Println("\nUsage: savannah sms send [options]")
		fmt.Println("\nOptions:")
		fmt.Println("  --to string        Recipient phone number (required, E.164 format)")
		fmt.Println("  --message string   Message text (required)")
		fmt.Println("  --from string      Sender ID (optional)")
		fmt.Println("  --key string       API key (or set SAVANNAH_API_KEY env var)")
		fmt.Println("\nExample:")
		fmt.Println("  savannah sms send --to +254712345678 --message 'Hello World'")
	default:
		fmt.Printf("Unknown subcommand: %s\n", subcommand)
	}
}

func sendSMS(args []string) {
	fs := flag.NewFlagSet("send", flag.ExitOnError)
	to := fs.String("to", "", "Recipient phone number")
	message := fs.String("message", "", "Message text")
	from := fs.String("from", "", "Sender ID")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *to == "" || *message == "" {
		fmt.Println("Error: --to and --message are required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	resp, err := client.SendSMS(*to, *message, *from)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ SMS sent to %s\n", *to)
	fmt.Printf("  Status: %s\n", resp.Status)
}

func handleEmail(args []string) {
	fs := flag.NewFlagSet("email", flag.ExitOnError)
	
	if len(args) == 0 {
		fmt.Println("email: send emails")
		fmt.Println("\nUsage: savannah email [subcommand] [options]")
		fmt.Println("\nSubcommands:")
		fmt.Println("  send    Send an email")
		return
	}

	subcommand := args[0]
	switch subcommand {
	case "send":
		sendEmail(args[1:])
	case "-h", "--help":
		fmt.Println("savannah email send - Send an email")
		fmt.Println("\nUsage: savannah email send [options]")
		fmt.Println("\nOptions:")
		fmt.Println("  --to string       Recipient email (required)")
		fmt.Println("  --subject string  Email subject (required)")
		fmt.Println("  --body string     Email body (required)")
		fmt.Println("  --html string     HTML body (optional)")
		fmt.Println("  --from string     Sender email (optional)")
		fmt.Println("  --key string      API key (or set SAVANNAH_API_KEY env var)")
		fmt.Println("\nExample:")
		fmt.Println("  savannah email send --to user@example.com --subject 'Hello' --body 'Welcome'")
	default:
		fmt.Printf("Unknown subcommand: %s\n", subcommand)
	}
}

func sendEmail(args []string) {
	fs := flag.NewFlagSet("send", flag.ExitOnError)
	to := fs.String("to", "", "Recipient email")
	subject := fs.String("subject", "", "Email subject")
	body := fs.String("body", "", "Email body")
	html := fs.String("html", "", "HTML body")
	from := fs.String("from", "", "Sender email")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *to == "" || *subject == "" || *body == "" {
		fmt.Println("Error: --to, --subject, and --body are required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	resp, err := client.SendEmail(*to, *subject, *body, *html, *from)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Email sent to %s\n", *to)
	fmt.Printf("  Status: %s\n", resp.Status)
}

func handleDNS(args []string) {
	if len(args) == 0 {
		fmt.Println("dns: manage DNS records")
		fmt.Println("\nUsage: savannah dns [subcommand] [options]")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list    List DNS records for a domain")
		fmt.Println("  add     Add a DNS record")
		fmt.Println("  delete  Delete a DNS record")
		return
	}

	subcommand := args[0]
	switch subcommand {
	case "list":
		listDNS(args[1:])
	case "add":
		addDNS(args[1:])
	case "delete":
		deleteDNS(args[1:])
	case "-h", "--help":
		fmt.Println("savannah dns - Manage DNS records")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list   - List DNS records")
		fmt.Println("  add    - Add a DNS record")
		fmt.Println("  delete - Delete a DNS record")
		fmt.Println("\nUse 'savannah dns [subcommand] -h' for more info")
	default:
		fmt.Printf("Unknown subcommand: %s\n", subcommand)
	}
}

func listDNS(args []string) {
	fs := flag.NewFlagSet("list", flag.ExitOnError)
	domain := fs.String("domain", "", "Domain name (required)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *domain == "" {
		fmt.Println("Error: --domain is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	records, err := client.ListDNSRecords(*domain)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	if len(records) == 0 {
		fmt.Printf("No DNS records found for %s\n", *domain)
		return
	}

	fmt.Printf("DNS Records for %s:\n\n", *domain)
	fmt.Printf("%-30s %-10s %-10s %-40s\n", "Name", "Type", "TTL", "Content")
	fmt.Println(string(make([]byte, 90)))
	for _, rec := range records {
		for _, r := range rec.Records {
			fmt.Printf("%-30s %-10s %-10d %-40s\n", rec.Name, rec.Type, rec.TTL, r.Content)
		}
	}
}

func addDNS(args []string) {
	fs := flag.NewFlagSet("add", flag.ExitOnError)
	domain := fs.String("domain", "", "Domain name (required)")
	name := fs.String("name", "", "Record name (required)")
	rtype := fs.String("type", "A", "Record type (default: A)")
	value := fs.String("value", "", "Record value (required)")
	ttl := fs.Int("ttl", 300, "TTL in seconds (default: 300)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *domain == "" || *name == "" || *value == "" {
		fmt.Println("Error: --domain, --name, and --value are required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	err := client.AddDNSRecord(*domain, *name, *rtype, *ttl, []string{*value})
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ DNS record added\n")
	fmt.Printf("  Domain: %s\n", *domain)
	fmt.Printf("  Name: %s\n", *name)
	fmt.Printf("  Type: %s\n", *rtype)
	fmt.Printf("  Value: %s\n", *value)
	fmt.Printf("  TTL: %d\n", *ttl)
}

func deleteDNS(args []string) {
	fs := flag.NewFlagSet("delete", flag.ExitOnError)
	domain := fs.String("domain", "", "Domain name (required)")
	name := fs.String("name", "", "Record name (required)")
	rtype := fs.String("type", "A", "Record type (default: A)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *domain == "" || *name == "" {
		fmt.Println("Error: --domain and --name are required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	err := client.DeleteDNSRecord(*domain, *name, *rtype)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ DNS record deleted\n")
	fmt.Printf("  Domain: %s\n", *domain)
	fmt.Printf("  Name: %s\n", *name)
	fmt.Printf("  Type: %s\n", *rtype)
}

func handleKeys(args []string) {
	if len(args) == 0 {
		fmt.Println("keys: manage API keys")
		fmt.Println("\nUsage: savannah keys [subcommand] [options]")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list    List API keys")
		fmt.Println("  create  Create a new API key")
		fmt.Println("  delete  Delete an API key")
		return
	}

	subcommand := args[0]
	switch subcommand {
	case "list":
		listKeys(args[1:])
	case "create":
		createKey(args[1:])
	case "delete":
		deleteKey(args[1:])
	case "-h", "--help":
		fmt.Println("savannah keys - Manage API keys")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list   - List API keys")
		fmt.Println("  create - Create a new API key")
		fmt.Println("  delete - Delete an API key")
		fmt.Println("\nUse 'savannah keys [subcommand] -h' for more info")
	default:
		fmt.Printf("Unknown subcommand: %s\n", subcommand)
	}
}

func listKeys(args []string) {
	fs := flag.NewFlagSet("list", flag.ExitOnError)
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	keys, err := client.ListAPIKeys()
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	if len(keys) == 0 {
		fmt.Println("No API keys found")
		return
	}

	fmt.Println("API Keys:")
	fmt.Printf("%-40s %-20s %-15s\n", "Name", "Prefix", "Status")
	fmt.Println(string(make([]byte, 75)))
	for _, k := range keys {
		status := "Active"
		if !k.IsActive {
			status = "Inactive"
		}
		fmt.Printf("%-40s %-20s %-15s\n", k.Name, k.Prefix, status)
	}
}

func createKey(args []string) {
	fs := flag.NewFlagSet("create", flag.ExitOnError)
	name := fs.String("name", "", "Key name (required)")
	scopes := fs.String("scopes", "*", "Scopes (comma-separated, default: *)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *name == "" {
		fmt.Println("Error: --name is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	newKey, err := client.CreateAPIKey(*name, *scopes)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ API key created\n")
	fmt.Printf("  Name: %s\n", newKey.Name)
	fmt.Printf("  Prefix: %s\n", newKey.Prefix)
	fmt.Printf("  Scopes: %v\n", newKey.Scopes)
	fmt.Printf("\n⚠️  Save this key somewhere safe - it will only be shown once!\n")
}

func deleteKey(args []string) {
	fs := flag.NewFlagSet("delete", flag.ExitOnError)
	id := fs.String("id", "", "Key ID (required)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *id == "" {
		fmt.Println("Error: --id is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	err := client.DeleteAPIKey(*id)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ API key deleted\n")
}

func handleDomains(args []string) {
	if len(args) == 0 {
		fmt.Println("domains: manage custom domains")
		fmt.Println("\nUsage: savannah domains [subcommand] [options]")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list    List custom domains")
		fmt.Println("  add     Add a custom domain")
		fmt.Println("  delete  Delete a custom domain")
		return
	}

	subcommand := args[0]
	switch subcommand {
	case "list":
		listDomains(args[1:])
	case "add":
		addDomain(args[1:])
	case "delete":
		deleteDomain(args[1:])
	case "-h", "--help":
		fmt.Println("savannah domains - Manage custom domains")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list   - List custom domains")
		fmt.Println("  add    - Add a custom domain")
		fmt.Println("  delete - Delete a custom domain")
		fmt.Println("\nUse 'savannah domains [subcommand] -h' for more info")
	default:
		fmt.Printf("Unknown subcommand: %s\n", subcommand)
	}
}

func listDomains(args []string) {
	fs := flag.NewFlagSet("list", flag.ExitOnError)
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	domains, err := client.ListDomains()
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	if len(domains) == 0 {
		fmt.Println("No custom domains found")
		return
	}

	fmt.Println("Custom Domains:")
	fmt.Printf("%-30s %-30s %-12s\n", "Hostname", "Zone", "Delegated")
	fmt.Println(string(make([]byte, 72)))
	for _, d := range domains {
		delegated := "No"
		if d.DNSDelegated {
			delegated = "Yes"
		}
		fmt.Printf("%-30s %-30s %-12s\n", d.Hostname, d.Zone, delegated)
	}
}

func addDomain(args []string) {
	fs := flag.NewFlagSet("add", flag.ExitOnError)
	hostname := fs.String("hostname", "", "Domain hostname (required)")
	delegated := fs.Bool("delegated", false, "Enable DNS delegation")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *hostname == "" {
		fmt.Println("Error: --hostname is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	domain, err := client.AddDomain(*hostname, *delegated)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Domain added\n")
	fmt.Printf("  Hostname: %s\n", domain.Hostname)
	fmt.Printf("  Zone: %s\n", domain.Zone)
	fmt.Printf("  Delegated: %v\n", domain.DNSDelegated)
}

func deleteDomain(args []string) {
	fs := flag.NewFlagSet("delete", flag.ExitOnError)
	hostname := fs.String("hostname", "", "Domain hostname (required)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *hostname == "" {
		fmt.Println("Error: --hostname is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	err := client.DeleteDomain(*hostname)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Domain deleted\n")
}

func handleDeploy(args []string) {
	if len(args) == 0 {
		fmt.Println("deploy: create and trigger deployments")
		fmt.Println("\nUsage: savannah deploy [subcommand] [options]")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list     List all deployments")
		fmt.Println("  create   Create a new deployment")
		fmt.Println("  trigger  Trigger a deployment")
		fmt.Println("  delete   Delete a deployment")
		return
	}

	subcommand := args[0]
	switch subcommand {
	case "list":
		listDeployments(args[1:])
	case "create":
		createDeployment(args[1:])
	case "trigger":
		triggerDeployment(args[1:])
	case "delete":
		deleteDeployment(args[1:])
	case "-h", "--help":
		fmt.Println("savannah deploy - Create and trigger deployments")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list    - List all deployments")
		fmt.Println("  create  - Create a new deployment")
		fmt.Println("  trigger - Trigger a deployment")
		fmt.Println("  delete  - Delete a deployment")
		fmt.Println("\nUse 'savannah deploy [subcommand] -h' for more info")
	default:
		fmt.Printf("Unknown subcommand: %s\n", subcommand)
	}
}

func listDeployments(args []string) {
	fs := flag.NewFlagSet("list", flag.ExitOnError)
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	deployments, err := client.ListDeployments()
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	if len(deployments) == 0 {
		fmt.Println("No deployments found")
		return
	}

	fmt.Println("Deployments:")
	fmt.Printf("%-40s %-30s %-15s %-15s\n", "Name", "Repo", "Status", "URL")
	fmt.Println(string(make([]byte, 100)))
	for _, d := range deployments {
		fmt.Printf("%-40s %-30s %-15s %-15s\n", d.Name, d.Repo, d.Status, d.URL)
	}
}

func createDeployment(args []string) {
	fs := flag.NewFlagSet("create", flag.ExitOnError)
	name := fs.String("name", "", "Deployment name (required)")
	repo := fs.String("repo", "", "GitHub repo (owner/repo, required)")
	branch := fs.String("branch", "main", "Git branch (default: main)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *name == "" || *repo == "" {
		fmt.Println("Error: --name and --repo are required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	resp, err := client.CreateDeployment(*name, *repo, *branch, nil)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Deployment created\n")
	fmt.Printf("  Deployment ID: %s\n", resp.DeploymentID)
	fmt.Printf("  Job ID: %s\n", resp.JobID)
	fmt.Printf("  Status: %s\n", resp.Status)
}

func triggerDeployment(args []string) {
	fs := flag.NewFlagSet("trigger", flag.ExitOnError)
	id := fs.String("id", "", "Deployment ID (required)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *id == "" {
		fmt.Println("Error: --id is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	resp, err := client.TriggerDeployment(*id)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Deployment triggered\n")
	fmt.Printf("  Job ID: %s\n", resp.JobID)
	fmt.Printf("  Status: %s\n", resp.Status)
}

func deleteDeployment(args []string) {
	fs := flag.NewFlagSet("delete", flag.ExitOnError)
	id := fs.String("id", "", "Deployment ID (required)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *id == "" {
		fmt.Println("Error: --id is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	err := client.DeleteDeployment(*id)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Deployment deleted\n")
}

func handleLogs(args []string) {
	fs := flag.NewFlagSet("logs", flag.ExitOnError)
	id := fs.String("id", "", "Deployment ID (required)")
	follow := fs.Bool("follow", false, "Follow logs in real-time")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *id == "" {
		fmt.Println("Error: --id is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	logs, err := client.GetDeploymentLogs(*id)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	if len(logs) == 0 {
		fmt.Println("No logs found")
		return
	}

	for _, log := range logs {
		fmt.Printf("[%s] %s: %s\n", log.Timestamp, log.Level, log.Message)
	}

	if *follow {
		fmt.Println("\n⚠️  Follow mode not yet implemented - showing static logs only")
	}
}

func handleStatus(args []string) {
	fs := flag.NewFlagSet("status", flag.ExitOnError)
	id := fs.String("id", "", "Deployment ID (required)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *id == "" {
		fmt.Println("Error: --id is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	deployment, err := client.GetDeployment(*id)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("Deployment Status:\n")
	fmt.Printf("  ID: %s\n", deployment.ID)
	fmt.Printf("  Name: %s\n", deployment.Name)
	fmt.Printf("  Repo: %s\n", deployment.Repo)
	fmt.Printf("  Branch: %s\n", deployment.Branch)
	fmt.Printf("  Status: %s\n", deployment.Status)
	fmt.Printf("  URL: %s\n", deployment.URL)
	fmt.Printf("  Commit: %s\n", deployment.CommitSHA)
	fmt.Printf("  Created: %s\n", deployment.CreatedAt)
	fmt.Printf("  Updated: %s\n", deployment.UpdatedAt)
}

func handleEnv(args []string) {
	if len(args) == 0 {
		fmt.Println("env: manage environment variables")
		fmt.Println("\nUsage: savannah env [subcommand] [options]")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list    List environment variables")
		fmt.Println("  set     Set an environment variable")
		fmt.Println("  delete  Delete an environment variable")
		return
	}

	subcommand := args[0]
	switch subcommand {
	case "list":
		listEnv(args[1:])
	case "set":
		setEnv(args[1:])
	case "delete":
		deleteEnv(args[1:])
	case "-h", "--help":
		fmt.Println("savannah env - Manage environment variables")
		fmt.Println("\nSubcommands:")
		fmt.Println("  list   - List environment variables")
		fmt.Println("  set    - Set an environment variable")
		fmt.Println("  delete - Delete an environment variable")
		fmt.Println("\nUse 'savannah env [subcommand] -h' for more info")
	default:
		fmt.Printf("Unknown subcommand: %s\n", subcommand)
	}
}

func listEnv(args []string) {
	fs := flag.NewFlagSet("list", flag.ExitOnError)
	id := fs.String("id", "", "Deployment ID (required)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *id == "" {
		fmt.Println("Error: --id is required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	deployment, err := client.GetDeployment(*id)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	if len(deployment.EnvVars) == 0 {
		fmt.Println("No environment variables set")
		return
	}

	fmt.Println("Environment Variables:")
	for k, v := range deployment.EnvVars {
		fmt.Printf("  %s = %s\n", k, v)
	}
}

func setEnv(args []string) {
	fs := flag.NewFlagSet("set", flag.ExitOnError)
	id := fs.String("id", "", "Deployment ID (required)")
	name := fs.String("name", "", "Variable name (required)")
	value := fs.String("value", "", "Variable value (required)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *id == "" || *name == "" || *value == "" {
		fmt.Println("Error: --id, --name, and --value are required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	err := client.SetEnvVar(*id, *name, *value)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Environment variable set\n")
	fmt.Printf("  %s = %s\n", *name, *value)
}

func deleteEnv(args []string) {
	fs := flag.NewFlagSet("delete", flag.ExitOnError)
	id := fs.String("id", "", "Deployment ID (required)")
	name := fs.String("name", "", "Variable name (required)")
	apiKey := fs.String("key", "", "API key")
	fs.Parse(args)

	if *id == "" || *name == "" {
		fmt.Println("Error: --id and --name are required")
		os.Exit(1)
	}

	if *apiKey == "" {
		*apiKey = os.Getenv("SAVANNAH_API_KEY")
	}
	if *apiKey == "" {
		fmt.Println("Error: API key required (set SAVANNAH_API_KEY or use --key)")
		os.Exit(1)
	}

	client := NewClient("https://api.savannahcloud.com", *apiKey)
	err := client.DeleteEnvVar(*id, *name)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Environment variable deleted\n")
	fmt.Printf("  %s\n", *name)
}

const configDir = ".savannah"
const tokenFile = "token.txt"

func getConfigPath() string {
	homeDir, _ := os.UserHomeDir()
	return filepath.Join(homeDir, configDir, tokenFile)
}

func saveToken(token string) error {
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return err
	}
	configPath := filepath.Join(homeDir, configDir)
	if err := os.MkdirAll(configPath, 0700); err != nil {
		return err
	}
	tokenPath := filepath.Join(configPath, tokenFile)
	return os.WriteFile(tokenPath, []byte(token), 0600)
}

func loadToken() (string, error) {
	tokenPath := getConfigPath()
	data, err := os.ReadFile(tokenPath)
	if err != nil {
		return "", err
	}
	return string(data), nil
}

func clearToken() error {
	tokenPath := getConfigPath()
	return os.Remove(tokenPath)
}

func handleLogin(args []string) {
	fs := flag.NewFlagSet("login", flag.ExitOnError)
	email := fs.String("email", "", "Email address (required)")
	password := fs.String("password", "", "Password (required)")
	baseURL := fs.String("url", "https://api.savannahcloud.com", "API base URL")
	fs.Parse(args)

	if *email == "" || *password == "" {
		fmt.Println("Error: --email and --password are required")
		os.Exit(1)
	}

	client := NewClient(*baseURL, "")
	resp, err := client.Login(*email, *password)
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	if err := saveToken(resp.Token); err != nil {
		fmt.Printf("Error saving token: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Logged in as %s (%s)\n", resp.User.Name, resp.User.Email)
	fmt.Printf("  Token saved to %s\n", getConfigPath())
}

func handleLogout(args []string) {
	if err := clearToken(); err != nil {
		if os.IsNotExist(err) {
			fmt.Println("No active session found")
			return
		}
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Println("✓ Logged out successfully")
}

func handleWhoami(args []string) {
	fs := flag.NewFlagSet("whoami", flag.ExitOnError)
	baseURL := fs.String("url", "https://api.savannahcloud.com", "API base URL")
	fs.Parse(args)

	token, err := loadToken()
	if err != nil {
		fmt.Println("Not logged in. Run 'savannah login' first")
		os.Exit(1)
	}

	client := NewClient(*baseURL, token)
	user, err := client.GetCurrentUser()
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("Current user:\n")
	fmt.Printf("  ID: %s\n", user.ID)
	fmt.Printf("  Name: %s\n", user.Name)
	fmt.Printf("  Email: %s\n", user.Email)
}

func handleDev(args []string) {
	fs := flag.NewFlagSet("dev", flag.ExitOnError)
	port := fs.String("port", "3000", "Port to run on")
	fs.Parse(args)

	// Detect framework and run appropriate dev command
	if _, err := os.Stat("package.json"); err == nil {
		// Node.js project
		fmt.Println("Detected Node.js project")
		fmt.Printf("Starting dev server on port %s...\n", *port)
		cmd := exec.Command("npm", "run", "dev")
		cmd.Stdout = os.Stdout
		cmd.Stderr = os.Stderr
		cmd.Env = append(os.Environ(), "PORT="+*port)
		if err := cmd.Run(); err != nil {
			fmt.Printf("Error: %v\n", err)
			os.Exit(1)
		}
	} else if _, err := os.Stat("go.mod"); err == nil {
		// Go project
		fmt.Println("Detected Go project")
		fmt.Printf("Starting dev server on port %s...\n", *port)
		cmd := exec.Command("go", "run", ".")
		cmd.Stdout = os.Stdout
		cmd.Stderr = os.Stderr
		cmd.Env = append(os.Environ(), "PORT="+*port)
		if err := cmd.Run(); err != nil {
			fmt.Printf("Error: %v\n", err)
			os.Exit(1)
		}
	} else if _, err := os.Stat("requirements.txt"); err == nil {
		// Python project
		fmt.Println("Detected Python project")
		fmt.Printf("Starting dev server on port %s...\n", *port)
		cmd := exec.Command("python", "app.py")
		cmd.Stdout = os.Stdout
		cmd.Stderr = os.Stderr
		cmd.Env = append(os.Environ(), "PORT="+*port)
		if err := cmd.Run(); err != nil {
			fmt.Printf("Error: %v\n", err)
			os.Exit(1)
		}
	} else {
		fmt.Println("Error: Could not detect project type")
		fmt.Println("Supported: Node.js (package.json), Go (go.mod), Python (requirements.txt)")
		os.Exit(1)
	}
}

func handleInit(args []string) {
	fs := flag.NewFlagSet("init", flag.ExitOnError)
	name := fs.String("name", "", "Project name (required)")
	framework := fs.String("framework", "vite", "Framework (vite, next, nuxt, tanstack-start, go, python)")
	fs.Parse(args)

	if *name == "" {
		fmt.Println("Error: --name is required")
		os.Exit(1)
	}

	fmt.Printf("Initializing Savannah Cloud project: %s\n", *name)
	fmt.Printf("Framework: %s\n", *framework)

	// Create savannah.json config
	config := map[string]interface{}{
		"name":      *name,
		"framework": *framework,
		"version":   "1.0.0",
	}

	configData, err := json.MarshalIndent(config, "", "  ")
	if err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	if err := os.WriteFile("savannah.json", configData, 0644); err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Created savannah.json\n")

	// Create .gitignore
	gitignore := `node_modules/
.env
dist/
build/
.output/
.DS_Store
*.log
`
	if err := os.WriteFile(".gitignore", []byte(gitignore), 0644); err != nil {
		fmt.Printf("Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("✓ Created .gitignore\n")
	fmt.Printf("\nProject initialized! Next steps:\n")
	fmt.Printf("  1. Run 'savannah login' to authenticate\n")
	fmt.Printf("  2. Run 'savannah deploy create --name %s --repo owner/repo --branch main'\n", *name)
}

func handleBuild(args []string) {
	fs := flag.NewFlagSet("build", flag.ExitOnError)
	output := fs.String("output", "dist", "Output directory")
	fs.Parse(args)

	// Detect framework and run appropriate build command
	if _, err := os.Stat("package.json"); err == nil {
		// Node.js project - detect framework from package.json
		fmt.Println("Detected Node.js project")
		
		// Read package.json to detect framework
		packageData, err := os.ReadFile("package.json")
		if err != nil {
			fmt.Printf("Error reading package.json: %v\n", err)
			os.Exit(1)
		}
		
		var pkg struct {
			Scripts struct {
				Build string `json:"build"`
			} `json:"scripts"`
			Dependencies map[string]string `json:"dependencies"`
			DevDependencies map[string]string `json:"devDependencies"`
		}
		if err := json.Unmarshal(packageData, &pkg); err != nil {
			fmt.Printf("Error parsing package.json: %v\n", err)
			os.Exit(1)
		}
		
		// Detect framework
		framework := "vite"
		if _, ok := pkg.DevDependencies["@tanstack/start"]; ok {
			framework = "tanstack-start"
		} else if _, ok := pkg.DevDependencies["next"]; ok {
			framework = "next"
		} else if _, ok := pkg.DevDependencies["nuxt"]; ok {
			framework = "nuxt"
		} else if _, ok := pkg.DevDependencies["@sveltejs/kit"]; ok {
			framework = "sveltekit"
		} else if _, ok := pkg.DevDependencies["@remix-run/dev"]; ok {
			framework = "remix"
		} else if _, ok := pkg.DevDependencies["astro"]; ok {
			framework = "astro"
		}
		
		fmt.Printf("Detected framework: %s\n", framework)
		fmt.Printf("Building to %s...\n", *output)
		
		// Set environment for build
		buildEnv := append(os.Environ(), "NODE_ENV=production")
		
		// Run build command
		var buildCmd *exec.Cmd
		switch framework {
		case "tanstack-start":
			buildCmd = exec.Command("npm", "run", "build")
		case "next":
			buildCmd = exec.Command("npm", "run", "build")
		case "nuxt":
			buildCmd = exec.Command("npm", "run", "build")
		case "sveltekit":
			buildCmd = exec.Command("npm", "run", "build")
		case "remix":
			buildCmd = exec.Command("npm", "run", "build")
		case "astro":
			buildCmd = exec.Command("npm", "run", "build")
		default:
			buildCmd = exec.Command("npm", "run", "build")
		}
		
		buildCmd.Stdout = os.Stdout
		buildCmd.Stderr = os.Stderr
		buildCmd.Env = buildEnv
		
		if err := buildCmd.Run(); err != nil {
			fmt.Printf("Error: %v\n", err)
			os.Exit(1)
		}
		
		fmt.Printf("✓ Build completed successfully\n")
		
	} else if _, err := os.Stat("go.mod"); err == nil {
		// Go project
		fmt.Println("Detected Go project")
		fmt.Printf("Building...\n")
		
		cmd := exec.Command("go", "build", "-o", *output)
		cmd.Stdout = os.Stdout
		cmd.Stderr = os.Stderr
		
		if err := cmd.Run(); err != nil {
			fmt.Printf("Error: %v\n", err)
			os.Exit(1)
		}
		
		fmt.Printf("✓ Build completed successfully\n")
		
	} else if _, err := os.Stat("requirements.txt"); err == nil {
		// Python project
		fmt.Println("Detected Python project")
		fmt.Printf("Building...\n")
		
		cmd := exec.Command("python", "-m", "pip", "install", "-r", "requirements.txt", "-t", *output)
		cmd.Stdout = os.Stdout
		cmd.Stderr = os.Stderr
		
		if err := cmd.Run(); err != nil {
			fmt.Printf("Error: %v\n", err)
			os.Exit(1)
		}
		
		fmt.Printf("✓ Build completed successfully\n")
		
	} else {
		fmt.Println("Error: Could not detect project type")
		fmt.Println("Supported: Node.js (package.json), Go (go.mod), Python (requirements.txt)")
		os.Exit(1)
	}
}
