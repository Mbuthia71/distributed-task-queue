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
		Owner    struct {
			Login string `json:"login"`
		} `json:"owner"`
	} `json:"repository"`
	HeadCommit struct {
		ID string `json:"id"`
	} `json:"head_commit"`
	Pusher struct {
		Name string `json:"name"`
	} `json:"pusher"`
	Installation struct {
		ID int64 `json:"id"`
	} `json:"installation"`
}

type githubPullRequestPayload struct {
	Action string `json:"action"`
	Number int    `json:"number"`
	PullRequest struct {
		Head struct {
			Ref string `json:"ref"`
			SHA string `json:"sha"`
		} `json:"head"`
		Base struct {
			Ref string `json:"ref"`
		} `json:"base"`
	} `json:"pull_request"`
	Repository struct {
		FullName string `json:"full_name"`
		Owner    struct {
			Login string `json:"login"`
		} `json:"owner"`
	} `json:"repository"`
	Installation struct {
		ID int64 `json:"id"`
	} `json:"installation"`
}

type githubInstallationPayload struct {
	Action       string `json:"action"`
	Installation struct {
		ID      int64 `json:"id"`
		Account struct {
			Login string `json:"login"`
			ID    int64  `json:"id"`
		} `json:"account"`
	} `json:"installation"`
	Repositories []struct {
		FullName string `json:"full_name"`
	} `json:"repositories"`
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

	// 2. Dispatch by event type.
	event := r.Header.Get("X-GitHub-Event")
	switch event {
	case "push":
		var push githubPushPayload
		if err := json.Unmarshal(body, &push); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid push payload")
			return
		}
		h.handlePush(w, push)
		return
	case "pull_request":
		var pr githubPullRequestPayload
		if err := json.Unmarshal(body, &pr); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid pull_request payload")
			return
		}
		h.handlePullRequest(w, pr)
		return
	case "installation", "installation_repositories":
		var inst githubInstallationPayload
		if err := json.Unmarshal(body, &inst); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid installation payload")
			return
		}
		h.handleInstallation(w, inst)
		return
	default:
		w.WriteHeader(http.StatusOK)
		return
	}
}

func (h *GitHubWebhookHandler) handlePush(w http.ResponseWriter, push githubPushPayload) {
	// Resolve the pushed branch and commit.
	branch := strings.TrimPrefix(push.Ref, "refs/heads/")
	sha := push.HeadCommit.ID
	repoFull := push.Repository.FullName

	// Resolve OrgID from the GitHub App installation when possible.
	orgID := ""
	if pg, ok := h.pg.(interface {
		GetGitHubAppInstallationByAccount(login string) (*GitHubAppInstallation, error)
	}); ok {
		if inst, _ := pg.GetGitHubAppInstallationByAccount(push.Repository.Owner.Login); inst != nil {
			orgID = inst.OrgID
		}
	}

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
	}

	// Fallback: if no deployments matched, use the installation org to trigger a generic job.
	if len(matchedIDs) == 0 && orgID != "" {
		repoSlug := strings.ToLower(strings.ReplaceAll(repoFull, "/", "-"))
		shaPrefix := sha
		if len(shaPrefix) > 8 {
			shaPrefix = shaPrefix[:8]
		}
		jobID := fmt.Sprintf("deploy-%s-%s", repoSlug, shaPrefix)
		if _, err := h.store.GetByID(jobID); err != nil {
			payload, _ := json.Marshal(DeployPayload{
				JobID: jobID, OrgID: orgID, Repo: repoFull, Branch: branch,
				CommitSHA: sha, Pusher: push.Pusher.Name,
			})
			now := time.Now()
			job := Job{
				ID: jobID, OrgID: orgID, Type: "git_deploy", Payload: payload,
				Status: StatusPending, MaxRetries: 3,
				CreatedAt: now, UpdatedAt: now,
			}
			_ = h.store.Save(job)
			_ = h.queue.Push(job)
			matchedIDs = append(matchedIDs, jobID)
		}
	}

	writeJSON(w, http.StatusAccepted, map[string]any{"job_ids": matchedIDs})
}

