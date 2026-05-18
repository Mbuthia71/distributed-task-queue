package taskqueue

const (
	EventJobQueued    = "job.queued"
	EventJobStarted   = "job.started"
	EventJobCompleted = "job.completed"
	EventJobFailed    = "job.failed"
)

// Event is the payload broadcast to every connected WebSocket client.
type Event struct {
	Type string `json:"type"`
	Job  Job    `json:"job"`
}

// EventEmitter broadcasts job lifecycle events. Keeping this as an interface
// decouples PersistentQueue from gorilla/websocket so it stays testable.
type EventEmitter interface {
	Emit(e Event)
}
