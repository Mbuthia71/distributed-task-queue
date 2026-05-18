package taskqueue

import (
	"context"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

// dialHub starts a test HTTP server backed by hub and returns a connected client.
func dialHub(t *testing.T, hub *Hub) *websocket.Conn {
	t.Helper()
	ts := httptest.NewServer(hub) // Hub.ServeWS satisfies http.Handler? no — wrap it
	t.Cleanup(ts.Close)
	url := "ws" + strings.TrimPrefix(ts.URL, "http")
	conn, _, err := websocket.DefaultDialer.Dial(url, nil)
	if err != nil {
		t.Fatalf("dial ws: %v", err)
	}
	t.Cleanup(func() { conn.Close() })
	return conn
}

func TestHubBroadcastsToMultipleClients(t *testing.T) {
	hub := NewHub()
	ts := httptest.NewServer(hub)
	t.Cleanup(ts.Close)
	wsURL := "ws" + strings.TrimPrefix(ts.URL, "http")

	dial := func() *websocket.Conn {
		conn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
		if err != nil {
			t.Fatalf("dial: %v", err)
		}
		t.Cleanup(func() { conn.Close() })
		return conn
	}

	c1 := dial()
	c2 := dial()

	// Wait until both clients are registered.
	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if hub.Len() == 2 {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}
	if hub.Len() != 2 {
		t.Fatalf("expected 2 connected clients, got %d", hub.Len())
	}

	job := Job{ID: "ws-1", Type: "send_email"}
	hub.Emit(Event{Type: EventJobQueued, Job: job})

	for i, conn := range []*websocket.Conn{c1, c2} {
		conn.SetReadDeadline(time.Now().Add(time.Second))
		var e Event
		if err := conn.ReadJSON(&e); err != nil {
			t.Fatalf("client %d ReadJSON: %v", i+1, err)
		}
		if e.Type != EventJobQueued {
			t.Fatalf("client %d: expected %q, got %q", i+1, EventJobQueued, e.Type)
		}
		if e.Job.ID != "ws-1" {
			t.Fatalf("client %d: unexpected job ID %q", i+1, e.Job.ID)
		}
	}
}

func TestHubRemovesClientOnDisconnect(t *testing.T) {
	hub := NewHub()
	ts := httptest.NewServer(hub)
	t.Cleanup(ts.Close)
	wsURL := "ws" + strings.TrimPrefix(ts.URL, "http")

	conn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}

	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if hub.Len() == 1 {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}

	conn.Close()

	deadline = time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if hub.Len() == 0 {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}
	if hub.Len() != 0 {
		t.Fatalf("expected 0 clients after disconnect, got %d", hub.Len())
	}
}

func TestPersistentQueueEmitsAllEvents(t *testing.T) {
	hub := NewHub()
	ts := httptest.NewServer(hub)
	t.Cleanup(ts.Close)
	wsURL := "ws" + strings.TrimPrefix(ts.URL, "http")

	conn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	t.Cleanup(func() { conn.Close() })

	// Wait for client registration.
	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if hub.Len() == 1 {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}

	store := newMockStore()
	inner := NewMemoryQueue()
	pq := NewPersistentQueue(inner, store).WithEmitter(hub)
	w := NewWorker(pq)
	w.Register("noop", func(payload []byte) error { return nil })

	job := Job{ID: "ws-pq-1", Type: "noop", MaxRetries: 3}
	_ = store.Save(job)
	_ = pq.Push(job) // → job.queued

	readEvent := func(want string) {
		t.Helper()
		conn.SetReadDeadline(time.Now().Add(time.Second))
		var e Event
		if err := conn.ReadJSON(&e); err != nil {
			t.Fatalf("ReadJSON waiting for %q: %v", want, err)
		}
		if e.Type != want {
			t.Fatalf("expected event %q, got %q", want, e.Type)
		}
	}

	readEvent(EventJobQueued)

	_ = w.ProcessOne(context.Background()) // → job.started, job.completed

	readEvent(EventJobStarted)
	readEvent(EventJobCompleted)
}

func TestPersistentQueueEmitsJobFailedEvent(t *testing.T) {
	hub := NewHub()
	ts := httptest.NewServer(hub)
	t.Cleanup(ts.Close)
	wsURL := "ws" + strings.TrimPrefix(ts.URL, "http")

	conn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	t.Cleanup(func() { conn.Close() })

	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if hub.Len() == 1 {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}

	store := newMockStore()
	inner := NewMemoryQueue()
	pq := NewPersistentQueue(inner, store).WithEmitter(hub)
	w := NewWorker(pq)
	w.Register("failing", func(payload []byte) error {
		return errors.New("always fails")
	})

	job := Job{ID: "ws-fail-1", Type: "failing", MaxRetries: 1}
	_ = store.Save(job)
	_ = pq.Push(job)

	// Drain job.queued.
	conn.SetReadDeadline(time.Now().Add(time.Second))
	var queued Event
	conn.ReadJSON(&queued)

	_ = w.ProcessOne(context.Background()) // handler fails → job.started + job.failed

	readEvent := func(want string) Event {
		t.Helper()
		conn.SetReadDeadline(time.Now().Add(time.Second))
		var e Event
		if err := conn.ReadJSON(&e); err != nil {
			t.Fatalf("ReadJSON waiting for %q: %v", want, err)
		}
		if e.Type != want {
			t.Fatalf("expected %q, got %q", want, e.Type)
		}
		return e
	}

	readEvent(EventJobStarted)
	e := readEvent(EventJobFailed)

	if e.Job.Status != StatusFailed {
		t.Fatalf("expected job status failed in event, got %q", e.Job.Status)
	}
}
