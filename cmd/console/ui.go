package main

import (
	"fmt"
	"strings"
	"time"
)

// ANSI color codes
const (
	ColorReset   = "\033[0m"
	ColorBold    = "\033[1m"
	ColorDim     = "\033[2m"
	ColorRed     = "\033[31m"
	ColorGreen   = "\033[32m"
	ColorYellow  = "\033[33m"
	ColorBlue    = "\033[34m"
	ColorMagenta = "\033[35m"
	ColorCyan    = "\033[36m"
	ColorWhite   = "\033[37m"
)

type ProgressBar struct {
	total   int
	current int
	label   string
}

func NewProgressBar(label string, total int) *ProgressBar {
	return &ProgressBar{
		total:   total,
		current: 0,
		label:   label,
	}
}

func (p *ProgressBar) Update(current int) {
	p.current = current
	p.render()
}

func (p *ProgressBar) Increment() {
	p.current++
	p.render()
}

func (p *ProgressBar) Complete() {
	p.current = p.total
	p.render()
	fmt.Println()
}

func (p *ProgressBar) render() {
	if p.total == 0 {
		return
	}

	percent := (p.current * 100) / p.total
	filled := (p.current * 40) / p.total
	empty := 40 - filled

	bar := strings.Repeat("█", filled) + strings.Repeat("░", empty)
	fmt.Printf("\r%s [%s] %d%% (%d/%d)", p.label, bar, percent, p.current, p.total)
}

// Spinner for loading states
type Spinner struct {
	frames []string
	index  int
	label  string
}

func NewSpinner(label string) *Spinner {
	return &Spinner{
		frames: []string{"⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"},
		index:  0,
		label:  label,
	}
}

func (s *Spinner) Start() {
	go func() {
		for {
			fmt.Printf("\r%s %s", s.frames[s.index%len(s.frames)], s.label)
			s.index++
			time.Sleep(80 * time.Millisecond)
		}
	}()
}

func (s *Spinner) Stop() {
	fmt.Printf("\r%s✓ %s\n", ColorGreen, s.label)
}

// Table formatter
type Table struct {
	headers []string
	rows    [][]string
}

func NewTable(headers ...string) *Table {
	return &Table{
		headers: headers,
		rows:    [][]string{},
	}
}

func (t *Table) AddRow(cells ...string) {
	t.rows = append(t.rows, cells)
}

func (t *Table) Print() {
	if len(t.rows) == 0 {
		fmt.Println("  (no results)")
		return
	}

	// Calculate column widths
	widths := make([]int, len(t.headers))
	for i, h := range t.headers {
		widths[i] = len(h)
	}

	for _, row := range t.rows {
		for i, cell := range row {
			if i < len(widths) && len(cell) > widths[i] {
				widths[i] = len(cell)
			}
		}
	}

	// Print header
	fmt.Print("  ")
	for i, h := range t.headers {
		fmt.Printf("%s%-*s%s  ", ColorBold+ColorCyan, widths[i], h, ColorReset)
	}
	fmt.Println()

	// Print separator
	fmt.Print("  ")
	for _, w := range widths {
		fmt.Print(strings.Repeat("─", w) + "  ")
	}
	fmt.Println()

	// Print rows
	for _, row := range t.rows {
		fmt.Print("  ")
		for i, cell := range row {
			fmt.Printf("%-*s  ", widths[i], cell)
		}
		fmt.Println()
	}
}

// Status messages
func PrintSuccess(msg string) {
	fmt.Printf("%s✓%s %s\n", ColorGreen, ColorReset, msg)
}

func PrintError(msg string) {
	fmt.Printf("%s✗%s %s\n", ColorRed, ColorReset, msg)
}

func PrintWarning(msg string) {
	fmt.Printf("%s⚠%s %s\n", ColorYellow, ColorReset, msg)
}

func PrintInfo(msg string) {
	fmt.Printf("%sℹ%s %s\n", ColorBlue, ColorReset, msg)
}

func PrintHeader(msg string) {
	fmt.Printf("\n%s%s%s\n", ColorBold+ColorMagenta, msg, ColorReset)
}

func PrintSubheader(msg string) {
	fmt.Printf("%s%s%s\n", ColorBold+ColorCyan, msg, ColorReset)
}

// Welcome banner
func PrintWelcomeBanner() {
	fmt.Printf(`
%s╔════════════════════════════════════════════════════════════════╗%s
%s║%s     Welcome to Savannah Cloud Console v1.0.0              %s║%s
%s║%s     Type 'help' for commands or 'exit' to quit            %s║%s
%s╚════════════════════════════════════════════════════════════════╝%s

`, ColorMagenta, ColorReset, ColorMagenta, ColorReset, ColorMagenta, ColorReset, ColorMagenta, ColorReset, ColorMagenta, ColorReset)
}

// Syntax highlighting for commands
func HighlightCommand(cmd string) string {
	// Color keywords
	keywords := []string{"send", "list", "add", "delete", "create", "sms", "email", "dns", "domain", "api", "key"}

	result := cmd
	for _, kw := range keywords {
		result = strings.ReplaceAll(result, kw, ColorBold+ColorCyan+kw+ColorReset)
	}

	// Color strings in quotes
	parts := strings.Split(result, "\"")
	for i := 1; i < len(parts); i += 2 {
		parts[i] = ColorGreen + "\"" + parts[i] + "\"" + ColorReset
	}
	result = strings.Join(parts, "")

	return result
}

// Format output with colors
func FormatOutput(data map[string]interface{}) {
	for k, v := range data {
		if v != "" && v != nil {
			fmt.Printf("  %s%s%s: %v\n", ColorBold+ColorCyan, k, ColorReset, v)
		}
	}
}
