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

// --- Built-in handler stubs -------------------------------------------
// SendEmailHandler lives in handlers.go (real Resend implementation).
// WebhookHandler lives in handlers.go (real HTTP POST implementation).

// GeneratePDFHandler handles "generate_pdf" jobs (stub — real impl coming).
func GeneratePDFHandler(payload []byte) error {
	slog.Info("generate_pdf", "payload", string(payload))
	return nil
}

// GitDeployHandler handles "git_deploy" jobs pushed by the GitHub webhook.
func GitDeployHandler(payload []byte) error {
	slog.Info("git_deploy stub", "payload", string(payload))
	return nil
}

// DefaultRegistry is a convenience registry pre-loaded with the built-in handlers.
func DefaultRegistry() *Registry {
	r := NewRegistry()
	r.Register("send_email", SendEmailHandler)
	r.Register("webhook", WebhookHandler)
	r.Register("generate_pdf", GeneratePDFHandler)
	r.Register("git_deploy", GitDeployHandler)
	return r
}

// ErrNoHandler is returned by a worker when a job type has no registered handler.
func errNoHandler(jobType string) error {
	return fmt.Errorf("no handler registered for job type %q", jobType)
}
