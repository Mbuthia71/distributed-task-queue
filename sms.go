package taskqueue

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
)

// SMSPayload is the job payload for send_sms jobs.
type SMSPayload struct {
	To      string `json:"to"`
	Message string `json:"message"`
	From    string `json:"from,omitempty"`
}

// SendSMSHandler sends an SMS via Africa's Talking API.
// Required env vars: AT_API_KEY, AT_USERNAME
func SendSMSHandler(payload []byte) error {
	apiKey := os.Getenv("AT_API_KEY")
	if apiKey == "" {
		return fmt.Errorf("send_sms: AT_API_KEY not set")
	}
	username := os.Getenv("AT_USERNAME")
	if username == "" {
		username = "sandbox"
	}

	var sp SMSPayload
	if err := json.Unmarshal(payload, &sp); err != nil {
		return fmt.Errorf("send_sms: invalid payload: %w", err)
	}
	if sp.To == "" || sp.Message == "" {
		return fmt.Errorf("send_sms: 'to' and 'message' are required")
	}

	form := url.Values{}
	form.Set("username", username)
	form.Set("to", sp.To)
	form.Set("message", sp.Message)
	if sp.From != "" {
		form.Set("from", sp.From)
	}

	req, err := http.NewRequest("POST",
		"https://api.africastalking.com/version1/messaging",
		strings.NewReader(form.Encode()))
	if err != nil {
		return fmt.Errorf("send_sms: build request: %w", err)
	}
	req.Header.Set("apiKey", apiKey)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Accept", "application/json")

	resp, err := httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("send_sms: http: %w", err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)

	if resp.StatusCode >= 400 {
		return fmt.Errorf("send_sms: AT API %d: %s", resp.StatusCode, string(body))
	}

	var result struct {
		SMSMessageData struct {
			Recipients []struct {
				StatusCode int    `json:"statusCode"`
				Status     string `json:"status"`
				Number     string `json:"number"`
			} `json:"Recipients"`
		} `json:"SMSMessageData"`
	}
	if err := json.Unmarshal(body, &result); err == nil {
		for _, r := range result.SMSMessageData.Recipients {
			if r.StatusCode != 101 {
				return fmt.Errorf("send_sms: delivery failed to %s: %s", r.Number, r.Status)
			}
		}
	}
	return nil
}

// handleSendSMS  POST /sms/send  — direct (non-queued) SMS send
func (s *Server) handleSendSMS(w http.ResponseWriter, r *http.Request) {
	var body struct {
		To      string `json:"to"`
		Message string `json:"message"`
		From    string `json:"from"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.To == "" || body.Message == "" {
		writeErr(w, http.StatusBadRequest, "to and message are required")
		return
	}
	raw, _ := json.Marshal(SMSPayload{To: body.To, Message: body.Message, From: body.From})
	if err := SendSMSHandler(raw); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "sent"})
}

// handleSendEmail  POST /email/send  — direct (non-queued) email send
func (s *Server) handleSendEmail(w http.ResponseWriter, r *http.Request) {
	var body struct {
		To      string `json:"to"`
		Subject string `json:"subject"`
		Body    string `json:"body"`
		HTML    string `json:"html"`
		From    string `json:"from"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.To == "" {
		writeErr(w, http.StatusBadRequest, "to is required")
		return
	}
	raw, _ := json.Marshal(EmailPayload{To: body.To, Subject: body.Subject, Body: body.Body, HTML: body.HTML, From: body.From})
	if err := SendEmailHandler(raw); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "sent"})
}
