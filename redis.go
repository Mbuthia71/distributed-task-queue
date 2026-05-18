package taskqueue

import (
	"context"
	"encoding/json"
	"fmt"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

// RedisQueue implements Queue using a Redis List as the pending queue and a
// separate key as the dead-letter queue for permanently failed jobs.
//
// Pending jobs  → LPUSH / BRPOP on pendingKey
// Dead-letter   → LPUSH on failedKey once Retries >= MaxRetries
//
// In-flight tracking is kept in memory; if the process restarts, in-flight
// jobs are lost and must be recovered separately (phase 2+).
type RedisQueue struct {
	client     *redis.Client
	pendingKey string
	failedKey  string
	popTimeout time.Duration

	mu       sync.Mutex
	inflight map[string]*Job
}

func NewRedisQueue(client *redis.Client, pendingKey, failedKey string) *RedisQueue {
	return &RedisQueue{
		client:     client,
		pendingKey: pendingKey,
		failedKey:  failedKey,
		popTimeout: 5 * time.Second,
		inflight:   make(map[string]*Job),
	}
}

func (q *RedisQueue) Push(job Job) error {
	now := time.Now()
	if job.CreatedAt.IsZero() {
		job.CreatedAt = now
	}
	job.Status = StatusPending
	job.UpdatedAt = now

	data, err := json.Marshal(job)
	if err != nil {
		return fmt.Errorf("marshal job: %w", err)
	}
	return q.client.LPush(context.Background(), q.pendingKey, data).Err()
}

func (q *RedisQueue) Pop(ctx context.Context) (*Job, error) {
	result, err := q.client.BRPop(ctx, q.popTimeout, q.pendingKey).Result()
	if err != nil {
		if err == redis.Nil {
			return nil, ErrQueueEmpty
		}
		return nil, fmt.Errorf("brpop: %w", err)
	}

	// BRPop returns [key, value]
	var job Job
	if err := json.Unmarshal([]byte(result[1]), &job); err != nil {
		return nil, fmt.Errorf("unmarshal job: %w", err)
	}

	job.Status = StatusProcessing
	job.UpdatedAt = time.Now()

	q.mu.Lock()
	q.inflight[job.ID] = &job
	q.mu.Unlock()

	return &job, nil
}

func (q *RedisQueue) Acknowledge(jobID string) error {
	q.mu.Lock()
	defer q.mu.Unlock()

	if _, ok := q.inflight[jobID]; !ok {
		return ErrJobNotFound
	}
	delete(q.inflight, jobID)
	return nil
}

func (q *RedisQueue) Fail(jobID string) error {
	q.mu.Lock()
	job, ok := q.inflight[jobID]
	if !ok {
		q.mu.Unlock()
		return ErrJobNotFound
	}
	delete(q.inflight, jobID)
	q.mu.Unlock()

	job.Retries++
	job.UpdatedAt = time.Now()

	ctx := context.Background()

	if job.Retries < job.MaxRetries {
		job.Status = StatusPending
		data, err := json.Marshal(job)
		if err != nil {
			return fmt.Errorf("marshal job: %w", err)
		}
		return q.client.LPush(ctx, q.pendingKey, data).Err()
	}

	job.Status = StatusFailed
	data, err := json.Marshal(job)
	if err != nil {
		return fmt.Errorf("marshal job: %w", err)
	}
	return q.client.LPush(ctx, q.failedKey, data).Err()
}
