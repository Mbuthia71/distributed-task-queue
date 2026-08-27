package taskqueue

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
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
	JobID              string            `json:"job_id,omitempty"`
	DeploymentID       string            `json:"deployment_id,omitempty"`
	OrgID              string            `json:"org_id,omitempty"`
	Repo               string            `json:"repo"`
	Branch             string            `json:"branch"`
	CommitSHA          string            `json:"commit_sha"`
	Slug               string            `json:"slug,omitempty"`
	Pusher             string            `json:"pusher,omitempty"`
	Framework          FrameworkType     `json:"framework,omitempty"`
	BuildCommand       string            `json:"build_command,omitempty"`
	OutputDir          string            `json:"output_dir,omitempty"`
	EnvVars            map[string]string `json:"env_vars,omitempty"`
	IsPreview          bool              `json:"is_preview,omitempty"`
	PRNumber           int               `json:"pr_number,omitempty"`
	CustomDomain       string            `json:"custom_domain,omitempty"`
	CustomDomainVerified bool          `json:"custom_domain_verified,omitempty"`
}

// deploymentLookup is the subset of PostgresStore the webhook handler needs.
type deploymentLookup interface {
	GetDeploymentsByRepoBranch(repo, branch string) ([]Deployment, error)
	UpdateDeploymentStatus(id, status, url, commitSHA string) error
	GetDeploymentsByRepo(repo string) ([]Deployment, error)
	CreateDeployment(d Deployment) error
}

// GitHubWebhookHandler handles POST /webhooks/github.
// It verifies the HMAC-SHA256 signature, parses push events, and enqueues a
// "git_deploy" job so Savannah Cloud can react to every push without making
// GitHub wait for the deploy pipeline to finish.
type GitHubWebhookHandler struct {
	secret []byte
	queue  Queue
	store  JobStore
	pg     deploymentLookup // may be nil if no Postgres store is wired
}

