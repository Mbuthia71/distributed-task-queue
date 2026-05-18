package taskqueue

import (
	"fmt"
	"log/slog"
)

// HandlerFunc processes a job's raw payload and returns an error on failure.
// Keeping the signature narrow (payload only) means handlers stay decoupled
// from queue internals like retry counters or timestamps.
type HandlerFunc func(payload []byte) error

// Registry maps job types to their HandlerFuncs. It is the single source of
// truth for what can be executed by a Worker or WorkerPool.
type Registry struct {
	handlers map[string]HandlerFunc
}

func NewRegistry() *Registry {
	return &Registry{handlers: make(map[string]HandlerFunc)}
}

// Register associates jobType with h. Calling Register twice for the same type
// overwrites the previous handler.
func (r *Registry) Register(jobType string, h HandlerFunc) {
	r.handlers[jobType] = h
}

// Lookup returns the HandlerFunc for jobType, or false if none is registered.
func (r *Registry) Lookup(jobType string) (HandlerFunc, bool) {
	h, ok := r.handlers[jobType]
	return h, ok
}

// --- Example handlers (stubs) -------------------------------------------
// Real logic (SMTP, PDF rendering, etc.) will be wired in a later phase.

// SendEmailHandler handles "send_email" jobs.
func SendEmailHandler(payload []byte) error {
	slog.Info("send_email", "payload", string(payload))
	return nil
}

// GeneratePDFHandler handles "generate_pdf" jobs.
func GeneratePDFHandler(payload []byte) error {
	slog.Info("generate_pdf", "payload", string(payload))
	return nil
}

// GitDeployHandler handles "git_deploy" jobs pushed by the GitHub webhook.
// Real deploy logic (clone, build, rollout) will be added in a later phase.
func GitDeployHandler(payload []byte) error {
	slog.Info("git_deploy stub", "payload", string(payload))
	return nil
}

// DefaultRegistry is a convenience registry pre-loaded with the built-in
// example handlers. Workers can use it directly or build on top of it.
func DefaultRegistry() *Registry {
	r := NewRegistry()
	r.Register("send_email", SendEmailHandler)
	r.Register("generate_pdf", GeneratePDFHandler)
	r.Register("git_deploy", GitDeployHandler)
	return r
}

// ErrNoHandler is returned by a worker when a job type has no registered handler.
func errNoHandler(jobType string) error {
	return fmt.Errorf("no handler registered for job type %q", jobType)
}
