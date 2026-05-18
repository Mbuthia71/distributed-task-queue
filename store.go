package taskqueue

// JobStore persists job state for audit queries and status lookups.
// The in-memory and Redis queues are ephemeral; JobStore is the durable record.
type JobStore interface {
	// Save writes a new job record. Implementations should be idempotent on ID.
	Save(job Job) error

	// UpdateStatus sets the job's status and retry count.
	// Pass retries=-1 to leave the retry count unchanged.
	UpdateStatus(jobID string, status Status, retries int) error

	// GetByID returns the job with the given ID, or ErrJobNotFound.
	GetByID(id string) (Job, error)

	// List returns all jobs, optionally filtered by status.
	// A nil filter returns every job.
	List(filter *Status) ([]Job, error)

	// UpdatePayload overwrites the raw payload bytes of an existing job.
	// Used to store deployment results alongside the original job record.
	UpdatePayload(jobID string, payload []byte) error
}
