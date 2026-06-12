package taskqueue

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"
)

// DeploymentLogHub manages real-time deployment log streaming via SSE.
type DeploymentLogHub struct {
	clients map[string]map[*logClient]bool
	mu      sync.RWMutex
}

type logClient struct {
	w       http.ResponseWriter
	flusher http.Flusher
}

// DeploymentLogMessage is the JSON payload sent to SSE clients.
type DeploymentLogMessage struct {
	DeploymentID string    `json:"deployment_id"`
	Timestamp    time.Time `json:"timestamp"`
	Level        string    `json:"level"` // "info" | "error" | "warning"
	Message      string    `json:"message"`
}

func NewDeploymentLogHub() *DeploymentLogHub {
	return &DeploymentLogHub{
		clients: make(map[string]map[*logClient]bool),
	}
}

// Subscribe streams SSE log events to the caller until the request context is cancelled.
func (h *DeploymentLogHub) Subscribe(w http.ResponseWriter, r *http.Request, deploymentID string) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming not supported", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no") // disable nginx buffering

	c := &logClient{w: w, flusher: flusher}

	h.mu.Lock()
	if h.clients[deploymentID] == nil {
		h.clients[deploymentID] = make(map[*logClient]bool)
	}
	h.clients[deploymentID][c] = true
	h.mu.Unlock()

	defer func() {
		h.mu.Lock()
		delete(h.clients[deploymentID], c)
		if len(h.clients[deploymentID]) == 0 {
			delete(h.clients, deploymentID)
		}
		h.mu.Unlock()
	}()

	// heartbeat keeps the connection alive through proxies
	ticker := time.NewTicker(15 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case <-ticker.C:
			fmt.Fprintf(w, ": heartbeat\n\n")
			flusher.Flush()
		}
	}
}

// BroadcastLog sends a log line to all connected SSE clients for deploymentID.
func (h *DeploymentLogHub) BroadcastLog(deploymentID, level, message string) {
	h.mu.RLock()
	clients, ok := h.clients[deploymentID]
	h.mu.RUnlock()
	if !ok || len(clients) == 0 {
		return
	}

	msg := DeploymentLogMessage{
		DeploymentID: deploymentID,
		Timestamp:    time.Now(),
		Level:        level,
		Message:      message,
	}
	data, _ := json.Marshal(msg)
	line := fmt.Sprintf("data: %s\n\n", data)

	h.mu.RLock()
	defer h.mu.RUnlock()
	for c := range clients {
		fmt.Fprint(c.w, line)
		c.flusher.Flush()
	}
}
