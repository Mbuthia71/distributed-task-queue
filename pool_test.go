package taskqueue

import (
	"context"
	"sync/atomic"
	"testing"
	"time"
)

// TestWorkerPoolProcessesJobs verifies that a pool of N workers collectively
// picks up and acknowledges a job pushed to the shared queue.
func TestWorkerPoolProcessesJobs(t *testing.T) {
	q, _ := newTestRedisQueue(t)
	pool := NewWorkerPool(q, 3)

	done := make(chan struct{})
	pool.Register("task", func(payload []byte) error {
		close(done)
		return nil
	})

	if err := q.Push(Job{ID: "pool-job-1", Type: "task", MaxRetries: 3}); err != nil {
		t.Fatalf("Push: %v", err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	pool.Start(ctx)

	select {
	case <-done:
	case <-ctx.Done():
		t.Fatal("timeout: job was not processed by pool")
	}

	cancel()
	pool.Wait()
}

// TestWorkerPoolRestartsAfterPanic proves that when a handler panics mid-job:
//  1. processSafe recovers and calls Fail, re-queuing the job.
//  2. A worker (same or sibling) picks the job up again.
//  3. The second attempt succeeds — no job is lost.
func TestWorkerPoolRestartsAfterPanic(t *testing.T) {
	q, _ := newTestRedisQueue(t)
	pool := NewWorkerPool(q, 2)

	var attempts atomic.Int32
	done := make(chan struct{})

	pool.Register("crashy", func(payload []byte) error {
		n := attempts.Add(1)
		if n == 1 {
			panic("simulated worker crash")
		}
		close(done)
		return nil
	})

	if err := q.Push(Job{ID: "crash-job", Type: "crashy", MaxRetries: 3}); err != nil {
		t.Fatalf("Push: %v", err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	pool.Start(ctx)

	select {
	case <-done:
	case <-ctx.Done():
		t.Fatalf("timeout: job was not retried after panic (attempts so far: %d)", attempts.Load())
	}

	cancel()
	pool.Wait()

	if n := attempts.Load(); n < 2 {
		t.Fatalf("expected ≥2 attempts (1 panic + 1 success), got %d", n)
	}
}

// TestWorkerPoolGracefulShutdown verifies that in-flight jobs complete before
// Wait() returns when the context is cancelled.
func TestWorkerPoolGracefulShutdown(t *testing.T) {
	q, _ := newTestRedisQueue(t)
	pool := NewWorkerPool(q, 2)

	jobStarted := make(chan struct{})
	jobFinished := make(chan struct{})

	pool.Register("slow", func(payload []byte) error {
		close(jobStarted)
		time.Sleep(200 * time.Millisecond)
		close(jobFinished)
		return nil
	})

	if err := q.Push(Job{ID: "slow-job", Type: "slow", MaxRetries: 1}); err != nil {
		t.Fatalf("Push: %v", err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	pool.Start(ctx)

	// Wait until the handler is mid-execution, then signal shutdown.
	select {
	case <-jobStarted:
	case <-ctx.Done():
		t.Fatal("timeout waiting for job to start")
	}
	cancel()

	// Wait must not return until the in-flight handler finishes.
	waitDone := make(chan struct{})
	go func() {
		pool.Wait()
		close(waitDone)
	}()

	select {
	case <-waitDone:
	case <-time.After(2 * time.Second):
		t.Fatal("pool.Wait() did not return after graceful shutdown")
	}

	select {
	case <-jobFinished:
	default:
		t.Fatal("pool.Wait() returned before in-flight job finished")
	}
}
