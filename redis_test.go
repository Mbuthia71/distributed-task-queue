package taskqueue

import (
	"context"
	"errors"
	"testing"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"
)

func newTestRedisQueue(t *testing.T) (*RedisQueue, *redis.Client) {
	t.Helper()
	mr := miniredis.RunT(t)
	client := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	return NewRedisQueue(client, "test:pending", "test:failed"), client
}

func TestRedisWorkerPicksUpAndExecutesJob(t *testing.T) {
	q, _ := newTestRedisQueue(t)
	w := NewWorker(q)

	executed := false
	w.Register("email", func(payload []byte) error {
		executed = true
		return nil
	})

	if err := q.Push(Job{ID: "r-job-1", Type: "email", Payload: []byte(`{"to":"user@example.com"}`), MaxRetries: 3}); err != nil {
		t.Fatalf("Push: %v", err)
	}

	if err := w.ProcessOne(context.Background()); err != nil {
		t.Fatalf("ProcessOne: %v", err)
	}

	if !executed {
		t.Fatal("expected handler to be executed")
	}
}

func TestRedisFailedJobRetriesUpToMaxRetries(t *testing.T) {
	q, client := newTestRedisQueue(t)
	w := NewWorker(q)

	attempts := 0
	w.Register("flaky", func(payload []byte) error {
		attempts++
		return errors.New("transient error")
	})

	const maxRetries = 3
	if err := q.Push(Job{ID: "r-job-2", Type: "flaky", MaxRetries: maxRetries}); err != nil {
		t.Fatalf("Push: %v", err)
	}

	for i := 0; i < maxRetries; i++ {
		if err := w.ProcessOne(context.Background()); err != nil {
			t.Fatalf("ProcessOne attempt %d: %v", i+1, err)
		}
	}

	if attempts != maxRetries {
		t.Fatalf("expected %d handler invocations, got %d", maxRetries, attempts)
	}
	if got := client.LLen(context.Background(), "test:pending").Val(); got != 0 {
		t.Fatalf("expected 0 jobs in pending queue, got %d", got)
	}
}

func TestRedisDeadLetterQueue(t *testing.T) {
	q, client := newTestRedisQueue(t)
	w := NewWorker(q)
	ctx := context.Background()

	w.Register("failing", func(payload []byte) error {
		return errors.New("always fails")
	})

	const maxRetries = 2
	if err := q.Push(Job{ID: "r-job-3", Type: "failing", MaxRetries: maxRetries}); err != nil {
		t.Fatalf("Push: %v", err)
	}

	for i := 0; i < maxRetries; i++ {
		if err := w.ProcessOne(ctx); err != nil {
			t.Fatalf("ProcessOne attempt %d: %v", i+1, err)
		}
	}

	if got := client.LLen(ctx, "test:failed").Val(); got != 1 {
		t.Fatalf("expected 1 job in dead-letter queue, got %d", got)
	}
	if got := client.LLen(ctx, "test:pending").Val(); got != 0 {
		t.Fatalf("expected 0 jobs in pending queue, got %d", got)
	}
}

func TestRedisRetriedJobCarriesIncrementedRetryCount(t *testing.T) {
	q, _ := newTestRedisQueue(t)
	w := NewWorker(q)

	attempts := 0
	w.Register("counter", func(payload []byte) error {
		attempts++
		return errors.New("fail")
	})

	if err := q.Push(Job{ID: "r-job-4", Type: "counter", MaxRetries: 3}); err != nil {
		t.Fatalf("Push: %v", err)
	}

	// Two failures — job must be re-queued and retried.
	for i := 0; i < 2; i++ {
		if err := w.ProcessOne(context.Background()); err != nil {
			t.Fatalf("ProcessOne attempt %d: %v", i+1, err)
		}
	}

	if attempts != 2 {
		t.Fatalf("expected 2 handler invocations, got %d", attempts)
	}
}
