package main

import (
	"fmt"
	"regexp"
	"strings"
)

type CommandType string

const (
	CmdSendSMS       CommandType = "send_sms"
	CmdSendEmail     CommandType = "send_email"
	CmdListDNS       CommandType = "list_dns"
	CmdAddDNS        CommandType = "add_dns"
	CmdDeleteDNS     CommandType = "delete_dns"
	CmdListKeys      CommandType = "list_keys"
	CmdCreateKey     CommandType = "create_key"
	CmdDeleteKey     CommandType = "delete_key"
	CmdListDomains   CommandType = "list_domains"
	CmdAddDomain     CommandType = "add_domain"
	CmdDeleteDomain  CommandType = "delete_domain"
	CmdUnknown       CommandType = "unknown"
)

type Command struct {
	Type   CommandType
	Params map[string]string
	Args   []string
}

// ParseCommand parses natural language commands into structured Command objects
func ParseCommand(input string) (*Command, error) {
	input = strings.TrimSpace(input)
	parts := strings.Fields(input)

	if len(parts) == 0 {
		return nil, fmt.Errorf("empty command")
	}

	// Route to appropriate parser based on first keyword
	switch parts[0] {
	case "send":
		return parseSendCommand(input, parts)
	case "list":
		return parseListCommand(input, parts)
	case "add":
		return parseAddCommand(input, parts)
	case "delete":
		return parseDeleteCommand(input, parts)
	case "create":
		return parseCreateCommand(input, parts)
	default:
		return nil, fmt.Errorf("unknown command: %s", parts[0])
	}
}

func parseSendCommand(input string, parts []string) (*Command, error) {
	if len(parts) < 2 {
		return nil, fmt.Errorf("send: missing subcommand (sms or email)")
	}

	cmd := &Command{
		Params: make(map[string]string),
	}

	switch parts[1] {
	case "sms":
		cmd.Type = CmdSendSMS
		return parseSendSMS(input, cmd)
	case "email":
		cmd.Type = CmdSendEmail
		return parseSendEmail(input, cmd)
	default:
		return nil, fmt.Errorf("send: unknown subcommand: %s", parts[1])
	}
}

func parseSendSMS(input string, cmd *Command) (*Command, error) {
	// Pattern: send sms to <phone> message "<text>" [from "<id>"]
	toRegex := regexp.MustCompile(`to\s+(\+?[\d\s\-\(\)]+)`)
	msgRegex := regexp.MustCompile(`message\s+"([^"]*)"`)
	fromRegex := regexp.MustCompile(`from\s+"([^"]*)"`)

	toMatch := toRegex.FindStringSubmatch(input)
	if len(toMatch) < 2 {
		return nil, fmt.Errorf("sms: missing 'to <phone>'")
	}
	cmd.Params["to"] = strings.TrimSpace(toMatch[1])

	msgMatch := msgRegex.FindStringSubmatch(input)
	if len(msgMatch) < 2 {
		return nil, fmt.Errorf("sms: missing 'message \"<text>\"'")
	}
	cmd.Params["message"] = msgMatch[1]

	fromMatch := fromRegex.FindStringSubmatch(input)
	if len(fromMatch) >= 2 {
		cmd.Params["from"] = fromMatch[1]
	}

	return cmd, nil
}

