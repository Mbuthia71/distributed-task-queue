package taskqueue

import (
	"log/slog"
	"net/http"
	"sync"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	// Allow all origins for dashboard clients.
	CheckOrigin: func(r *http.Request) bool { return true },
}

// client represents one connected WebSocket dashboard client.
type client struct {
	hub  *Hub
	conn *websocket.Conn
	send chan Event // buffered; dropped on overflow to avoid blocking Emit
}

// Hub manages the set of active WebSocket clients and broadcasts events to them.
// It implements EventEmitter so it can be plugged directly into PersistentQueue.
type Hub struct {
	mu      sync.RWMutex
	clients map[*client]struct{}
}

func NewHub() *Hub {
	return &Hub{clients: make(map[*client]struct{})}
}

// Emit broadcasts e to every connected client. Slow clients are skipped (their
// buffered channel is full) so a stalled dashboard never blocks the queue.
func (h *Hub) Emit(e Event) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	for c := range h.clients {
		select {
		case c.send <- e:
		default: // client too slow; drop
		}
	}
}

// ServeHTTP makes Hub satisfy http.Handler so it can be passed to
// httptest.NewServer and mounted directly on a mux.
func (h *Hub) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h.ServeWS(w, r)
}

// ServeWS upgrades an HTTP connection to WebSocket and registers the client.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		slog.Warn("ws upgrade failed", "err", err)
		return
	}
	c := &client{hub: h, conn: conn, send: make(chan Event, 64)}

	h.mu.Lock()
	h.clients[c] = struct{}{}
	h.mu.Unlock()

	go c.writePump()
	go c.readPump()
}

// Len returns the number of currently connected clients (useful in tests).
func (h *Hub) Len() int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.clients)
}

// writePump drains the send channel and writes JSON frames to the WebSocket.
func (c *client) writePump() {
	for e := range c.send {
		if err := c.conn.WriteJSON(e); err != nil {
			return
		}
	}
}

// readPump reads from the WebSocket (detecting disconnects / pong frames).
// When the connection closes it removes the client from the hub and closes
// the send channel, which causes writePump to return cleanly.
func (c *client) readPump() {
	defer func() {
		// Remove BEFORE closing the channel so Emit (which holds RLock) can
		// never send to a closed channel.
		c.hub.mu.Lock()
		delete(c.hub.clients, c)
		c.hub.mu.Unlock()
		close(c.send)
		c.conn.Close()
	}()
	c.conn.SetReadLimit(512)
	for {
		if _, _, err := c.conn.ReadMessage(); err != nil {
			break
		}
	}
}
