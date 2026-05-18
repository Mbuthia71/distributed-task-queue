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
	ID         string
	Type       string
	Payload    json.RawMessage
	Status     Status
	Priority   int
	Retries    int
	MaxRetries int
	CreatedAt  time.Time
	UpdatedAt  time.Time
}