func parseSendEmail(input string, cmd *Command) (*Command, error) {
	// Pattern: send email to <email> subject "<subject>" body "<body>" [from "<sender>"]
	toRegex := regexp.MustCompile(`to\s+([\w\.\-\+]+@[\w\.\-]+)`)
	subjRegex := regexp.MustCompile(`subject\s+"([^"]*)"`)
	bodyRegex := regexp.MustCompile(`body\s+"([^"]*)"`)
	fromRegex := regexp.MustCompile(`from\s+"([^"]*)"`)

	toMatch := toRegex.FindStringSubmatch(input)
	if len(toMatch) < 2 {
		return nil, fmt.Errorf("email: missing 'to <email>'")
	}
	cmd.Params["to"] = toMatch[1]

	subjMatch := subjRegex.FindStringSubmatch(input)
	if len(subjMatch) < 2 {
		return nil, fmt.Errorf("email: missing 'subject \"<subject>\"'")
	}
	cmd.Params["subject"] = subjMatch[1]

	bodyMatch := bodyRegex.FindStringSubmatch(input)
	if len(bodyMatch) < 2 {
		return nil, fmt.Errorf("email: missing 'body \"<body>\"'")
	}
	cmd.Params["body"] = bodyMatch[1]

	fromMatch := fromRegex.FindStringSubmatch(input)
	if len(fromMatch) >= 2 {
		cmd.Params["from"] = fromMatch[1]
	}

	return cmd, nil
}

func parseListCommand(input string, parts []string) (*Command, error) {
	if len(parts) < 2 {
		return nil, fmt.Errorf("list: missing subcommand")
	}

	cmd := &Command{
		Params: make(map[string]string),
	}

	switch parts[1] {
	case "dns":
		cmd.Type = CmdListDNS
		// Pattern: list dns records for <domain>
		forRegex := regexp.MustCompile(`for\s+([\w\.\-]+)`)
		match := forRegex.FindStringSubmatch(input)
		if len(match) < 2 {
			return nil, fmt.Errorf("dns: missing 'for <domain>'")
		}
		cmd.Params["domain"] = match[1]
		return cmd, nil

	case "api":
		cmd.Type = CmdListKeys
		// Pattern: list api keys [scope <scope>]
		scopeRegex := regexp.MustCompile(`scope\s+([\w,]+)`)
		match := scopeRegex.FindStringSubmatch(input)
		if len(match) >= 2 {
			cmd.Params["scope"] = match[1]
		}
		return cmd, nil

	case "domains":
		cmd.Type = CmdListDomains
		return cmd, nil

	default:
		return nil, fmt.Errorf("list: unknown subcommand: %s", parts[1])
	}
}

func parseAddCommand(input string, parts []string) (*Command, error) {
	if len(parts) < 2 {
		return nil, fmt.Errorf("add: missing subcommand")
	}

	cmd := &Command{
		Params: make(map[string]string),
	}

	switch parts[1] {
	case "dns":
		cmd.Type = CmdAddDNS
		// Pattern: add dns record to <domain> name <name> type <type> value "<value>" [ttl <ttl>]
		toRegex := regexp.MustCompile(`to\s+([\w\.\-]+)`)
		nameRegex := regexp.MustCompile(`name\s+([\w\-_@]+)`)
		typeRegex := regexp.MustCompile(`type\s+([A-Z]+)`)
		valueRegex := regexp.MustCompile(`value\s+"([^"]*)"`)
		ttlRegex := regexp.MustCompile(`ttl\s+(\d+)`)

		toMatch := toRegex.FindStringSubmatch(input)
		if len(toMatch) < 2 {
			return nil, fmt.Errorf("dns: missing 'to <domain>'")
		}
		cmd.Params["domain"] = toMatch[1]

		nameMatch := nameRegex.FindStringSubmatch(input)
		if len(nameMatch) < 2 {
			return nil, fmt.Errorf("dns: missing 'name <name>'")
		}
		cmd.Params["name"] = nameMatch[1]

		typeMatch := typeRegex.FindStringSubmatch(input)
		if len(typeMatch) < 2 {
			return nil, fmt.Errorf("dns: missing 'type <type>'")
		}
		cmd.Params["type"] = typeMatch[1]

		valueMatch := valueRegex.FindStringSubmatch(input)
		if len(valueMatch) < 2 {
			return nil, fmt.Errorf("dns: missing 'value \"<value>\"'")
		}
		cmd.Params["value"] = valueMatch[1]

		ttlMatch := ttlRegex.FindStringSubmatch(input)
		if len(ttlMatch) >= 2 {
			cmd.Params["ttl"] = ttlMatch[1]
		} else {
			cmd.Params["ttl"] = "300"
		}
		return cmd, nil

	case "domain":
		cmd.Type = CmdAddDomain
		// Pattern: add domain <hostname> [delegated]
		parts := strings.Fields(input)
		if len(parts) < 3 {
			return nil, fmt.Errorf("domain: missing hostname")
		}
		cmd.Params["hostname"] = parts[2]
		if len(parts) > 3 && parts[3] == "delegated" {
			cmd.Params["delegated"] = "true"
		}
		return cmd, nil

	default:
		return nil, fmt.Errorf("add: unknown subcommand: %s", parts[1])
	}
}

