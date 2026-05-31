package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
)

type APIClient struct {
	baseURL string
	apiKey  string
	http    *http.Client
}

func NewAPIClient(baseURL, apiKey string) *APIClient {
	return &APIClient{
		baseURL: strings.TrimRight(baseURL, "/"),
		apiKey:  apiKey,
		http:    &http.Client{},
	}
}

func (c *APIClient) do(method, path string, body interface{}) ([]byte, error) {
	var bodyReader io.Reader
	if body != nil {
		bodyBytes, err := json.Marshal(body)
		if err != nil {
			return nil, err
		}
		bodyReader = bytes.NewReader(bodyBytes)
	}

	req, err := http.NewRequest(method, c.baseURL+path, bodyReader)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.apiKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	if resp.StatusCode >= 400 {
		var errResp map[string]interface{}
		json.Unmarshal(respBody, &errResp)
		if errMsg, ok := errResp["error"].(string); ok {
			return nil, fmt.Errorf("API error: %s", errMsg)
		}
		return nil, fmt.Errorf("API error: HTTP %d", resp.StatusCode)
	}

	return respBody, nil
}

// SMS

type SMSResponse struct {
	Status string `json:"status"`
}

func (c *APIClient) SendSMS(to, message, from string) (*SMSResponse, error) {
	body := map[string]string{
		"to":      to,
		"message": message,
	}
	if from != "" {
		body["from"] = from
	}

	respBody, err := c.do("POST", "/sms/send", body)
	if err != nil {
		return nil, err
	}

	var resp SMSResponse
	if err := json.Unmarshal(respBody, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

// Email

type EmailResponse struct {
	Status string `json:"status"`
}

func (c *APIClient) SendEmail(to, subject, body, html, from string) (*EmailResponse, error) {
	reqBody := map[string]string{
		"to":      to,
		"subject": subject,
		"body":    body,
	}
	if html != "" {
		reqBody["html"] = html
	}
	if from != "" {
		reqBody["from"] = from
	}

	respBody, err := c.do("POST", "/email/send", reqBody)
	if err != nil {
		return nil, err
	}

	var resp EmailResponse
	if err := json.Unmarshal(respBody, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

// DNS

type DNSRecord struct {
	Name    string      `json:"name"`
	Type    string      `json:"type"`
	TTL     int         `json:"ttl"`
	Records []DNSContent `json:"records"`
}

type DNSContent struct {
	Content  string `json:"content"`
	Disabled bool   `json:"disabled"`
}

func (c *APIClient) ListDNSRecords(hostname string) ([]DNSRecord, error) {
	respBody, err := c.do("GET", "/dns/zones/"+hostname+"/records", nil)
	if err != nil {
		return nil, err
	}

	var records []DNSRecord
	if err := json.Unmarshal(respBody, &records); err != nil {
		return nil, err
	}
	return records, nil
}

func (c *APIClient) AddDNSRecord(hostname, name, rtype string, ttl int, contents []string) error {
	body := map[string]interface{}{
		"name":     name,
		"type":     rtype,
		"ttl":      ttl,
		"contents": contents,
	}

	_, err := c.do("POST", "/dns/zones/"+hostname+"/records", body)
	return err
}

func (c *APIClient) DeleteDNSRecord(hostname, name, rtype string) error {
	body := map[string]string{
		"name": name,
		"type": rtype,
	}

	_, err := c.do("DELETE", "/dns/zones/"+hostname+"/records", body)
	return err
}

// API Keys

type APIKey struct {
	ID       string   `json:"id"`
	Name     string   `json:"name"`
	Prefix   string   `json:"prefix"`
	Scopes   []string `json:"scopes"`
	IsActive bool     `json:"is_active"`
}

type APIKeyResponse struct {
	Key    APIKey `json:"key"`
	RawKey string `json:"raw_key"`
}

func (c *APIClient) ListAPIKeys() ([]interface{}, error) {
	respBody, err := c.do("GET", "/api-keys", nil)
	if err != nil {
		return nil, err
	}

	var keys []interface{}
	if err := json.Unmarshal(respBody, &keys); err != nil {
		return nil, err
	}
	return keys, nil
}

func (c *APIClient) CreateAPIKey(name, scopes string) (*APIKeyResponse, error) {
	scopeList := []string{}
	if scopes != "*" {
		scopeList = strings.Split(scopes, ",")
		for i := range scopeList {
			scopeList[i] = strings.TrimSpace(scopeList[i])
		}
	}

	body := map[string]interface{}{
		"name":   name,
		"scopes": scopeList,
	}

	respBody, err := c.do("POST", "/api-keys", body)
	if err != nil {
		return nil, err
	}

	var resp APIKeyResponse
	if err := json.Unmarshal(respBody, &resp); err != nil {
		return nil, err
	}
	return &resp, nil
}

func (c *APIClient) DeleteAPIKey(id string) error {
	_, err := c.do("DELETE", "/api-keys/"+id, nil)
	return err
}

// Domains

type Domain struct {
	ID           string `json:"id"`
	Hostname     string `json:"hostname"`
	Zone         string `json:"zone"`
	DNSDelegated bool   `json:"dns_delegated"`
	Verified     bool   `json:"verified"`
}

func (c *APIClient) ListDomains() ([]interface{}, error) {
	respBody, err := c.do("GET", "/dns/zones", nil)
	if err != nil {
		return nil, err
	}

	var domains []interface{}
	if err := json.Unmarshal(respBody, &domains); err != nil {
		return nil, err
	}
	return domains, nil
}

func (c *APIClient) AddDomain(hostname string, delegated bool) (*Domain, error) {
	body := map[string]interface{}{
		"hostname":     hostname,
		"dns_delegated": delegated,
	}

	respBody, err := c.do("POST", "/dns/zones", body)
	if err != nil {
		return nil, err
	}

	var domain Domain
	if err := json.Unmarshal(respBody, &domain); err != nil {
		return nil, err
	}
	return &domain, nil
}

func (c *APIClient) DeleteDomain(hostname string) error {
	_, err := c.do("DELETE", "/dns/zones/"+hostname, nil)
	return err
}
