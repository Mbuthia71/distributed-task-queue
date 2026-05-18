package taskqueue

import (
	"encoding/json"
	"time"
)

type Status string

const (
	StatusPending    Status = "pending"
	StatusProcessing Status = "processing"
	StatusDone       Status = "done"
	StatusFailed     Status = "failed"
)

type Job struct {
	ID         string          `json:"ID"`
	OrgID      string          `json:"org_id,omitempty"`
	Type       string          `json:"Type"`
	Payload    json.RawMessage `json:"Payload,omitempty"`
	Status     Status          `json:"Status"`
	Priority   int             `json:"Priority"`
	Retries    int             `json:"Retries"`
	MaxRetries int             `json:"MaxRetries"`
	CreatedAt  time.Time       `json:"CreatedAt"`
	UpdatedAt  time.Time       `json:"UpdatedAt"`
}