func parseDeleteCommand(input string, parts []string) (*Command, error) {
	if len(parts) < 2 {
		return nil, fmt.Errorf("delete: missing subcommand")
	}

	cmd := &Command{
		Params: make(map[string]string),
	}

	switch parts[1] {
	case "dns":
		cmd.Type = CmdDeleteDNS
		// Pattern: delete dns record from <domain> name <name> type <type>
		fromRegex := regexp.MustCompile(`from\s+([\w\.\-]+)`)
		nameRegex := regexp.MustCompile(`name\s+([\w\-_@]+)`)
		typeRegex := regexp.MustCompile(`type\s+([A-Z]+)`)

		fromMatch := fromRegex.FindStringSubmatch(input)
		if len(fromMatch) < 2 {
			return nil, fmt.Errorf("dns: missing 'from <domain>'")
		}
		cmd.Params["domain"] = fromMatch[1]

		nameMatch := nameRegex.FindStringSubmatch(input)
		if len(nameMatch) < 2 {
			return nil, fmt.Errorf("dns: missing 'name <name>'")
		}
		cmd.Params["name"] = nameMatch[1]

		typeMatch := typeRegex.FindStringSubmatch(input)
		if len(typeMatch) < 2 {
			return nil, fmt.Errorf("dns: missing 'type <type>'")
		}
		cmd.Params["type"] = typeMatch[1]
		return cmd, nil

	case "domain":
		cmd.Type = CmdDeleteDomain
		// Pattern: delete domain <hostname>
		if len(parts) < 3 {
			return nil, fmt.Errorf("domain: missing hostname")
		}
		cmd.Params["hostname"] = parts[2]
		return cmd, nil

	case "api":
		cmd.Type = CmdDeleteKey
		// Pattern: delete api key <id>
		if len(parts) < 4 {
			return nil, fmt.Errorf("key: missing key id")
		}
		cmd.Params["id"] = parts[3]
		return cmd, nil

	default:
		return nil, fmt.Errorf("delete: unknown subcommand: %s", parts[1])
	}
}

func parseCreateCommand(input string, parts []string) (*Command, error) {
	if len(parts) < 2 {
		return nil, fmt.Errorf("create: missing subcommand")
	}

	cmd := &Command{
		Params: make(map[string]string),
	}

	switch parts[1] {
	case "api":
		cmd.Type = CmdCreateKey
		// Pattern: create api key name "<name>" [scopes "<scope1>,<scope2>"]
		nameRegex := regexp.MustCompile(`name\s+"([^"]*)"`)
		scopesRegex := regexp.MustCompile(`scopes\s+"([^"]*)"`)

		nameMatch := nameRegex.FindStringSubmatch(input)
		if len(nameMatch) < 2 {
			return nil, fmt.Errorf("key: missing 'name \"<name>\"'")
		}
		cmd.Params["name"] = nameMatch[1]

		scopesMatch := scopesRegex.FindStringSubmatch(input)
		if len(scopesMatch) >= 2 {
			cmd.Params["scopes"] = scopesMatch[1]
		} else {
			cmd.Params["scopes"] = "*"
		}
		return cmd, nil

	default:
		return nil, fmt.Errorf("create: unknown subcommand: %s", parts[1])
	}
}