func NewGitHubWebhookHandler(secret string, queue Queue, store JobStore, pg deploymentLookup) *GitHubWebhookHandler {
	return &GitHubWebhookHandler{
		secret: []byte(secret),
		queue:  queue,
		store:  store,
		pg:     pg,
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

	// 4. Resolve the pushed branch and commit.
	branch := strings.TrimPrefix(push.Ref, "refs/heads/")
	sha := push.HeadCommit.ID
	repoFull := push.Repository.FullName

	// 5. Look up every deployment registered for this repo+branch so we can
	//    enqueue targeted jobs with the correct slug, org, and deployment ID.
	var matchedIDs []string
	if h.pg != nil {
		if deps, err := h.pg.GetDeploymentsByRepoBranch(repoFull, branch); err == nil {
			for _, dep := range deps {
				shaPrefix := sha
				if len(shaPrefix) > 8 {
					shaPrefix = shaPrefix[:8]
				}
				jobID := fmt.Sprintf("deploy-%s-%s", dep.ID, shaPrefix)

				// Dedup: skip if this exact job was already queued.
				if _, err := h.store.GetByID(jobID); err == nil {
					matchedIDs = append(matchedIDs, jobID)
					continue
				}

				// Clear previous logs and mark deployment as queued.
				_ = h.pg.UpdateDeploymentStatus(dep.ID, "queued", dep.URL, "")

				payload, _ := json.Marshal(DeployPayload{
					JobID:        jobID,
					DeploymentID: dep.ID,
					OrgID:        dep.OrgID,
					Repo:         repoFull,
					Branch:       branch,
					CommitSHA:    sha,
					Slug:         dep.Slug,
					Pusher:       push.Pusher.Name,
					Framework:    dep.Framework,
				})
				now := time.Now()
				job := Job{
					ID: jobID, OrgID: dep.OrgID, Type: "git_deploy",
					Payload: payload, Status: StatusPending, MaxRetries: 3,
					CreatedAt: now, UpdatedAt: now,
				}
				_ = h.store.Save(job)
				_ = h.queue.Push(job)
				matchedIDs = append(matchedIDs, jobID)
			}
		}

		// 5b. Check if this is a PR branch and create preview deployment if enabled
		if isPRBranch(branch) {
			if mainDeps, err := h.pg.GetDeploymentsByRepoBranch(repoFull, "main"); err == nil && len(mainDeps) > 0 {
				// Use the first main deployment as template for preview
				mainDep := mainDeps[0]
				previewSlug := fmt.Sprintf("%s-pr-%s", mainDep.Slug, branch)
				
				// Check if preview deployment already exists
				if previewDeps, err := h.pg.GetDeploymentsByRepoBranch(repoFull, branch); err == nil && len(previewDeps) == 0 {
					// Create new preview deployment
					now := time.Now()
					previewDep := Deployment{
						ID:        GenerateID(),
						OrgID:     mainDep.OrgID,
						Name:      fmt.Sprintf("%s (PR: %s)", mainDep.Name, branch),
						Repo:      repoFull,
						Branch:    branch,
						Slug:      previewSlug,
						Status:    "queued",
						Framework: mainDep.Framework,
						CreatedAt: now,
						UpdatedAt: now,
					}
					
					if err := h.pg.CreateDeployment(previewDep); err == nil {
						// Enqueue preview deployment job
						shaPrefix := sha
						if len(shaPrefix) > 8 {
							shaPrefix = shaPrefix[:8]
						}
						jobID := fmt.Sprintf("preview-%s-%s", previewDep.ID, shaPrefix)
						
						payload, _ := json.Marshal(DeployPayload{
							JobID:        jobID,
							DeploymentID: previewDep.ID,
							OrgID:        previewDep.OrgID,
							Repo:         repoFull,
							Branch:       branch,
							CommitSHA:    sha,
							Slug:         previewSlug,
							Pusher:       push.Pusher.Name,
							Framework:    mainDep.Framework,
							IsPreview:    true,
						})
						
						job := Job{
							ID: jobID, OrgID: previewDep.OrgID, Type: "git_deploy",
							Payload: payload, Status: StatusPending, MaxRetries: 3,
							CreatedAt: now, UpdatedAt: now,
						}
						_ = h.store.Save(job)
						_ = h.queue.Push(job)
					}
				}
			}
		}
	}

	// 6. Fallback: no Postgres or no registered deployments — enqueue a generic
	//    job derived from the repo name so the pipeline still runs.
	if len(matchedIDs) == 0 {
		repoSlug := strings.ToLower(strings.ReplaceAll(repoFull, "/", "-"))
		shaPrefix := sha
		if len(shaPrefix) > 8 {
			shaPrefix = shaPrefix[:8]
		}
		jobID := fmt.Sprintf("deploy-%s-%s", repoSlug, shaPrefix)
		if _, err := h.store.GetByID(jobID); err != nil {
			payload, _ := json.Marshal(DeployPayload{
				JobID: jobID, Repo: repoFull, Branch: branch,
				CommitSHA: sha, Pusher: push.Pusher.Name,
			})
			now := time.Now()
			job := Job{
				ID: jobID, Type: "git_deploy", Payload: payload,
				Status: StatusPending, MaxRetries: 3,
				CreatedAt: now, UpdatedAt: now,
			}
			_ = h.store.Save(job)
			_ = h.queue.Push(job)
			matchedIDs = append(matchedIDs, jobID)
		}
	}

	// Return immediately — the deploy pipeline runs asynchronously.
	writeJSON(w, http.StatusAccepted, map[string]any{"job_ids": matchedIDs})
}

// verifyGitHubSignature returns nil when sigHeader is a valid HMAC-SHA256 of
// body signed with secret, using constant-time comparison to prevent timing attacks.
func verifyGitHubSignature(secret []byte, body []byte, sig string) error {
	if sig == "" {
		return errors.New("missing signature")
	}
	expectedSig := "sha256=" + hex.EncodeToString(hmacSHA256(secret, body))
	if !hmac.Equal([]byte(sig), []byte(expectedSig)) {
		return errors.New("signature mismatch")
	}
	return nil
}

func hmacSHA256(secret []byte, data []byte) []byte {
	h := hmac.New(sha256.New, secret)
	h.Write(data)
	return h.Sum(nil)
}

// isPRBranch checks if a branch name indicates it's a pull request branch
func isPRBranch(branch string) bool {
	// Common PR branch patterns: "pr-123", "feature/...", "bugfix/...", "hotfix/...", "develop", "staging"
	prPatterns := []string{"pr-", "feature/", "bugfix/", "hotfix/", "develop", "staging", "release/"}
	
	lowerBranch := strings.ToLower(branch)
	for _, pattern := range prPatterns {
		if strings.HasPrefix(lowerBranch, pattern) {
			return true
		}
	}
	
	// Also consider any branch that's not main/master as a potential PR branch
	return branch != "main" && branch != "master"
}