func (h *GitHubWebhookHandler) handlePullRequest(w http.ResponseWriter, pr githubPullRequestPayload) {
	if pr.Action != "opened" && pr.Action != "synchronize" && pr.Action != "reopened" {
		w.WriteHeader(http.StatusOK)
		return
	}
	if h.pg == nil {
		w.WriteHeader(http.StatusOK)
		return
	}

	repoFull := pr.Repository.FullName
	branch := pr.PullRequest.Head.Ref
	sha := pr.PullRequest.Head.SHA
	baseBranch := pr.PullRequest.Base.Ref
	prNumber := pr.Number

	mainDeps, err := h.pg.GetDeploymentsByRepoBranch(repoFull, baseBranch)
	if err != nil || len(mainDeps) == 0 {
		mainDeps, _ = h.pg.GetDeploymentsByRepoBranch(repoFull, "main")
	}
	if err != nil || len(mainDeps) == 0 {
		w.WriteHeader(http.StatusOK)
		return
	}
	mainDep := mainDeps[0]
	previewSlug := fmt.Sprintf("%s-pr-%d", mainDep.Slug, prNumber)

	var previewDeps []Deployment
	if ex, _ := h.pg.GetDeploymentsByRepoBranch(repoFull, branch); err == nil {
		previewDeps = ex
	}

	now := time.Now()
	var previewDep *Deployment
	if len(previewDeps) == 0 {
		dep := Deployment{
			ID:        GenerateID(),
			OrgID:     mainDep.OrgID,
			Name:      fmt.Sprintf("%s (PR #%d)", mainDep.Name, prNumber),
			Repo:      repoFull,
			Branch:    branch,
			Slug:      previewSlug,
			Status:    "queued",
			Framework: mainDep.Framework,
			CreatedAt: now,
			UpdatedAt: now,
		}
		if err := h.pg.CreateDeployment(dep); err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		previewDep = &dep
	} else {
		previewDep = &previewDeps[0]
		_ = h.pg.UpdateDeploymentStatus(previewDep.ID, "queued", "", "")
	}

	shaPrefix := sha
	if len(shaPrefix) > 8 {
		shaPrefix = shaPrefix[:8]
	}
	jobID := fmt.Sprintf("preview-%s-%s", previewDep.ID, shaPrefix)
	if _, err := h.store.GetByID(jobID); err == nil {
		writeJSON(w, http.StatusAccepted, map[string]any{"job_ids": []string{jobID}})
		return
	}
	payload, _ := json.Marshal(DeployPayload{
		JobID:        jobID,
		DeploymentID: previewDep.ID,
		OrgID:        mainDep.OrgID,
		Repo:         repoFull,
		Branch:       branch,
		CommitSHA:    sha,
		Slug:         previewSlug,
		Pusher:       "",
		Framework:    mainDep.Framework,
		IsPreview:    true,
		PRNumber:     prNumber,
	})
	job := Job{
		ID: jobID, OrgID: mainDep.OrgID, Type: "git_deploy",
		Payload: payload, Status: StatusPending, MaxRetries: 3,
		CreatedAt: now, UpdatedAt: now,
	}
	_ = h.store.Save(job)
	_ = h.queue.Push(job)
	writeJSON(w, http.StatusAccepted, map[string]any{"job_ids": []string{jobID}})
}

func (h *GitHubWebhookHandler) handleInstallation(w http.ResponseWriter, inst githubInstallationPayload) {
	if inst.Action != "created" && inst.Action != "added" {
		w.WriteHeader(http.StatusOK)
		return
	}
	if pg, ok := h.pg.(interface {
		GetGitHubAppInstallationByAccount(login string) (*GitHubAppInstallation, error)
		CreateGitHubAppInstallation(inst *GitHubAppInstallation) error
	}); ok {
		existing, _ := pg.GetGitHubAppInstallationByAccount(inst.Installation.Account.Login)
		if existing != nil {
			existing.InstallationID = inst.Installation.ID
			existing.UpdatedAt = time.Now()
			_ = pg.CreateGitHubAppInstallation(existing)
		}
	}
	w.WriteHeader(http.StatusOK)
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
