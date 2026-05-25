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

// SendEmailHandler sends a transactional email.
// Primary:  Cloudflare Worker + MailChannels (WORKER_EMAIL_URL + WORKER_SECRET)
// Fallback: Resend REST API (RESEND_API_KEY)
// Optional: EMAIL_FROM  (defaults to "Savannah Cloud <noreply@savannahcloud.com>")
func SendEmailHandler(payload []byte) error {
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
		from = "noreply@savannahcloud.com"
	}

	html := ep.HTML
	if html == "" && ep.Body != "" {
		html = "<p>" + strings.ReplaceAll(ep.Body, "\n", "</p><p>") + "</p>"
	}

	if workerURL := os.Getenv("WORKER_EMAIL_URL"); workerURL != "" {
		if err := sendViaWorker(workerURL, ep.To, from, ep.Subject, html, ep.Body); err == nil {
			return nil
		}
	}

	return sendViaResend(ep.To, from, ep.Subject, html, ep.Body)
}

func sendViaWorker(workerURL, to, from, subject, html, text string) error {
	secret := os.Getenv("WORKER_SECRET")
	if secret == "" {
		return fmt.Errorf("WORKER_SECRET not set")
	}
	body, _ := json.Marshal(map[string]string{
		"to": to, "from": from, "subject": subject, "html": html, "text": text,
	})
	req, err := http.NewRequest("POST", workerURL, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+secret)
	req.Header.Set("Content-Type", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		b, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("worker %d: %s", resp.StatusCode, b)
	}
	return nil
}

func sendViaResend(to, from, subject, html, text string) error {
	apiKey := os.Getenv("RESEND_API_KEY")
	if apiKey == "" {
		return fmt.Errorf("send_email: RESEND_API_KEY not set")
	}
	body, _ := json.Marshal(map[string]any{
		"from": from, "to": []string{to}, "subject": subject, "html": html, "text": text,
	})
	req, err := http.NewRequest("POST", "https://api.resend.com/emails", bytes.NewReader(body))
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
	b, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 400 {
		return fmt.Errorf("send_email: resend %d: %s", resp.StatusCode, b)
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
