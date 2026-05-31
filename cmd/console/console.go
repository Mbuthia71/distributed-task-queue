package main

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
)

type Console struct {
	client *APIClient
	config *Config
}

type Config struct {
	APIKey  string
	BaseURL string
}

type Result struct {
	Success bool
	Message string
	Data    interface{}
	Format  string // "json", "table", "text"
}

func NewConsole() *Console {
	apiKey := os.Getenv("SAVANNAH_API_KEY")
	if apiKey == "" {
		fmt.Println("Warning: SAVANNAH_API_KEY not set. Some commands may fail.")
	}

	baseURL := os.Getenv("SAVANNAH_BASE_URL")
	if baseURL == "" {
		baseURL = "https://api.savannahcloud.com"
	}

	return &Console{
		client: NewAPIClient(baseURL, apiKey),
		config: &Config{
			APIKey:  apiKey,
			BaseURL: baseURL,
		},
	}
}

func (c *Console) Execute(cmd *Command) (*Result, error) {
	switch cmd.Type {
	case CmdSendSMS:
		return c.executeSendSMS(cmd)
	case CmdSendEmail:
		return c.executeSendEmail(cmd)
	case CmdListDNS:
		return c.executeListDNS(cmd)
	case CmdAddDNS:
		return c.executeAddDNS(cmd)
	case CmdDeleteDNS:
		return c.executeDeleteDNS(cmd)
	case CmdListKeys:
		return c.executeListKeys(cmd)
	case CmdCreateKey:
		return c.executeCreateKey(cmd)
	case CmdDeleteKey:
		return c.executeDeleteKey(cmd)
	case CmdListDomains:
		return c.executeListDomains(cmd)
	case CmdAddDomain:
		return c.executeAddDomain(cmd)
	case CmdDeleteDomain:
		return c.executeDeleteDomain(cmd)
	default:
		return nil, fmt.Errorf("unknown command type: %v", cmd.Type)
	}
}

func (c *Console) executeSendSMS(cmd *Command) (*Result, error) {
	to := cmd.Params["to"]
	message := cmd.Params["message"]
	from := cmd.Params["from"]

	resp, err := c.client.SendSMS(to, message, from)
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: fmt.Sprintf("✓ SMS sent to %s", to),
		Data: map[string]interface{}{
			"to":      to,
			"from":    from,
			"status":  resp.Status,
			"message": message,
		},
		Format: "text",
	}, nil
}

func (c *Console) executeSendEmail(cmd *Command) (*Result, error) {
	to := cmd.Params["to"]
	subject := cmd.Params["subject"]
	body := cmd.Params["body"]
	from := cmd.Params["from"]

	resp, err := c.client.SendEmail(to, subject, body, "", from)
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: fmt.Sprintf("✓ Email sent to %s", to),
		Data: map[string]interface{}{
			"to":      to,
			"from":    from,
			"subject": subject,
			"status":  resp.Status,
		},
		Format: "text",
	}, nil
}

func (c *Console) executeListDNS(cmd *Command) (*Result, error) {
	domain := cmd.Params["domain"]

	records, err := c.client.ListDNSRecords(domain)
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: fmt.Sprintf("DNS Records for %s:", domain),
		Data:    records,
		Format:  "table",
	}, nil
}

func (c *Console) executeAddDNS(cmd *Command) (*Result, error) {
	domain := cmd.Params["domain"]
	name := cmd.Params["name"]
	rtype := cmd.Params["type"]
	value := cmd.Params["value"]
	ttl := cmd.Params["ttl"]

	var ttlInt int
	fmt.Sscanf(ttl, "%d", &ttlInt)

	err := c.client.AddDNSRecord(domain, name, rtype, ttlInt, []string{value})
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: "✓ DNS record added",
		Data: map[string]interface{}{
			"domain": domain,
			"name":   name,
			"type":   rtype,
			"value":  value,
			"ttl":    ttlInt,
		},
		Format: "text",
	}, nil
}

