package taskqueue

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
)

// mockStore is an in-memory JobStore used in API tests.
type mockStore struct {
	mu   sync.Mutex
	jobs map[string]Job
}

func newMockStore() *mockStore { return &mockStore{jobs: make(map[string]Job)} }

func (m *mockStore) Save(job Job) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.jobs[job.ID] = job
	return nil
}

func (m *mockStore) UpdateStatus(jobID string, status Status, retries int) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	j, ok := m.jobs[jobID]
	if !ok {
		return ErrJobNotFound
	}
	j.Status = status
	if retries >= 0 {
		j.Retries = retries
	}
	m.jobs[jobID] = j
	return nil
}

func (m *mockStore) GetByID(id string) (Job, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	j, ok := m.jobs[id]
	if !ok {
		return Job{}, ErrJobNotFound
	}
	return j, nil
}

func (m *mockStore) UpdatePayload(jobID string, payload []byte) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	j, ok := m.jobs[jobID]
	if !ok {
		return ErrJobNotFound
	}
	j.Payload = payload
	m.jobs[jobID] = j
	return nil
}

func (m *mockStore) List(filter *Status) ([]Job, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Job
	for _, j := range m.jobs {
		if filter == nil || j.Status == *filter {
			out = append(out, j)
		}
	}
	return out, nil
}

// newTestServer builds a Server backed by a MemoryQueue and a mockStore.
func newTestServer(t *testing.T) (*Server, *mockStore) {
	t.Helper()
	store := newMockStore()
	srv := NewServer(NewMemoryQueue(), store)
	return srv, store
}

func TestHealthEndpoint(t *testing.T) {
	srv, _ := newTestServer(t)
	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var body map[string]string
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if body["status"] != "ok" {
		t.Fatalf("expected status=ok, got %q", body["status"])
	}
}

func TestPushJobEndpoint(t *testing.T) {
	srv, store := newTestServer(t)

	payload := `{"id":"job-api-1","type":"send_email","payload":"eyJ0byI6InVzZXJAZXhhbXBsZS5jb20ifQ==","max_retries":3}`
	req := httptest.NewRequest(http.MethodPost, "/jobs", bytes.NewBufferString(payload))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)

	if rec.Code != http.StatusAccepted {
		t.Fatalf("expected 202, got %d — body: %s", rec.Code, rec.Body.String())
	}

	// Job must exist in the store.
	j, err := store.GetByID("job-api-1")
	if err != nil {
		t.Fatalf("GetByID: %v", err)
	}
	if j.Status != StatusPending {
		t.Fatalf("expected status pending, got %q", j.Status)
	}
}

func TestPushJobMissingFields(t *testing.T) {
	srv, _ := newTestServer(t)

	cases := []struct {
		name string
		body string
	}{
		{"missing id", `{"type":"send_email"}`},
		{"missing type", `{"id":"x"}`},
		{"invalid json", `not-json`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/jobs", bytes.NewBufferString(tc.body))
			rec := httptest.NewRecorder()
			srv.ServeHTTP(rec, req)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected 400, got %d", rec.Code)
			}
		})
	}
}

func TestGetJobEndpoint(t *testing.T) {
	srv, store := newTestServer(t)
	_ = store.Save(Job{ID: "job-get-1", Type: "generate_pdf", Status: StatusDone})

	req := httptest.NewRequest(http.MethodGet, "/jobs/job-get-1", nil)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var j Job
	if err := json.NewDecoder(rec.Body).Decode(&j); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if j.ID != "job-get-1" {
		t.Fatalf("unexpected job ID %q", j.ID)
	}
}

func TestGetJobNotFound(t *testing.T) {
	srv, _ := newTestServer(t)
	req := httptest.NewRequest(http.MethodGet, "/jobs/nonexistent", nil)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", rec.Code)
	}
}

func TestListJobsEndpoint(t *testing.T) {
	srv, store := newTestServer(t)
	_ = store.Save(Job{ID: "j1", Type: "send_email", Status: StatusPending})
	_ = store.Save(Job{ID: "j2", Type: "send_email", Status: StatusDone})
	_ = store.Save(Job{ID: "j3", Type: "generate_pdf", Status: StatusFailed})

	t.Run("list all", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/jobs", nil)
		rec := httptest.NewRecorder()
		srv.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d", rec.Code)
		}
		var jobs []Job
		json.NewDecoder(rec.Body).Decode(&jobs)
		if len(jobs) != 3 {
			t.Fatalf("expected 3 jobs, got %d", len(jobs))
		}
	})

	t.Run("filter by status=done", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/jobs?status=done", nil)
		rec := httptest.NewRecorder()
		srv.ServeHTTP(rec, req)
		var jobs []Job
		json.NewDecoder(rec.Body).Decode(&jobs)
		if len(jobs) != 1 {
			t.Fatalf("expected 1 done job, got %d", len(jobs))
		}
		if jobs[0].Status != StatusDone {
			t.Fatalf("unexpected status %q", jobs[0].Status)
		}
	})

	t.Run("filter by status=failed", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/jobs?status=failed", nil)
		rec := httptest.NewRecorder()
		srv.ServeHTTP(rec, req)
		var jobs []Job
		json.NewDecoder(rec.Body).Decode(&jobs)
		if len(jobs) != 1 || jobs[0].ID != "j3" {
			t.Fatalf("expected failed job j3, got %+v", jobs)
		}
	})
}

func TestPersistentQueueSyncsToStore(t *testing.T) {
	store := newMockStore()
	inner := NewMemoryQueue()
	pq := NewPersistentQueue(inner, store)
	w := NewWorker(pq)

	w.Register("noop", func(payload []byte) error { return nil })

	job := Job{ID: "pq-1", Type: "noop", MaxRetries: 3}
	_ = store.Save(job)
	_ = pq.Push(job)

	_ = w.ProcessOne(context.Background())

	j, err := store.GetByID("pq-1")
	if err != nil {
		t.Fatalf("GetByID: %v", err)
	}
	if j.Status != StatusDone {
		t.Fatalf("expected status done after ack, got %q", j.Status)
	}
}

func TestPersistentQueueSyncsFailToStore(t *testing.T) {
	store := newMockStore()
	inner := NewMemoryQueue()
	pq := NewPersistentQueue(inner, store)
	w := NewWorker(pq)

	w.Register("failing", func(payload []byte) error {
		return errors.New("force-fail")
	})

	job := Job{ID: "pq-2", Type: "failing", MaxRetries: 1}
	_ = store.Save(job)
	_ = pq.Push(job)

	_ = w.ProcessOne(context.Background())

	j, _ := store.GetByID("pq-2")
	if j.Status != StatusFailed {
		t.Fatalf("expected status failed after exhausted retries, got %q", j.Status)
	}
}
