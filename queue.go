package taskqueue

import (
	"context"
	"errors"
)

var (
	ErrQueueEmpty  = errors.New("queue is empty")
	ErrJobNotFound = errors.New("job not found")
)

type Queue interface {
	Push(job Job) error
	Pop(ctx context.Context) (*Job, error)
	Acknowledge(jobID string) error
	Fail(jobID string) error
}
