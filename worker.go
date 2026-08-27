package taskqueue

import (
	"context"
	"log/slog"
	"time"
)

type Worker struct {
	queue    Queue
	registry *Registry
}

func NewWorker(queue Queue) *Worker {
	return &Worker{
		queue:    queue,
		registry: NewRegistry(),
	}
}

// Register associates a HandlerFunc with a job type.
func (w *Worker) Register(jobType string, h HandlerFunc) {
	w.registry.Register(jobType, h)
}

// processSafe pops one job and executes it, like ProcessOne, but also recovers
// from handler panics. A panicking handler causes the job to be failed and
// re-queued (subject to MaxRetries), ensuring no job is silently dropped.
func (w *Worker) processSafe(ctx context.Context) (err error) {
	job, popErr := w.queue.Pop(ctx)
	if popErr != nil {
		return popErr
	}

	slog.Info("job started", "job_id", job.ID, "type", job.Type)

	defer func() {
		if r := recover(); r != nil {
			slog.Error("handler panic", "job_id", job.ID, "type", job.Type, "panic", r)
			_ = w.queue.Fail(job.ID)
		}
	}()

	h, ok := w.registry.Lookup(job.Type)
	if !ok {
		slog.Warn("no handler registered", "type", job.Type)
		_ = w.queue.Fail(job.ID)
		return errNoHandler(job.Type)
	}

	if handlerErr := h(job.Payload); handlerErr != nil {
		slog.Error("job failed", "job_id", job.ID, "type", job.Type, "err", handlerErr)
		return w.queue.Fail(job.ID)
	}
	slog.Info("job completed", "job_id", job.ID, "type", job.Type)
	return w.queue.Acknowledge(job.ID)
}

// ProcessOne pops one job from the queue, executes it, and acknowledges or
// fails it. Returns ErrQueueEmpty when no jobs are available.
func (w *Worker) ProcessOne(ctx context.Context) error {
	job, err := w.queue.Pop(ctx)
	if err != nil {
		return err
	}

	h, ok := w.registry.Lookup(job.Type)
	if !ok {
		_ = w.queue.Fail(job.ID)
		return errNoHandler(job.Type)
	}

	if err := h(job.Payload); err != nil {
		return w.queue.Fail(job.ID)
	}
	return w.queue.Acknowledge(job.ID)
}

// Run processes jobs continuously until ctx is cancelled. It backs off briefly
// when the queue is empty to avoid a busy loop.
func (w *Worker) Run(ctx context.Context) {
	for {
		select {
		case <-ctx.Done():
			return
		default:
			if err := w.processSafe(ctx); err == ErrQueueEmpty {
				select {
				case <-ctx.Done():
					return
				case <-time.After(100 * time.Millisecond):
				}
			}
		}
	}
}
