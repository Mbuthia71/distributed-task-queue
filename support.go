package taskqueue

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"time"

	"github.com/google/uuid"
)

type SupportTicket struct {
	ID          string    `json:"id"`
	OrgID       string    `json:"org_id"`
	UserID      string    `json:"user_id"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	Category    string    `json:"category"`
	Priority    string    `json:"priority"`
	Status      string    `json:"status"`
	AssignedTo  *string   `json:"assigned_to"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
	ResolvedAt  *time.Time `json:"resolved_at"`
}

type SupportMessage struct {
	ID         string    `json:"id"`
	TicketID   string    `json:"ticket_id"`
	UserID     string    `json:"user_id"`
	Message    string    `json:"message"`
	IsInternal bool      `json:"is_internal"`
	CreatedAt  time.Time `json:"created_at"`
}

type SupportAttachment struct {
	ID        string    `json:"id"`
	MessageID string    `json:"message_id"`
	FileName  string    `json:"file_name"`
	FileURL   string    `json:"file_url"`
	FileSize  int       `json:"file_size"`
	CreatedAt time.Time `json:"created_at"`
}

// CreateTicket creates a new support ticket
func (s *Server) handleCreateSupportTicket(w http.ResponseWriter, r *http.Request) {
	org := r.Context().Value("org").(*Org)
	user := r.Context().Value("user").(*User)

	var req struct {
		Title       string `json:"title"`
		Description string `json:"description"`
		Category    string `json:"category"`
		Priority    string `json:"priority"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request"})
		return
	}

	if req.Title == "" || req.Description == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "title and description required"})
		return
	}

	if req.Category == "" {
		req.Category = "general"
	}
	if req.Priority == "" {
		req.Priority = "medium"
	}

	pg, ok := s.store.(*PostgresStore)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database not available"})
		return
	}

	ticket := SupportTicket{
		ID:          uuid.New().String(),
		OrgID:       org.ID,
		UserID:      user.ID,
		Title:       req.Title,
		Description: req.Description,
		Category:    req.Category,
		Priority:    req.Priority,
		Status:      "open",
		CreatedAt:   time.Now(),
		UpdatedAt:   time.Now(),
	}

	_, err := pg.db.Exec(`
		INSERT INTO support_tickets (id, org_id, user_id, title, description, category, priority, status, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
	`, ticket.ID, ticket.OrgID, ticket.UserID, ticket.Title, ticket.Description, ticket.Category, ticket.Priority, ticket.Status, ticket.CreatedAt, ticket.UpdatedAt)

	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to create ticket"})
		return
	}

	writeJSON(w, http.StatusCreated, ticket)
}

// ListTickets lists all support tickets for an organization
func (s *Server) handleListSupportTickets(w http.ResponseWriter, r *http.Request) {
	org := r.Context().Value("org").(*Org)

	pg, ok := s.store.(*PostgresStore)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database not available"})
		return
	}

	status := r.URL.Query().Get("status")
	query := `SELECT id, org_id, user_id, title, description, category, priority, status, assigned_to, created_at, updated_at, resolved_at FROM support_tickets WHERE org_id=$1`
	args := []interface{}{org.ID}

	if status != "" {
		query += ` AND status=$2`
		args = append(args, status)
	}

	query += ` ORDER BY created_at DESC LIMIT 100`

	rows, err := pg.db.Query(query, args...)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to fetch tickets"})
		return
	}
	defer rows.Close()

	var tickets []SupportTicket
	for rows.Next() {
		var t SupportTicket
		if err := rows.Scan(&t.ID, &t.OrgID, &t.UserID, &t.Title, &t.Description, &t.Category, &t.Priority, &t.Status, &t.AssignedTo, &t.CreatedAt, &t.UpdatedAt, &t.ResolvedAt); err != nil {
			continue
		}
		tickets = append(tickets, t)
	}

	if tickets == nil {
		tickets = []SupportTicket{}
	}

	writeJSON(w, http.StatusOK, tickets)
}

// GetTicket gets a specific support ticket
func (s *Server) handleGetSupportTicket(w http.ResponseWriter, r *http.Request) {
	org := r.Context().Value("org").(*Org)
	ticketID := r.PathValue("id")

	pg, ok := s.store.(*PostgresStore)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database not available"})
		return
	}

	var t SupportTicket
	err := pg.db.QueryRow(`
		SELECT id, org_id, user_id, title, description, category, priority, status, assigned_to, created_at, updated_at, resolved_at
		FROM support_tickets WHERE id=$1 AND org_id=$2
	`, ticketID, org.ID).Scan(&t.ID, &t.OrgID, &t.UserID, &t.Title, &t.Description, &t.Category, &t.Priority, &t.Status, &t.AssignedTo, &t.CreatedAt, &t.UpdatedAt, &t.ResolvedAt)

	if err == sql.ErrNoRows {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "ticket not found"})
		return
	}
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to fetch ticket"})
		return
	}

	writeJSON(w, http.StatusOK, t)
}

// UpdateTicketStatus updates a ticket's status
func (s *Server) handleUpdateTicketStatus(w http.ResponseWriter, r *http.Request) {
	org := r.Context().Value("org").(*Org)
	ticketID := r.PathValue("id")

	pg, ok := s.store.(*PostgresStore)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database not available"})
		return
	}

	var req struct {
		Status string `json:"status"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request"})
		return
	}

	validStatuses := map[string]bool{"open": true, "in_progress": true, "resolved": true, "closed": true}
	if !validStatuses[req.Status] {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid status"})
		return
	}

	var resolvedAt *time.Time
	if req.Status == "resolved" {
		now := time.Now()
		resolvedAt = &now
	}

	_, err := pg.db.Exec(`
		UPDATE support_tickets SET status=$1, updated_at=$2, resolved_at=$3 WHERE id=$4 AND org_id=$5
	`, req.Status, time.Now(), resolvedAt, ticketID, org.ID)

	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to update ticket"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

// AddMessage adds a message to a support ticket
func (s *Server) handleAddSupportMessage(w http.ResponseWriter, r *http.Request) {
	org := r.Context().Value("org").(*Org)
	user := r.Context().Value("user").(*User)
	ticketID := r.PathValue("id")

	pg, ok := s.store.(*PostgresStore)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database not available"})
		return
	}

	var req struct {
		Message    string `json:"message"`
		IsInternal bool   `json:"is_internal"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request"})
		return
	}

	if req.Message == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "message required"})
		return
	}

	// Verify ticket exists and belongs to org
	var exists bool
	pg.db.QueryRow(`SELECT EXISTS(SELECT 1 FROM support_tickets WHERE id=$1 AND org_id=$2)`, ticketID, org.ID).Scan(&exists)
	if !exists {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "ticket not found"})
		return
	}

	msg := SupportMessage{
		ID:         uuid.New().String(),
		TicketID:   ticketID,
		UserID:     user.ID,
		Message:    req.Message,
		IsInternal: req.IsInternal,
		CreatedAt:  time.Now(),
	}

	_, err := pg.db.Exec(`
		INSERT INTO support_messages (id, ticket_id, user_id, message, is_internal, created_at)
		VALUES ($1, $2, $3, $4, $5, $6)
	`, msg.ID, msg.TicketID, msg.UserID, msg.Message, msg.IsInternal, msg.CreatedAt)

	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to add message"})
		return
	}

	// Update ticket updated_at
	pg.db.Exec(`UPDATE support_tickets SET updated_at=$1 WHERE id=$2`, time.Now(), ticketID)

	writeJSON(w, http.StatusCreated, msg)
}

// GetTicketMessages gets all messages for a ticket
func (s *Server) handleGetTicketMessages(w http.ResponseWriter, r *http.Request) {
	org := r.Context().Value("org").(*Org)
	ticketID := r.PathValue("id")

	pg, ok := s.store.(*PostgresStore)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database not available"})
		return
	}

	// Verify ticket exists
	var exists bool
	pg.db.QueryRow(`SELECT EXISTS(SELECT 1 FROM support_tickets WHERE id=$1 AND org_id=$2)`, ticketID, org.ID).Scan(&exists)
	if !exists {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "ticket not found"})
		return
	}

	rows, err := pg.db.Query(`
		SELECT id, ticket_id, user_id, message, is_internal, created_at
		FROM support_messages WHERE ticket_id=$1 ORDER BY created_at ASC
	`, ticketID)

	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to fetch messages"})
		return
	}
	defer rows.Close()

	var messages []SupportMessage
	for rows.Next() {
		var m SupportMessage
		if err := rows.Scan(&m.ID, &m.TicketID, &m.UserID, &m.Message, &m.IsInternal, &m.CreatedAt); err != nil {
			continue
		}
		messages = append(messages, m)
	}

	if messages == nil {
		messages = []SupportMessage{}
	}

	writeJSON(w, http.StatusOK, messages)
}
