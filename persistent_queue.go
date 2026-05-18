package taskqueue

import (
	"context"
	"sync"
)

// PersistentQueue wraps any Queue and mirrors every state transition to a
// JobStore so that Postgres stays in sync with the Redis queue. It also
// optionally broadcasts events to an EventEmitter (e.g. the WebSocket Hub).
//
//   Push        → inner.Push + emit job.queued
//   Pop         → inner.Pop  + emit job.started
//   Acknowledge → inner.Ack  + store.UpdateStatus(Done)    + emit job.completed
//   Fail        → inner.Fail + store.UpdateStatus(Pending|Failed) + emit job.failed
type PersistentQueue struct {
	inner    Queue
	store    JobStore
	emitter  EventEmitter // nil if WebSocket is not wired up
	mu       sync.Mutex
	inflight map[string]Job
}

func NewPersistentQueue(inner Queue, store JobStore) *PersistentQueue {
	return &PersistentQueue{
		inner:    inner,
		store:    store,
		inflight: make(map[string]Job),
	}
}

// WithEmitter attaches an EventEmitter and returns the queue for chaining.
func (q *PersistentQueue) WithEmitter(e EventEmitter) *PersistentQueue {
	q.emitter = e
	return q
}

func (q *PersistentQueue) emit(eventType string, job Job) {
	if q.emitter != nil {
		q.emitter.Emit(Event{Type: eventType, Job: job})
	}
}

func (q *PersistentQueue) Push(job Job) error {
	if err := q.inner.Push(job); err != nil {
		return err
	}
	MetricJobsQueuedTotal.Inc()
	q.emit(EventJobQueued, job)
	return nil
}

func (q *PersistentQueue) Pop(ctx context.Context) (*Job, error) {
	job, err := q.inner.Pop(ctx)
	if err != nil {
		return nil, err
	}
	q.mu.Lock()
	q.inflight[job.ID] = *job
	q.mu.Unlock()
	q.emit(EventJobStarted, *job)
	return job, nil
}

func (q *PersistentQueue) Acknowledge(jobID string) error {
	q.mu.Lock()
	job, ok := q.inflight[jobID]
	delete(q.inflight, jobID)
	q.mu.Unlock()

	if err := q.inner.Acknowledge(jobID); err != nil {
		return err
	}
	if ok {
		_ = q.store.UpdateStatus(jobID, StatusDone, job.Retries)
		MetricJobsCompletedTotal.Inc()
		q.emit(EventJobCompleted, job)
	}
	return nil
}

func (q *PersistentQueue) Fail(jobID string) error {
	q.mu.Lock()
	job, ok := q.inflight[jobID]
	delete(q.inflight, jobID)
	q.mu.Unlock()

	if err := q.inner.Fail(jobID); err != nil {
		return err
	}
	if ok {
		newRetries := job.Retries + 1
		newStatus := StatusPending
		if newRetries >= job.MaxRetries {
			newStatus = StatusFailed
		}
		_ = q.store.UpdateStatus(jobID, newStatus, newRetries)
		job.Retries = newRetries
		job.Status = newStatus
		if newStatus == StatusFailed {
			MetricJobsFailedTotal.Inc()
		}
		q.emit(EventJobFailed, job)
	}
	return nil
}
