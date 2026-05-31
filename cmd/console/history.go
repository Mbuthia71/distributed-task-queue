package main

import (
	"fmt"
	"strconv"
	"strings"
)

type History struct {
	commands []string
}

func NewHistory() *History {
	return &History{
		commands: []string{},
	}
}

func (h *History) Add(cmd string) {
	h.commands = append(h.commands, cmd)
}

func (h *History) GetLast() string {
	if len(h.commands) == 0 {
		return ""
	}
	return h.commands[len(h.commands)-1]
}

func (h *History) GetByNumber(numStr string) string {
	num, err := strconv.Atoi(numStr)
	if err != nil || num < 1 || num > len(h.commands) {
		return ""
	}
	return h.commands[num-1]
}

func (h *History) Print() {
	if len(h.commands) == 0 {
		fmt.Println("No command history")
		return
	}

	fmt.Println("Command History:")
	for i, cmd := range h.commands {
		fmt.Printf("  %d  %s\n", i+1, cmd)
	}
}

func (h *History) Search(pattern string) []string {
	var results []string
	pattern = strings.ToLower(pattern)

	for _, cmd := range h.commands {
		if strings.Contains(strings.ToLower(cmd), pattern) {
			results = append(results, cmd)
		}
	}

	return results
}
