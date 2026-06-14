package taskqueue

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// githubPushPayload contains the fields we extract from a GitHub push event.
type githubPushPayload struct {
	Ref        string `json:"ref"`
	Repository struct {
		FullName string `json:"full_name"`
	} `json:"repository"`
	HeadCommit struct {
		ID string `json:"id"`
	} `json:"head_commit"`
	Pusher struct {
		Name string `json:"name"`
	} `json:"pusher"`
}

// DeployPayload is the job payload for "git_deploy" jobs.
type DeployPayload struct {
	JobID        string        `json:"job_id,omitempty"`
	DeploymentID string        `json:"deployment_id,omitempty"`
	OrgID        string        `json:"org_id,omitempty"`
	Repo         string        `json:"repo"`
	Branch       string        `json:"branch"`
	CommitSHA    string        `json:"commit_sha"`
	Slug         string        `json:"slug,omitempty"`
	Pusher       string        `json:"pusher,omitempty"`
	Framework    FrameworkType `json:"framework,omitempty"`
}

// GitHubWebhookHandler handles POST /webhooks/github.
// It verifies the HMAC-SHA256 signature, parses push events, and enqueues a
// "git_deploy" job so Savannah Cloud can react to every push without making
// GitHub wait for the deploy pipeline to finish.
type GitHubWebhookHandler struct {
	secret []byte
	queue  Queue
	store  JobStore
}

func NewGitHubWebhookHandler(secret string, queue Queue, store JobStore) *GitHubWebhookHandler {
	return &GitHubWebhookHandler{
		secret: []byte(secret),
		queue:  queue,
		store:  store,
	}
}

func (h *GitHubWebhookHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Read the body once — required for both HMAC verification and JSON parsing.
	body, err := io.ReadAll(r.Body)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "failed to read body")
		return
	}

	// 1. Verify signature before doing anything else.
	if err := verifyGitHubSignature(h.secret, body, r.Header.Get("X-Hub-Signature-256")); err != nil {
		writeErr(w, http.StatusUnauthorized, "invalid signature")
		return
	}

	// 2. Ignore non-push events — return 200 so GitHub marks delivery as OK.
	if r.Header.Get("X-GitHub-Event") != "push" {
		w.WriteHeader(http.StatusOK)
		return
	}

	// 3. Parse push payload.
	var push githubPushPayload
	if err := json.Unmarshal(body, &push); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid push payload")
		return
	}

	// 4. Build the deploy job.
	branch := strings.TrimPrefix(push.Ref, "refs/heads/")
	repoSlug := strings.ReplaceAll(push.Repository.FullName, "/", "-")
	sha := push.HeadCommit.ID
	shaPrefix := sha
	if len(shaPrefix) > 8 {
		shaPrefix = shaPrefix[:8]
	}

	jobID := fmt.Sprintf("deploy-%s-%s", repoSlug, shaPrefix)
	deployPayload, err := json.Marshal(DeployPayload{
		JobID:     jobID,
		Repo:      push.Repository.FullName,
		Branch:    branch,
		CommitSHA: sha,
		Pusher:    push.Pusher.Name,
	})
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "failed to build payload")
		return
	}

	now := time.Now()
	job := Job{
		ID:         jobID,
		Type:       "git_deploy",
		Payload:    deployPayload,
		Status:     StatusPending,
		MaxRetries: 3,
		CreatedAt:  now,
		UpdatedAt:  now,
	}

	// 5. Dedup: if a job with the same ID already exists, skip it.
	if _, err := h.store.GetByID(jobID); err == nil {
		writeJSON(w, http.StatusAccepted, map[string]string{"job_id": jobID, "status": "duplicate_ignored"})
		return
	}
	// Persist + enqueue. Errors are absorbed so GitHub always gets 202 back;
	// a valid webhook should never cause a non-2xx that triggers a retry storm.
	_ = h.store.Save(job)
	_ = h.queue.Push(job)

	// Return immediately — the deploy pipeline runs asynchronously.
	writeJSON(w, http.StatusAccepted, map[string]string{"job_id": job.ID})
}

// verifyGitHubSignature returns nil when sigHeader is a valid HMAC-SHA256 of
// body signed with secret, using constant-time comparison to prevent timing attacks.
func verifyGitHubSignature(secret, body []byte, sigHeader string) error {
	const prefix = "sha256="
	if !strings.HasPrefix(sigHeader, prefix) {
		return fmt.Errorf("missing sha256= prefix")
	}
	sig, err := hex.DecodeString(strings.TrimPrefix(sigHeader, prefix))
	if err != nil {
		return fmt.Errorf("invalid hex in signature")
	}
	mac := hmac.New(sha256.New, secret)
	mac.Write(body)
	if !hmac.Equal(mac.Sum(nil), sig) {
		return fmt.Errorf("signature mismatch")
	}
	return nil
}
