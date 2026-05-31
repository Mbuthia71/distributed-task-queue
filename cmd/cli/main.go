package main

import (
	"flag"
	"fmt"
	"os"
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
  version   Show version
  help      Show this help message

Examples:
  savannah sms send --to +254712345678 --message "Hello"
  savannah email send --to user@example.com --subject "Test" --body "Hello"
  savannah dns add --domain example.com --name www --type A --value 1.2.3.4
  savannah keys list
  savannah domains list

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
