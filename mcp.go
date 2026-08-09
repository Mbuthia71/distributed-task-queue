package taskqueue

import "context"

// MCP (Model Context Protocol) server for Savannah Cloud.
//
// Transport:  POST /mcp            — JSON-RPC 2.0 request/response
//             GET  /mcp/sse        — Server-Sent Events stream for tool results
//
// Auth:       X-API-Key or Bearer API key (same as the job API)
//
// Capabilities exposed to LLM agents:
//   Tools:     list_deployments, create_deployment, delete_deployment,
//              get_logs, set_env_vars, redeploy
//   Resources: savannah://deployments, savannah://deployment/{id}

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

// ── JSON-RPC 2.0 wire types ──────────────────────────────────────────────────

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
	ID      any             `json:"id"`
}

type rpcResponse struct {
	JSONRPC string `json:"jsonrpc"`
	Result  any    `json:"result,omitempty"`
	Error   *rpcError `json:"error,omitempty"`
	ID      any    `json:"id"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

func rpcOK(id any, result any) rpcResponse {
	return rpcResponse{JSONRPC: "2.0", Result: result, ID: id}
}

func rpcErr(id any, code int, msg string) rpcResponse {
	return rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: code, Message: msg}, ID: id}
}

// ── Tool / Resource descriptors ──────────────────────────────────────────────

var mcpTools = []map[string]any{
	{
		"name":        "list_deployments",
		"description": "List all deployments for the authenticated organisation.",
		"inputSchema": map[string]any{
			"type":       "object",
			"properties": map[string]any{},
		},
	},
	{
		"name":        "create_deployment",
		"description": "Trigger a new deployment from a GitHub repository.",
		"inputSchema": map[string]any{
			"type": "object",
			"properties": map[string]any{
				"repo":   map[string]any{"type": "string", "description": "owner/repo"},
				"branch": map[string]any{"type": "string", "description": "branch name (default: main)"},
				"name":   map[string]any{"type": "string", "description": "display name"},
				"slug":   map[string]any{"type": "string", "description": "subdomain slug (e.g. myapp → myapp.savannahcloud.com)"},
			},
			"required": []string{"repo"},
		},
	},
	{
		"name":        "delete_deployment",
		"description": "Permanently delete a deployment and its files.",
		"inputSchema": map[string]any{
			"type":       "object",
			"properties": map[string]any{"id": map[string]any{"type": "string"}},
			"required":   []string{"id"},
		},
	},
	{
		"name":        "get_logs",
		"description": "Retrieve the full build log for a deployment.",
		"inputSchema": map[string]any{
			"type":       "object",
			"properties": map[string]any{"id": map[string]any{"type": "string"}},
			"required":   []string{"id"},
		},
	},
	{
		"name":        "set_env_vars",
		"description": "Set environment variables for a deployment (applied on next build).",
		"inputSchema": map[string]any{
			"type": "object",
			"properties": map[string]any{
				"id":   map[string]any{"type": "string"},
				"vars": map[string]any{"type": "object", "additionalProperties": map[string]any{"type": "string"}},
			},
			"required": []string{"id", "vars"},
		},
	},
	{
		"name":        "redeploy",
		"description": "Re-trigger the latest build for an existing deployment.",
		"inputSchema": map[string]any{
			"type":       "object",
			"properties": map[string]any{"id": map[string]any{"type": "string"}},
			"required":   []string{"id"},
		},
	},
}

var mcpResources = []map[string]any{
	{
		"uri":         "savannah://deployments",
		"name":        "All Deployments",
		"description": "Live list of all deployments for the authenticated org.",
		"mimeType":    "application/json",
	},
}

// ── Handlers ─────────────────────────────────────────────────────────────────

// POST /mcp
func (s *Server) handleMCP(w http.ResponseWriter, r *http.Request) {
	orgID, _ := OrgIDFromCtx(r.Context())

	var req rpcRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusOK, rpcErr(nil, -32700, "parse error"))
		return
	}
	if req.JSONRPC != "2.0" {
		writeJSON(w, http.StatusOK, rpcErr(req.ID, -32600, "invalid request"))
		return
	}

	pg, _ := s.tenants.(*PostgresStore)

	switch req.Method {

	case "initialize":
		writeJSON(w, http.StatusOK, rpcOK(req.ID, map[string]any{
			"protocolVersion": "2024-11-05",
			"serverInfo":      map[string]any{"name": "savannah-cloud", "version": "1.0.0"},
			"capabilities": map[string]any{
				"tools":     map[string]any{"listChanged": false},
				"resources": map[string]any{"listChanged": false},
			},
		}))

	case "tools/list":
		writeJSON(w, http.StatusOK, rpcOK(req.ID, map[string]any{"tools": mcpTools}))

	case "resources/list":
		writeJSON(w, http.StatusOK, rpcOK(req.ID, map[string]any{"resources": mcpResources}))

	case "resources/read":
		var p struct {
			URI string `json:"uri"`
		}
		if err := json.Unmarshal(req.Params, &p); err != nil {
			writeJSON(w, http.StatusOK, rpcErr(req.ID, -32602, "invalid params"))
			return
		}
		if p.URI == "savannah://deployments" && pg != nil {
			deps, _ := pg.ListDeployments(context.Background(), orgID, 100, 0)
			raw, _ := json.Marshal(deps)
			writeJSON(w, http.StatusOK, rpcOK(req.ID, map[string]any{
				"contents": []map[string]any{{
					"uri":      p.URI,
					"mimeType": "application/json",
					"text":     string(raw),
				}},
			}))
			return
		}
		writeJSON(w, http.StatusOK, rpcErr(req.ID, -32602, "unknown resource: "+p.URI))

	case "tools/call":
		s.mcpCallTool(w, req, orgID, pg)

	default:
		writeJSON(w, http.StatusOK, rpcErr(req.ID, -32601, "method not found: "+req.Method))
	}
}

func (s *Server) mcpCallTool(w http.ResponseWriter, req rpcRequest, orgID string, pg *PostgresStore) {
	var call struct {
		Name      string          `json:"name"`
		Arguments json.RawMessage `json:"arguments"`
	}
	if err := json.Unmarshal(req.Params, &call); err != nil {
		writeJSON(w, http.StatusOK, rpcErr(req.ID, -32602, "invalid params"))
		return
	}

	toolResult := func(content string) rpcResponse {
		return rpcOK(req.ID, map[string]any{
			"content": []map[string]any{{"type": "text", "text": content}},
		})
	}
	toolErr := func(msg string) rpcResponse {
		return rpcOK(req.ID, map[string]any{
			"content": []map[string]any{{"type": "text", "text": "Error: " + msg}},
			"isError": true,
		})
	}

	switch call.Name {

	case "list_deployments":
		if pg == nil {
			writeJSON(w, http.StatusOK, toolErr("store not available"))
			return
		}
		deps, err := pg.ListDeployments(context.Background(), orgID, 100, 0)
		if err != nil {
			writeJSON(w, http.StatusOK, toolErr(err.Error()))
			return
		}
		raw, _ := json.MarshalIndent(deps, "", "  ")
		writeJSON(w, http.StatusOK, toolResult(string(raw)))

	case "create_deployment":
		var args struct {
			Repo   string `json:"repo"`
			Branch string `json:"branch"`
			Name   string `json:"name"`
			Slug   string `json:"slug"`
		}
		if err := json.Unmarshal(call.Arguments, &args); err != nil || args.Repo == "" {
			writeJSON(w, http.StatusOK, toolErr("repo is required"))
			return
		}
		if args.Branch == "" {
			args.Branch = "main"
		}
		dep := Deployment{
			ID:        GenerateID(),
			OrgID:     orgID,
			Name:      args.Name,
			Repo:      args.Repo,
			Branch:    args.Branch,
			Slug:      args.Slug,
			Status:    "queued",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		}
		if dep.Name == "" {
			dep.Name = dep.Repo
		}
		if pg == nil {
			writeJSON(w, http.StatusOK, toolErr("store not available"))
			return
		}
		if err := pg.CreateDeployment(dep); err != nil {
			writeJSON(w, http.StatusOK, toolErr(err.Error()))
			return
		}
		payload, _ := json.Marshal(DeployPayload{
			DeploymentID: dep.ID,
			OrgID:        orgID,
			Repo:         dep.Repo,
			Branch:       dep.Branch,
			Slug:         dep.Slug,
		})
		_ = s.queue.Push(Job{
			ID: GenerateID(), Type: "git_deploy",
			Payload: payload, Status: StatusPending,
			CreatedAt: time.Now(), UpdatedAt: time.Now(),
		})
		writeJSON(w, http.StatusOK, toolResult(fmt.Sprintf(
			"Deployment %s queued. URL will be: https://%s.savannahcloud.com", dep.ID, dep.Slug)))

	case "delete_deployment":
		var args struct{ ID string `json:"id"` }
		if err := json.Unmarshal(call.Arguments, &args); err != nil || args.ID == "" {
			writeJSON(w, http.StatusOK, toolErr("id is required"))
			return
		}
		if pg == nil {
			writeJSON(w, http.StatusOK, toolErr("store not available"))
			return
		}
		if err := pg.DeleteDeployment(context.Background(), args.ID, orgID, "system"); err != nil {
			writeJSON(w, http.StatusOK, toolErr(err.Error()))
			return
		}
		writeJSON(w, http.StatusOK, toolResult("Deployment "+args.ID+" deleted."))

	case "get_logs":
		var args struct{ ID string `json:"id"` }
		if err := json.Unmarshal(call.Arguments, &args); err != nil || args.ID == "" {
			writeJSON(w, http.StatusOK, toolErr("id is required"))
			return
		}
		if pg == nil {
			writeJSON(w, http.StatusOK, toolErr("store not available"))
			return
		}
		dep, err := pg.GetDeployment(args.ID, orgID)
		if err != nil {
			writeJSON(w, http.StatusOK, toolErr("deployment not found"))
			return
		}
		logs := dep.BuildLogs
		if logs == "" {
			logs = "(no build logs yet)"
		}
		writeJSON(w, http.StatusOK, toolResult(logs))

	case "set_env_vars":
		var args struct {
			ID   string            `json:"id"`
			Vars map[string]string `json:"vars"`
		}
		if err := json.Unmarshal(call.Arguments, &args); err != nil || args.ID == "" {
			writeJSON(w, http.StatusOK, toolErr("id and vars are required"))
			return
		}
		if pg == nil {
			writeJSON(w, http.StatusOK, toolErr("store not available"))
			return
		}
		if err := pg.SetDeploymentEnvVars(context.Background(), args.ID, orgID, args.Vars); err != nil {
			writeJSON(w, http.StatusOK, toolErr(err.Error()))
			return
		}
		writeJSON(w, http.StatusOK, toolResult(fmt.Sprintf(
			"Set %d env vars on deployment %s. Redeploy to apply.", len(args.Vars), args.ID)))

	case "redeploy":
		var args struct{ ID string `json:"id"` }
		if err := json.Unmarshal(call.Arguments, &args); err != nil || args.ID == "" {
			writeJSON(w, http.StatusOK, toolErr("id is required"))
			return
		}
		if pg == nil {
			writeJSON(w, http.StatusOK, toolErr("store not available"))
			return
		}
		dep, err := pg.GetDeployment(args.ID, orgID)
		if err != nil {
			writeJSON(w, http.StatusOK, toolErr("deployment not found"))
			return
		}
		_ = pg.UpdateDeploymentStatus(context.Background(), dep.ID, "queued", dep.URL, dep.CommitSHA)
		payload, _ := json.Marshal(DeployPayload{
			DeploymentID: dep.ID, OrgID: orgID,
			Repo: dep.Repo, Branch: dep.Branch, Slug: dep.Slug,
		})
		_ = s.queue.Push(Job{
			ID: GenerateID(), Type: "git_deploy",
			Payload: payload, Status: StatusPending,
			CreatedAt: time.Now(), UpdatedAt: time.Now(),
		})
		writeJSON(w, http.StatusOK, toolResult("Redeploy queued for deployment "+dep.ID))

	default:
		writeJSON(w, http.StatusOK, toolErr("unknown tool: "+call.Name))
	}
}

// GET /mcp/sse — minimal SSE keep-alive stream.
// LLM clients that require SSE transport can connect here; for now it just
// sends a heartbeat every 15 s so the connection stays alive.
func (s *Server) handleMCPSSE(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)

	flusher, ok := w.(http.Flusher)
	if !ok {
		return
	}

	// Send server info on connect
	info, _ := json.Marshal(map[string]any{
		"type":   "server_info",
		"server": "savannah-cloud",
		"tools":  len(mcpTools),
	})
	fmt.Fprintf(w, "data: %s\n\n", info)
	flusher.Flush()

	tick := time.NewTicker(15 * time.Second)
	defer tick.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case t := <-tick.C:
			fmt.Fprintf(w, "data: {\"type\":\"ping\",\"ts\":%d}\n\n", t.Unix())
			flusher.Flush()
		}
	}
}
