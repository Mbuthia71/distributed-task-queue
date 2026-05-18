package taskqueue

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/prometheus/client_golang/prometheus/promhttp"
)

// Server exposes the task queue over HTTP.
// queue is write-only (push jobs); store is read-only (status queries).
// The API layer is responsible for writing the initial job record to the store;
// PersistentQueue handles subsequent status updates as workers process jobs.
type Server struct {
	queue   Queue
	store   JobStore
	mux     *http.ServeMux
	limiter *rateLimiter
}

func NewServer(queue Queue, store JobStore) *Server {
	s := &Server{
		queue:   queue,
		store:   store,
		mux:     http.NewServeMux(),
		limiter: newRateLimiter(100, time.Minute),
	}
	s.routes()
	return s
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	s.mux.ServeHTTP(w, r)
}

func (s *Server) routes() {
	s.mux.HandleFunc("GET /health", s.handleHealth)
	s.mux.HandleFunc("POST /jobs", s.limiter.Middleware(s.handlePushJob))
	s.mux.HandleFunc("GET /jobs/{id}", s.handleGetJob)
	s.mux.HandleFunc("GET /jobs", s.handleListJobs)
	s.mux.Handle("GET /metrics", promhttp.Handler())
}

// RegisterHub mounts the WebSocket endpoint on GET /ws.
// Call this after NewServer if real-time events are needed.
func (s *Server) RegisterHub(hub *Hub) {
	s.mux.HandleFunc("GET /ws", hub.ServeWS)
}

// RegisterGitHubWebhook mounts POST /webhooks/github.
// The HMAC secret is read from the GITHUB_WEBHOOK_SECRET environment variable.
func (s *Server) RegisterGitHubWebhook() {
	secret := os.Getenv("GITHUB_WEBHOOK_SECRET")
	h := NewGitHubWebhookHandler(secret, s.queue, s.store)
	s.mux.Handle("POST /webhooks/github", h)
}

// GET /health
func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// POST /jobs
// Body: { "id":"...", "type":"...", "payload":..., "priority":0, "max_retries":3 }
func (s *Server) handlePushJob(w http.ResponseWriter, r *http.Request) {
	var job Job
	if err := json.NewDecoder(r.Body).Decode(&job); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON: "+err.Error())
		return
	}
	if job.ID == "" {
		writeErr(w, http.StatusBadRequest, "id is required")
		return
	}
	if job.Type == "" {
		writeErr(w, http.StatusBadRequest, "type is required")
		return
	}
	if job.MaxRetries == 0 {
		job.MaxRetries = 3
	}

	// Deduplication: if the job ID already exists, return it as-is.
	if existing, err := s.store.GetByID(job.ID); err == nil {
		slog.Info("duplicate job ignored", "job_id", job.ID)
		writeJSON(w, http.StatusOK, existing)
		return
	}

	now := time.Now()
	job.Status = StatusPending
	job.CreatedAt = now
	job.UpdatedAt = now

	// Persist first so the record exists before workers can see it.
	if err := s.store.Save(job); err != nil {
		writeErr(w, http.StatusInternalServerError, "store: "+err.Error())
		return
	}
	if err := s.queue.Push(job); err != nil {
		writeErr(w, http.StatusInternalServerError, "queue: "+err.Error())
		return
	}

	writeJSON(w, http.StatusAccepted, job)
}

// GET /jobs/{id}
func (s *Server) handleGetJob(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	job, err := s.store.GetByID(id)
	if err != nil {
		writeErr(w, http.StatusNotFound, "job not found")
		return
	}
	writeJSON(w, http.StatusOK, job)
}

// GET /jobs?status=pending|processing|done|failed
func (s *Server) handleListJobs(w http.ResponseWriter, r *http.Request) {
	var filter *Status
	if raw := r.URL.Query().Get("status"); raw != "" {
		st := Status(raw)
		filter = &st
	}
	jobs, err := s.store.List(filter)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if jobs == nil {
		jobs = []Job{}
	}
	writeJSON(w, http.StatusOK, jobs)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}
