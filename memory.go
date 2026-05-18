package taskqueue

import (
	"context"
	"sort"
	"sync"
	"time"
)

type MemoryQueue struct {
	mu       sync.Mutex
	jobs     map[string]*Job
	pending  []*Job
	inflight map[string]*Job
}

func NewMemoryQueue() *MemoryQueue {
	return &MemoryQueue{
		jobs:     make(map[string]*Job),
		inflight: make(map[string]*Job),
	}
}

func (q *MemoryQueue) Push(job Job) error {
	q.mu.Lock()
	defer q.mu.Unlock()

	now := time.Now()
	j := &Job{
		ID:         job.ID,
		Type:       job.Type,
		Payload:    job.Payload,
		Status:     StatusPending,
		Priority:   job.Priority,
		Retries:    job.Retries,
		MaxRetries: job.MaxRetries,
		CreatedAt:  now,
		UpdatedAt:  now,
	}
	q.jobs[j.ID] = j
	q.pending = append(q.pending, j)
	q.sortPending()
	return nil
}

func (q *MemoryQueue) sortPending() {
	sort.SliceStable(q.pending, func(i, j int) bool {
		return q.pending[i].Priority > q.pending[j].Priority
	})
}

func (q *MemoryQueue) Pop(ctx context.Context) (*Job, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	q.mu.Lock()
	defer q.mu.Unlock()

	if len(q.pending) == 0 {
		return nil, ErrQueueEmpty
	}

	job := q.pending[0]
	q.pending = q.pending[1:]
	job.Status = StatusProcessing
	job.UpdatedAt = time.Now()
	q.inflight[job.ID] = job
	return job, nil
}

func (q *MemoryQueue) Acknowledge(jobID string) error {
	q.mu.Lock()
	defer q.mu.Unlock()

	job, ok := q.inflight[jobID]
	if !ok {
		return ErrJobNotFound
	}
	job.Status = StatusDone
	job.UpdatedAt = time.Now()
	delete(q.inflight, jobID)
	return nil
}

func (q *MemoryQueue) Fail(jobID string) error {
	q.mu.Lock()
	defer q.mu.Unlock()

	job, ok := q.inflight[jobID]
	if !ok {
		return ErrJobNotFound
	}

	job.Retries++
	job.UpdatedAt = time.Now()
	delete(q.inflight, jobID)

	if job.Retries < job.MaxRetries {
		job.Status = StatusPending
		q.pending = append(q.pending, job)
		q.sortPending()
	} else {
		job.Status = StatusFailed
	}
	return nil
}

// Job returns a copy of the stored job by ID. Safe for use in tests and
// external inspection without exposing internal pointers.
func (q *MemoryQueue) Job(id string) (Job, bool) {
	q.mu.Lock()
	defer q.mu.Unlock()

	j, ok := q.jobs[id]
	if !ok {
		return Job{}, false
	}
	return *j, true
}
