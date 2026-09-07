package taskqueue

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

const testWebhookSecret = "test-secret-key"

// mockDeploymentLookup satisfies deploymentLookup (and the optional
// GetGitHubAppInstallationByAccount lookup handlePush type-asserts for) with
// no configured deployments, so every push exercises the org-level fallback
// path — exactly what a repo with a GitHub App installed but no explicit
// deployment configured yet looks like in production.
type mockDeploymentLookup struct {
	orgID string
}

func (m *mockDeploymentLookup) GetDeploymentsByRepoBranch(repo, branch string) ([]Deployment, error) {
	return nil, nil
}
func (m *mockDeploymentLookup) UpdateDeploymentStatus(id, status, url, commitSHA string) error {
	return nil
}
func (m *mockDeploymentLookup) GetDeploymentsByRepo(repo string) ([]Deployment, error) {
	return nil, nil
}
func (m *mockDeploymentLookup) CreateDeployment(d Deployment) error { return nil }
func (m *mockDeploymentLookup) GetGitHubAppInstallationByAccount(login string) (*GitHubAppInstallation, error) {
	return &GitHubAppInstallation{ID: "inst-1", OrgID: m.orgID, AccountLogin: login}, nil
}

// sign produces the X-Hub-Signature-256 header value for body signed with secret.
func sign(secret, body string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(body))
	return "sha256=" + hex.EncodeToString(mac.Sum(nil))
}

// pushPayload is a minimal GitHub push event body.
const pushPayload = `{
	"ref": "refs/heads/main",
	"repository": {"full_name": "savannah-cloud/core"},
	"head_commit": {"id": "abc123def456"},
	"pusher": {"name": "dev"}
}`

// newWebhookHandler builds a handler with a MemoryQueue and mockStore for tests.
func newWebhookHandler(t *testing.T) (*GitHubWebhookHandler, *MemoryQueue, *mockStore) {
	t.Helper()
	q := NewMemoryQueue()
	s := newMockStore()
	h := NewGitHubWebhookHandler(testWebhookSecret, q, s, &mockDeploymentLookup{orgID: "test-org"})
	return h, q, s
}

func TestWebhookRejectsInvalidSignature(t *testing.T) {
	h, _, _ := newWebhookHandler(t)

	req := httptest.NewRequest(http.MethodPost, "/webhooks/github", bytes.NewBufferString(pushPayload))
	req.Header.Set("X-GitHub-Event", "push")
	req.Header.Set("X-Hub-Signature-256", "sha256=badhex")
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", rec.Code)
	}
}

func TestWebhookRejectsMissingSignature(t *testing.T) {
	h, _, _ := newWebhookHandler(t)

	req := httptest.NewRequest(http.MethodPost, "/webhooks/github", bytes.NewBufferString(pushPayload))
	req.Header.Set("X-GitHub-Event", "push")
	// No X-Hub-Signature-256 header.
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", rec.Code)
	}
}

func TestWebhookIgnoresNonPushEvents(t *testing.T) {
	h, _, store := newWebhookHandler(t)

	body := `{"action":"opened"}`
	req := httptest.NewRequest(http.MethodPost, "/webhooks/github", bytes.NewBufferString(body))
	req.Header.Set("X-GitHub-Event", "pull_request")
	req.Header.Set("X-Hub-Signature-256", sign(testWebhookSecret, body))
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for non-push event, got %d", rec.Code)
	}
	jobs, _ := store.List(nil)
	if len(jobs) != 0 {
		t.Fatalf("expected no jobs queued for non-push event, got %d", len(jobs))
	}
}

func TestWebhookPushEventQueuesDeployJob(t *testing.T) {
	h, q, store := newWebhookHandler(t)

	req := httptest.NewRequest(http.MethodPost, "/webhooks/github", bytes.NewBufferString(pushPayload))
	req.Header.Set("X-GitHub-Event", "push")
	req.Header.Set("X-Hub-Signature-256", sign(testWebhookSecret, pushPayload))
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusAccepted {
		t.Fatalf("expected 202, got %d — body: %s", rec.Code, rec.Body.String())
	}

	// Response must contain the job ID.
	var resp map[string][]string
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	ids, ok := resp["job_ids"]
	if !ok || len(ids) == 0 {
		t.Fatal("response missing job_ids")
	}
	jobID := ids[0]

	// Job must be in the store.
	j, err := store.GetByID(jobID)
	if err != nil {
		t.Fatalf("job not in store: %v", err)
	}
	if j.Type != "git_deploy" {
		t.Fatalf("expected type git_deploy, got %q", j.Type)
	}

	// Job must be in the queue.
	popped, err := q.Pop(context.Background())
	if err != nil {
		t.Fatalf("queue is empty: %v", err)
	}
	if popped.ID != jobID {
		t.Fatalf("queue job ID %q != response job ID %q", popped.ID, jobID)
	}

	// Deploy payload must have correct fields.
	var deploy DeployPayload
	if err := json.Unmarshal(popped.Payload, &deploy); err != nil {
		t.Fatalf("unmarshal deploy payload: %v", err)
	}
	if deploy.Repo != "savannah-cloud/core" {
		t.Fatalf("unexpected repo %q", deploy.Repo)
	}
	if deploy.Branch != "main" {
		t.Fatalf("unexpected branch %q", deploy.Branch)
	}
	if deploy.CommitSHA != "abc123def456" {
		t.Fatalf("unexpected commit SHA %q", deploy.CommitSHA)
	}
	if deploy.Pusher != "dev" {
		t.Fatalf("unexpected pusher %q", deploy.Pusher)
	}
}

func TestWebhookBranchExtraction(t *testing.T) {
	cases := []struct {
		name           string
		ref            string
		expectedBranch string
	}{
		{"main branch", "refs/heads/main", "main"},
		{"feature branch", "refs/heads/feature/my-feature", "feature/my-feature"},
		{"release branch", "refs/heads/release/v1.0", "release/v1.0"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			body := `{"ref":"` + tc.ref + `","repository":{"full_name":"org/repo"},"head_commit":{"id":"deadbeef1234"},"pusher":{"name":"alice"}}`
			h, _, store := newWebhookHandler(t)

			req := httptest.NewRequest(http.MethodPost, "/webhooks/github", bytes.NewBufferString(body))
			req.Header.Set("X-GitHub-Event", "push")
			req.Header.Set("X-Hub-Signature-256", sign(testWebhookSecret, body))
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)

			if rec.Code != http.StatusAccepted {
				t.Fatalf("expected 202, got %d", rec.Code)
			}

			var resp map[string][]string
			if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
				t.Fatalf("decode response: %v", err)
			}
			ids, ok := resp["job_ids"]
			if !ok || len(ids) == 0 {
				t.Fatalf("response missing job_ids")
			}

			j, err := store.GetByID(ids[0])
			if err != nil {
				t.Fatalf("job not found: %v", err)
			}
			var d DeployPayload
			json.Unmarshal(j.Payload, &d)
			if d.Branch != tc.expectedBranch {
				t.Fatalf("expected branch %q, got %q", tc.expectedBranch, d.Branch)
			}
		})
	}
}
