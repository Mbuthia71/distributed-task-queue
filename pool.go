package taskqueue

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"
)

// WorkerPool manages N concurrent workers that share a single Queue.
// Each worker runs in its own goroutine. If a worker's inner loop panics,
// the pool's supervisor goroutine restarts it automatically.
type WorkerPool struct {
	worker *Worker
	size   int
	wg     sync.WaitGroup
}

func NewWorkerPool(queue Queue, size int) *WorkerPool {
	return &WorkerPool{
		worker: NewWorker(queue),
		size:   size,
	}
}

// Register associates a HandlerFunc with a job type across all workers in the pool.
// Must be called before Start.
func (p *WorkerPool) Register(jobType string, h HandlerFunc) {
	p.worker.Register(jobType, h)
}

// Start launches N worker goroutines. Each goroutine is supervised: if its
// inner processing loop exits unexpectedly it is restarted until ctx is done.
func (p *WorkerPool) Start(ctx context.Context) {
	MetricWorkerPoolSize.Set(float64(p.size))
	slog.Info("worker pool starting", "workers", p.size)
	for i := 0; i < p.size; i++ {
		p.spawnWorker(ctx)
	}
}

// spawnWorker owns one slot in the WaitGroup and supervises a worker loop,
// restarting it whenever it exits before ctx is cancelled.
func (p *WorkerPool) spawnWorker(ctx context.Context) {
	p.wg.Add(1)
	go func() {
		defer p.wg.Done()
		for {
			select {
			case <-ctx.Done():
				return
			default:
			}
			// runLoop returns only on ctx.Done() or an unrecovered panic.
			// Either way, re-enter the select so we stop cleanly on cancellation
			// or restart if the context is still live.
			p.runLoop(ctx)
		}
	}()
}

// runLoop is the inner worker loop. A bare recover() here ensures that any
// panic that escapes processSafe (e.g. in queue internals) doesn't silently
// kill the goroutine — it causes runLoop to return so spawnWorker restarts it.
func (p *WorkerPool) runLoop(ctx context.Context) {
	defer func() {
		if r := recover(); r != nil {
			slog.Error("worker panic recovered", "panic", r)
		}
	}()
	for {
		select {
		case <-ctx.Done():
			return
		default:
			if err := p.worker.processSafe(ctx); err == ErrQueueEmpty {
				select {
				case <-ctx.Done():
					return
				case <-time.After(100 * time.Millisecond):
				}
			}
		}
	}
}

// Wait blocks until all worker goroutines have exited.
func (p *WorkerPool) Wait() {
	p.wg.Wait()
}

// Run starts the pool and blocks until ctx is cancelled or SIGTERM/SIGINT is
// received. Workers finish their current job before the call returns — no
// in-flight job is lost.
func (p *WorkerPool) Run(ctx context.Context) {
	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGTERM, syscall.SIGINT)
	defer signal.Stop(sigCh)

	ctx, cancel := context.WithCancel(ctx)
	defer cancel()

	p.Start(ctx)

	select {
	case <-sigCh:
		cancel()
	case <-ctx.Done():
	}

	p.Wait()
}
