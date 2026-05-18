package taskqueue

import (
	"context"
	"errors"
	"testing"
)

func TestWorkerPicksUpAndExecutesJob(t *testing.T) {
	q := NewMemoryQueue()
	w := NewWorker(q)

	executed := false
	w.Register("email", func(payload []byte) error {
		executed = true
		return nil
	})

	if err := q.Push(Job{ID: "job-1", Type: "email", Payload: []byte(`{"to":"user@example.com"}`), MaxRetries: 3}); err != nil {
		t.Fatalf("Push: %v", err)
	}

	if err := w.ProcessOne(context.Background()); err != nil {
		t.Fatalf("ProcessOne: %v", err)
	}

	if !executed {
		t.Fatal("expected handler to be executed")
	}

	j, ok := q.Job("job-1")
	if !ok {
		t.Fatal("job not found after processing")
	}
	if j.Status != StatusDone {
		t.Fatalf("expected status %q, got %q", StatusDone, j.Status)
	}
}

func TestFailedJobRetriesUpToMaxRetries(t *testing.T) {
	q := NewMemoryQueue()
	w := NewWorker(q)

	attempts := 0
	w.Register("flaky", func(payload []byte) error {
		attempts++
		return errors.New("transient error")
	})

	const maxRetries = 3
	if err := q.Push(Job{ID: "job-2", Type: "flaky", MaxRetries: maxRetries}); err != nil {
		t.Fatalf("Push: %v", err)
	}

	// Each ProcessOne pops the job, the handler fails, Fail() re-queues it
	// until Retries reaches MaxRetries, at which point it is marked StatusFailed.
	for i := 0; i < maxRetries; i++ {
		if err := w.ProcessOne(context.Background()); err != nil {
			t.Fatalf("ProcessOne attempt %d: %v", i+1, err)
		}
	}

	if attempts != maxRetries {
		t.Fatalf("expected %d handler invocations, got %d", maxRetries, attempts)
	}

	j, ok := q.Job("job-2")
	if !ok {
		t.Fatal("job not found after exhausting retries")
	}
	if j.Status != StatusFailed {
		t.Fatalf("expected status %q, got %q", StatusFailed, j.Status)
	}
	if j.Retries != maxRetries {
		t.Fatalf("expected Retries=%d, got %d", maxRetries, j.Retries)
	}
}