func (c *Console) executeDeleteDNS(cmd *Command) (*Result, error) {
	domain := cmd.Params["domain"]
	name := cmd.Params["name"]
	rtype := cmd.Params["type"]

	err := c.client.DeleteDNSRecord(domain, name, rtype)
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: "✓ DNS record deleted",
		Data: map[string]interface{}{
			"domain": domain,
			"name":   name,
			"type":   rtype,
		},
		Format: "text",
	}, nil
}

func (c *Console) executeListKeys(cmd *Command) (*Result, error) {
	scope := cmd.Params["scope"]

	keys, err := c.client.ListAPIKeys()
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	// Filter by scope if provided
	if scope != "" && scope != "*" {
		var filtered []interface{}
		for _, k := range keys {
			// Simple scope filtering (would need proper implementation)
			filtered = append(filtered, k)
		}
		keys = filtered
	}

	return &Result{
		Success: true,
		Message: "API Keys:",
		Data:    keys,
		Format:  "table",
	}, nil
}

func (c *Console) executeCreateKey(cmd *Command) (*Result, error) {
	name := cmd.Params["name"]
	scopes := cmd.Params["scopes"]

	resp, err := c.client.CreateAPIKey(name, scopes)
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: "✓ API key created",
		Data: map[string]interface{}{
			"name":   resp.Key.Name,
			"prefix": resp.Key.Prefix,
			"scopes": resp.Key.Scopes,
			"raw":    resp.RawKey,
		},
		Format: "text",
	}, nil
}

func (c *Console) executeDeleteKey(cmd *Command) (*Result, error) {
	id := cmd.Params["id"]

	err := c.client.DeleteAPIKey(id)
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: "✓ API key deleted",
		Data: map[string]interface{}{
			"id": id,
		},
		Format: "text",
	}, nil
}

func (c *Console) executeListDomains(cmd *Command) (*Result, error) {
	domains, err := c.client.ListDomains()
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: "Custom Domains:",
		Data:    domains,
		Format:  "table",
	}, nil
}

func (c *Console) executeAddDomain(cmd *Command) (*Result, error) {
	hostname := cmd.Params["hostname"]
	delegated := cmd.Params["delegated"] == "true"

	domain, err := c.client.AddDomain(hostname, delegated)
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: "✓ Domain added",
		Data: map[string]interface{}{
			"hostname":  domain.Hostname,
			"zone":      domain.Zone,
			"delegated": domain.DNSDelegated,
		},
		Format: "text",
	}, nil
}

func (c *Console) executeDeleteDomain(cmd *Command) (*Result, error) {
	hostname := cmd.Params["hostname"]

	err := c.client.DeleteDomain(hostname)
	if err != nil {
		return &Result{Success: false, Message: err.Error()}, nil
	}

	return &Result{
		Success: true,
		Message: "✓ Domain deleted",
		Data: map[string]interface{}{
			"hostname": hostname,
		},
		Format: "text",
	}, nil
}

func (r *Result) Print() {
	if !r.Success {
		fmt.Printf("✗ %s\n", r.Message)
		return
	}

	fmt.Printf("%s\n", r.Message)

	switch r.Format {
	case "json":
		data, _ := json.MarshalIndent(r.Data, "", "  ")
		fmt.Println(string(data))
	case "table":
		r.printTable()
	case "text":
		r.printText()
	}
	fmt.Println()
}

func (r *Result) printText() {
	if data, ok := r.Data.(map[string]interface{}); ok {
		for k, v := range data {
			if v != "" && v != nil {
				fmt.Printf("  %s: %v\n", k, v)
			}
		}
	}
}

func (r *Result) printTable() {
	// Simple table formatting
	if data, ok := r.Data.([]interface{}); ok {
		if len(data) == 0 {
			fmt.Println("  (no results)")
			return
		}

		// Print as JSON for now (can be improved)
		jsonData, _ := json.MarshalIndent(data, "  ", "  ")
		fmt.Println(string(jsonData))
	}
}
