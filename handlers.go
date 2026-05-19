package taskqueue

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

// shared HTTP client with sensible timeouts
var httpClient = &http.Client{Timeout: 30 * time.Second}

// ────────────────────────────────────────────────────────────
// send_email  (Resend API — https://resend.com/docs)
// ────────────────────────────────────────────────────────────

type EmailPayload struct {
	To      string `json:"to"`
	Subject string `json:"subject"`
	Body    string `json:"body"`
	HTML    string `json:"html"`
	From    string `json:"from"`
}

// SendEmailHandler sends a transactional email via the Resend REST API.
// Required env var: RESEND_API_KEY
// Optional env var: EMAIL_FROM  (defaults to "Savannah Cloud <onboarding@resend.dev>")
//
// Job payload example:
//
//	{
//	  "to":      "user@example.com",
//	  "subject": "Your job completed",
//	  "html":    "<p>Hello from Savannah Cloud!</p>",
//	  "body":    "Hello from Savannah Cloud!"   ← plain-text fallback
//	}
func SendEmailHandler(payload []byte) error {
	apiKey := os.Getenv("RESEND_API_KEY")
	if apiKey == "" {
		return fmt.Errorf("send_email: RESEND_API_KEY not set")
	}

	var ep EmailPayload
	if err := json.Unmarshal(payload, &ep); err != nil {
		return fmt.Errorf("send_email: invalid payload: %w", err)
	}
	if ep.To == "" {
		return fmt.Errorf("send_email: 'to' field is required")
	}
	if ep.Subject == "" {
		ep.Subject = "(no subject)"
	}

	from := ep.From
	if from == "" {
		from = os.Getenv("EMAIL_FROM")
	}
	if from == "" {
		from = "Savannah Cloud <onboarding@resend.dev>"
	}

	html := ep.HTML
	if html == "" && ep.Body != "" {
		html = "<p>" + strings.ReplaceAll(ep.Body, "\n", "</p><p>") + "</p>"
	}

	reqBody, _ := json.Marshal(map[string]any{
		"from":    from,
		"to":      []string{ep.To},
		"subject": ep.Subject,
		"html":    html,
		"text":    ep.Body,
	})

	req, err := http.NewRequest("POST", "https://api.resend.com/emails", bytes.NewReader(reqBody))
	if err != nil {
		return fmt.Errorf("send_email: build request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("send_email: http error: %w", err)
	}
	defer resp.Body.Close()
	respBytes, _ := io.ReadAll(resp.Body)

	if resp.StatusCode >= 400 {
		return fmt.Errorf("send_email: resend API error %d: %s", resp.StatusCode, string(respBytes))
	}
	return nil
}

// ────────────────────────────────────────────────────────────
// webhook  (HTTP POST to any URL)
// ────────────────────────────────────────────────────────────

type WebhookPayload struct {
	URL     string            `json:"url"`
	Method  string            `json:"method"`
	Headers map[string]string `json:"headers"`
	Body    any               `json:"body"`
}

// WebhookHandler delivers a JSON payload to an external HTTP endpoint.
// This is the glue that lets GitHub, Supabase, Paystack, M-Pesa callbacks,
// and any other service trigger real work on Savannah Cloud.
//
// Job payload example:
//
//	{
//	  "url":     "https://your-app.com/hooks/payment",
//	  "method":  "POST",
//	  "headers": { "X-Secret": "abc123" },
//	  "body":    { "event": "payment.success", "amount": 1000 }
//	}
func WebhookHandler(payload []byte) error {
	var wp WebhookPayload
	if err := json.Unmarshal(payload, &wp); err != nil {
		return fmt.Errorf("webhook: invalid payload: %w", err)
	}
	if wp.URL == "" {
		return fmt.Errorf("webhook: 'url' field is required")
	}
	if wp.Method == "" {
		wp.Method = "POST"
	}

	var bodyReader io.Reader
	if wp.Body != nil {
		b, err := json.Marshal(wp.Body)
		if err != nil {
			return fmt.Errorf("webhook: marshal body: %w", err)
		}
		bodyReader = bytes.NewReader(b)
	}

	req, err := http.NewRequest(wp.Method, wp.URL, bodyReader)
	if err != nil {
		return fmt.Errorf("webhook: build request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "SavannahCloud-Worker/1.0")

	for k, v := range wp.Headers {
		req.Header.Set(k, v)
	}

	resp, err := httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("webhook: http error: %w", err)
	}
	defer resp.Body.Close()
	respBytes, _ := io.ReadAll(resp.Body)

	if resp.StatusCode >= 400 {
		return fmt.Errorf("webhook: target returned %d: %s", resp.StatusCode, string(respBytes))
	}
	return nil
}
