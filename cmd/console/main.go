package main

import (
	"bufio"
	"fmt"
	"os"
	"strings"
)

const (
	Version = "1.0.0"
	Prompt  = "savannah> "
)

func main() {
	// Check for non-interactive mode (script execution)
	if len(os.Args) > 1 {
		handleScriptMode(os.Args[1:])
		return
	}

	// Interactive REPL mode
	startREPL()
}

func startREPL() {
	console := NewConsole()
	PrintWelcomeBanner()

	reader := bufio.NewReader(os.Stdin)
	history := NewHistory()

	for {
		fmt.Print(ColorCyan + Prompt + ColorReset)
		input, err := reader.ReadString('\n')
		if err != nil {
			break
		}

		input = strings.TrimSpace(input)
		if input == "" {
			continue
		}

		history.Add(input)

		// Handle special commands
		if strings.HasPrefix(input, "!") {
			handleHistoryCommand(input, history)
			continue
		}

		if input == "exit" || input == "quit" {
			PrintSuccess("Goodbye!")
			break
		}

		if input == "help" {
			printHelp()
			continue
		}

		if input == "version" {
			fmt.Printf("%sVersion:%s %s\n", ColorBold, ColorReset, Version)
			continue
		}

		// Parse and execute command
		cmd, err := ParseCommand(input)
		if err != nil {
			PrintError(err.Error())
			continue
		}

		result, err := console.Execute(cmd)
		if err != nil {
			PrintError(err.Error())
			continue
		}

		result.Print()
	}
}

func handleScriptMode(args []string) {
	scriptFile := args[0]
	content, err := os.ReadFile(scriptFile)
	if err != nil {
		fmt.Printf("Error reading script: %v\n", err)
		os.Exit(1)
	}

	console := NewConsole()
	lines := strings.Split(string(content), "\n")

	for _, line := range lines {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}

		cmd, err := ParseCommand(line)
		if err != nil {
			fmt.Printf("Error parsing command: %v\n", err)
			continue
		}

		result, err := console.Execute(cmd)
		if err != nil {
			fmt.Printf("Error executing command: %v\n", err)
			continue
		}

		result.Print()
	}
}

func handleHistoryCommand(input string, history *History) {
	if input == "!!" {
		if last := history.GetLast(); last != "" {
			fmt.Printf("%s\n", last)
		}
		return
	}

	if input == "!history" || input == "!h" {
		history.Print()
		return
	}

	// !N to get Nth command
	if strings.HasPrefix(input, "!") {
		num := strings.TrimPrefix(input, "!")
		if cmd := history.GetByNumber(num); cmd != "" {
			fmt.Printf("%s\n", cmd)
		}
	}
}

func printHelp() {
	fmt.Println(`
Savannah Cloud Console - Interactive CLI for managing your infrastructure

COMMANDS:
  send sms to <phone> message "<text>" [from "<id>"]
  send email to <email> subject "<subject>" body "<body>" [from "<sender>"]
  list dns records for <domain>
  add dns record to <domain> name <name> type <type> value "<value>" [ttl <ttl>]
  delete dns record from <domain> name <name> type <type>
  list api keys [scope <scope>]
  create api key name "<name>" [scopes "<scope1>,<scope2>"]
  delete api key <id>
  list domains
  add domain <hostname> [delegated]
  delete domain <hostname>

SPECIAL COMMANDS:
  help              Show this help message
  version           Show version
  exit, quit        Exit the console
  !!                Repeat last command
  !history, !h      Show command history
  !N                Execute Nth command from history

EXAMPLES:
  savannah> send sms to +254712345678 message "Hello World"
  savannah> send email to user@example.com subject "Test" body "Welcome"
  savannah> list dns records for example.com
  savannah> add dns record to example.com name www type A value "1.2.3.4"
  savannah> list api keys
  savannah> create api key name "Production SMS" scopes "sms"

ENVIRONMENT:
  SAVANNAH_API_KEY   Your API key (required)
  SAVANNAH_BASE_URL  API base URL (default: https://api.savannahcloud.com)

For more info, visit: https://github.com/Mbuthia71/distributed-task-queue
`)
}
