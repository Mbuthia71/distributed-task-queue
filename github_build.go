package taskqueue

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

// GitHubBuildResult holds the build output.
// For static builds: DistDir is the path to the extracted dist directory.
// For docker builds: ImageTarPath is the path to the docker image tar file.
type GitHubBuildResult struct {
	DistDir      string // For static builds: path to extracted dist directory.
	ImageTarPath string // For docker builds: path to the docker image tar file (legacy).
	ImageName    string // For docker builds: unique loaded image tag (savannah-<slug>:<runID>).
	TempDir      string // Temp directory to clean up after docker load
	BuildMode    string // "static" or "docker"
}

// GitHubActionsBuilder offloads Node.js builds to GitHub Actions and downloads
// the resulting artifact instead of building locally (keeps VPS RAM negligible).
type GitHubActionsBuilder struct {
	dispatchToken    string // token that dispatches the runner workflow
	repoToken        string // token that checks out the customer repository
	owner            string
	repo             string
	branch           string // source branch to build from
	subdirectory     string // path within repo for monorepo support
	framework        FrameworkType
	envVars          map[string]string
	logf             func(string)
	buildMode        string // "static" or "docker", set during dispatchWorkflow
	customBuildCmd   string // custom build command override
	imageSlug        string // names the unique image tag; defaults to the repo name
}

// SetImageSlug overrides the slug used to build the unique Docker image tag.
// Callers should pass the deployment/stack-service slug so the tag is traceable.
func (b *GitHubActionsBuilder) SetImageSlug(slug string) {
	b.imageSlug = slug
}

// retryWithBackoff executes a function with exponential backoff retry.
// maxRetries: maximum number of retry attempts
// initialDelay: initial delay before first retry
// maxDelay: maximum delay between retries
func retryWithBackoff(maxRetries int, initialDelay, maxDelay time.Duration, fn func() error) error {
	var lastErr error
	delay := initialDelay

	for i := 0; i <= maxRetries; i++ {
		err := fn()
		if err == nil {
			return nil
		}
		lastErr = err

		// Don't retry on the last attempt
		if i == maxRetries {
			break
		}

		// Exponential backoff with jitter
		time.Sleep(delay)
		delay = time.Duration(math.Min(float64(delay)*2, float64(maxDelay)))
	}
	return lastErr
}

// NewGitHubActionsBuilder constructs a builder from a "owner/repo" string.
// dispatchToken is used to trigger the Savannah runner workflow;
// repoToken is used by the runner to check out the customer repository.
func NewGitHubActionsBuilder(dispatchToken, repoToken, ownerRepo, branch, subdirectory string, fw FrameworkType, envVars map[string]string, logf func(string)) (*GitHubActionsBuilder, error) {
	parts := strings.SplitN(ownerRepo, "/", 2)
	if len(parts) != 2 {
		return nil, fmt.Errorf("invalid repo format: %s", ownerRepo)
	}
	return &GitHubActionsBuilder{
		dispatchToken:  dispatchToken,
		repoToken:      repoToken,
		owner:          parts[0],
		repo:           parts[1],
		branch:         branch,
		subdirectory:   subdirectory,
		framework:      fw,
		envVars:        envVars,
		logf:           logf,
		customBuildCmd: "",
	}, nil
}

// SetCustomBuildCommand sets a custom build command to override framework defaults
func (b *GitHubActionsBuilder) SetCustomBuildCommand(cmd string) {
	b.customBuildCmd = cmd
}

// Build triggers a GitHub Actions workflow on the Savannah runner repo (avoids needing
// the 'workflow' OAuth scope on the customer's repo), waits for it, downloads the
// artifact, and extracts it to a temp directory. Returns GitHubBuildResult.
func (b *GitHubActionsBuilder) Build() (*GitHubBuildResult, error) {
	b.logf("Using GitHub Actions build mode…")

	dispatchTime := time.Now().Add(-2 * time.Second) // small buffer for clock skew
	if err := b.dispatchWorkflow(); err != nil {
		return nil, fmt.Errorf("dispatch workflow: %w", err)
	}
	b.logf("Dispatched Savannah Cloud runner workflow")

	// Poll for the workflow run to appear (up to 90s)
	b.logf("Waiting for GitHub Actions workflow run…")
	runID, err := b.waitForRun(dispatchTime, 90*time.Second)
	if err != nil {
		return nil, fmt.Errorf("wait for run: %w", err)
	}
	b.logf(fmt.Sprintf("Workflow run #%d started", runID))

	// 6. Poll for completion (up to 12 min)
	b.logf("Building on GitHub Actions (up to 12 minutes)…")
	if err := b.waitForCompletion(runID, 12*time.Minute); err != nil {
		return nil, fmt.Errorf("build failed on GitHub Actions: %w", err)
	}
	b.logf("GitHub Actions build complete ✓")

	// 7. Download artifact from R2 (build output is uploaded there by the runner
	// workflow instead of GitHub Actions artifact storage, to avoid filling up
	// GitHub's storage quota).
	b.logf("Downloading build artifact from R2…")
	result := &GitHubBuildResult{BuildMode: b.buildMode}

	if b.buildMode == "docker" {
		// Stream the raw docker image tar directly into docker load stdin (no RAM buffering).
		imageName, err := b.loadDockerImageFromR2(runID)
		if err != nil {
			return nil, fmt.Errorf("load docker image: %w", err)
		}
		result.ImageName = imageName
		b.logf(fmt.Sprintf("Docker image loaded: %s", imageName))
		b.deleteR2Artifact(runID)
	} else {
		artifactData, err := b.downloadArtifactFromR2(runID)
		if err != nil {
			return nil, fmt.Errorf("download artifact: %w", err)
		}
		// Extract static site zip to temp dir
		destDir, err := os.MkdirTemp("", "sc-gha-dist-*")
		if err != nil {
			return nil, fmt.Errorf("mktemp: %w", err)
		}
		if err := extractZip(artifactData, destDir); err != nil {
			os.RemoveAll(destDir)
			return nil, fmt.Errorf("extract artifact: %w", err)
		}
		result.DistDir = destDir
		b.logf("Artifact extracted ✓")
		b.deleteR2Artifact(runID)
	}

	return result, nil
}

// buildCommand returns the shell command used to build this framework.
func (b *GitHubActionsBuilder) buildCommand() string {
	switch b.framework {
	case FrameworkNext:
		return "npx next build"
	default:
		return "npm run build"
	}
}

// artifactPath returns the directory that should be uploaded as the build artifact.
func (b *GitHubActionsBuilder) artifactPath() string {
	switch b.framework {
	case FrameworkNext:
		return "out/"
	case FrameworkCRA:
		return "build/"
	case FrameworkTanStackStart:
		return ".output/public/"
	default: // Vite, TanStack Router, etc.
		return "dist/"
	}
}

// runnerOwner/runnerRepo identify the Savannah-owned repo that hosts the reusable
// build runner workflow (.github/workflows/savannah-runner.yml). Using our own repo
// avoids ever needing the restricted 'workflow' OAuth scope on customer repos, since
// we trigger it via workflow_dispatch instead of pushing workflow files to their repo.
func (b *GitHubActionsBuilder) runnerOwner() string {
	if v := os.Getenv("GITHUB_RUNNER_OWNER"); v != "" {
		return v
	}
	return "Mbuthia71"
}

func (b *GitHubActionsBuilder) runnerRepo() string {
	if v := os.Getenv("GITHUB_RUNNER_REPO"); v != "" {
		return v
	}
	return "distributed-task-queue"
}

// dispatchWorkflow triggers the Savannah runner workflow via workflow_dispatch,
// passing the customer repo/branch/build command/output dir as inputs. No files
// are written to the customer's repo, so no 'workflow' scope is required.
// Uses retry with exponential backoff for transient failures.
// Automatically detects Dockerfile and uses docker mode if present.
func (b *GitHubActionsBuilder) dispatchWorkflow() error {
	return retryWithBackoff(3, 1*time.Second, 10*time.Second, func() error {
		url := fmt.Sprintf("https://api.github.com/repos/%s/%s/actions/workflows/savannah-runner.yml/dispatches",
			b.runnerOwner(), b.runnerRepo())

		// Detect if we should use docker mode
		buildMode := "static"
		if b.hasDockerfile() {
			buildMode = "docker"
		}
		b.buildMode = buildMode // Store for later use in Build()

		var out interface{}
		rootDir := "."
		if b.subdirectory != "" {
			rootDir = b.subdirectory
		}
		inputs := map[string]string{
			"target_repo":   fmt.Sprintf("%s/%s", b.owner, b.repo),
			"target_branch": b.branch,
			"build_mode":    buildMode,
			"root_dir":      rootDir,
			"repo_token":    b.repoToken,
		}
		if b.framework != "" {
			inputs["framework"] = string(b.framework)
		}

		// Pass stack environment variables as JSON so the runner can inject them
		// into the build (e.g. Next.js t3-env validation at build time).
		if len(b.envVars) > 0 {
			envJSON, err := json.Marshal(b.envVars)
			if err != nil {
				return fmt.Errorf("marshal env vars: %w", err)
			}
			inputs["env_vars"] = string(envJSON)
		}

		// For SSR frameworks (TanStack Start, Nuxt) and Python frameworks (Django, FastAPI),
		// force builder to "dockerfile" so the workflow uses framework-specific Dockerfiles
		// instead of nixpacks, which often fails to detect start commands
		if b.framework == FrameworkTanStackStart || b.framework == FrameworkNuxt ||
			b.framework == FrameworkDjango || b.framework == FrameworkFastAPI || b.framework == FrameworkPython {
			inputs["builder"] = "dockerfile"
		}

		// Check for tutorial/example repos that aren't suitable for deployment
		// These repos often lack proper entry points or are meant for learning
		if b.isTutorialRepo() {
			b.logf("WARNING: This appears to be a tutorial/example repository which may not be suitable for production deployment")
		}

		if buildMode == "static" {
			// Use custom build command if provided, otherwise use framework default
			if b.customBuildCmd != "" {
				inputs["build_command"] = b.customBuildCmd
			} else {
				inputs["build_command"] = b.buildCommand()
			}
			inputs["output_dir"] = b.artifactPath()
		} else {
			inputs["dockerfile_path"] = "Dockerfile"
			// Add build target for monorepo systems like NX
			if b.framework == FrameworkNX || b.framework == FrameworkTurborepo || b.framework == FrameworkLerna {
				// Extract service name from subdirectory for build target
				if b.subdirectory != "" {
					// Convert path like "apps/authorization-service" to "authorization-service"
					parts := strings.Split(b.subdirectory, "/")
					serviceName := parts[len(parts)-1]
					inputs["build_target"] = serviceName
				}
			}
		}

		return b.ghPost(url, map[string]interface{}{
			"ref": "master",
			"inputs": inputs,
		}, &out)
	})
}

// hasDockerfile checks if the repo has a Dockerfile by checking the GitHub API.
// Returns true if Dockerfile exists or if we can't determine (defaults to docker for safety).
// Also defaults to docker mode for backend frameworks that typically use Docker.
func (b *GitHubActionsBuilder) hasDockerfile() bool {
	dockerfilePath := "Dockerfile"
	if b.subdirectory != "" {
		dockerfilePath = fmt.Sprintf("%s/Dockerfile", b.subdirectory)
	}
	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/contents/%s", b.owner, b.repo, dockerfilePath)
	var resp struct {
		Name string `json:"name"`
	}
	err := b.ghGet(url, &resp)
	// If we can't check (private repo, etc.), default to docker mode
	if err != nil {
		// Check if it's a 404 (file doesn't exist) vs other errors
		if strings.Contains(err.Error(), "404") {
			// No Dockerfile found - check if this is a backend framework that typically uses Docker
			// Backend frameworks (Django, FastAPI, Laravel, NestJS, SpringBoot) usually need Docker
			// SSR frameworks (TanStack Start, Nuxt, Next.js SSR) also need Docker since they're not static
			// Also default to Docker mode for unknown frameworks (safety)
			switch b.framework {
			// Backend frameworks — always need a server process, never static.
			// SvelteKit, Remix, and Astro default to SSR output (server-rendered
			// build with no dist/ artifact) unless the customer explicitly
			// configured a static adapter; routing them through the static
			// npm-build path produces a build with nothing at output_dir and a
			// deployment that serves nothing. FrameworkPython (generic, e.g.
			// Flask) was previously missing here too — it would attempt
			// "npm run build" against a repo with no package.json and fail
			// immediately.
			case FrameworkDjango, FrameworkFastAPI, FrameworkPython, FrameworkLaravel, FrameworkNestJS, FrameworkSpringBoot, FrameworkGo, FrameworkRust,
				FrameworkTanStackStart, FrameworkNuxt, FrameworkNextSSR, FrameworkSvelteKit, FrameworkRemix, FrameworkAstro,
				FrameworkUnknown, FrameworkType("auto"), FrameworkType(""):
				return true // Backend frameworks / SSR frameworks / unresolved "auto": default to docker mode
			default:
				return false // Static frontend frameworks (Vite, CRA, Next static-export): use static mode
			}
		}
		return true // Other error: default to docker mode for safety
	}
	// File exists: use docker mode
	return true
}

// isTutorialRepo checks if the repository appears to be a tutorial or example project
// that may not be suitable for production deployment.
func (b *GitHubActionsBuilder) isTutorialRepo() bool {
	// Check repo name for common tutorial patterns
	tutorialKeywords := []string{
		"tutorial", "example", "demo", "sample", "starter", "template",
		"learn", "guide", "intro", "beginner", "getting-started",
		"spring-guides", "complete", "initial",
	}
	repoName := strings.ToLower(b.repo)
	for _, keyword := range tutorialKeywords {
		if strings.Contains(repoName, keyword) {
			return true
		}
	}
	return false
}

// dispatchMatrixWorkflow triggers a matrix workflow for monorepo builds.
// It passes a JSON-encoded list of services as a matrix input.
func (b *GitHubActionsBuilder) dispatchMatrixWorkflow(services []Service) error {
	return retryWithBackoff(3, 1*time.Second, 10*time.Second, func() error {
		url := fmt.Sprintf("https://api.github.com/repos/%s/%s/actions/workflows/savannah-runner.yml/dispatches",
			b.runnerOwner(), b.runnerRepo())
		
		// Convert services to JSON for matrix input
		servicesJSON, err := json.Marshal(services)
		if err != nil {
			return fmt.Errorf("marshal services: %w", err)
		}
		
		var out interface{}
		return b.ghPost(url, map[string]interface{}{
			"ref": "master",
			"inputs": map[string]string{
				"target_repo":   fmt.Sprintf("%s/%s", b.owner, b.repo),
				"target_branch": b.branch,
				"services":      string(servicesJSON),
				"matrix_mode":   "true",
			},
		}, &out)
	})
}

func (b *GitHubActionsBuilder) waitForRun(after time.Time, timeout time.Duration) (int64, error) {
	deadline := time.Now().Add(timeout)
	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/actions/workflows/savannah-runner.yml/runs?event=workflow_dispatch&per_page=5",
		b.runnerOwner(), b.runnerRepo())
	for time.Now().Before(deadline) {
		time.Sleep(5 * time.Second)
		var resp struct {
			Runs []struct {
				ID        int64     `json:"id"`
				CreatedAt time.Time `json:"created_at"`
			} `json:"workflow_runs"`
		}
		if err := b.ghGet(url, &resp); err != nil {
			continue
		}
		for _, run := range resp.Runs {
			if run.CreatedAt.After(after) {
				return run.ID, nil
			}
		}
	}
	return 0, fmt.Errorf("timed out waiting for workflow run after %s", timeout)
}

// waitForMatrixCompletion waits for all matrix jobs to complete.
// Returns a map of service name to completion status.
func (b *GitHubActionsBuilder) waitForMatrixCompletion(runID int64, services []Service, timeout time.Duration) (map[string]bool, error) {
	deadline := time.Now().Add(timeout)
	results := make(map[string]bool)
	
	for _, svc := range services {
		results[svc.Name] = false
	}
	
	for time.Now().Before(deadline) {
		time.Sleep(5 * time.Second)
		url := fmt.Sprintf("https://api.github.com/repos/%s/%s/actions/runs/%d/jobs",
			b.runnerOwner(), b.runnerRepo(), runID)
		
		var resp struct {
			Jobs []struct {
				Name   string `json:"name"`
				Status string `json:"status"`
				Conclusion string `json:"conclusion"`
			} `json:"jobs"`
		}
		
		if err := b.ghGet(url, &resp); err != nil {
			continue
		}
		
		// Check each job against our services
		for _, job := range resp.Jobs {
			for _, svc := range services {
				if strings.Contains(job.Name, svc.Name) {
					if job.Status == "completed" {
						results[svc.Name] = job.Conclusion == "success"
					}
				}
			}
		}
		
		// Check if all are complete
		allComplete := true
		for _, complete := range results {
			if !complete {
				allComplete = false
				break
			}
		}
		if allComplete {
			return results, nil
		}
	}
	
	return results, fmt.Errorf("timed out waiting for matrix completion after %s", timeout)
}

func (b *GitHubActionsBuilder) waitForCompletion(runID int64, timeout time.Duration) error {
	deadline := time.Now().Add(timeout)
	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/actions/runs/%d", b.runnerOwner(), b.runnerRepo(), runID)
	for time.Now().Before(deadline) {
		time.Sleep(10 * time.Second)
		var resp struct {
			Status     string `json:"status"`
			Conclusion string `json:"conclusion"`
		}
		if err := b.ghGet(url, &resp); err != nil {
			continue
		}
		b.logf(fmt.Sprintf("  GitHub Actions: status=%s", resp.Status))
		if resp.Status == "completed" {
			if resp.Conclusion == "success" {
				return nil
			}
			return fmt.Errorf("workflow concluded with: %s", resp.Conclusion)
		}
	}
	return fmt.Errorf("timed out waiting for GitHub Actions build after %s", timeout)
}

// r2ArtifactKey returns the R2 object key the runner workflow uploads the build
// output to for a given run. Static builds upload a zipped dist/ dir; docker
// builds upload the raw `docker save` tar.
func (b *GitHubActionsBuilder) r2ArtifactKey(runID int64) string {
	if b.buildMode == "docker" {
		return fmt.Sprintf("builds/%d/image.tar", runID)
	}
	return fmt.Sprintf("builds/%d/dist.zip", runID)
}

// downloadArtifactFromR2 fetches the build output uploaded by the runner
// workflow directly from Cloudflare R2, bypassing GitHub Actions artifact
// storage entirely (which has limited quota and was filling up).
func (b *GitHubActionsBuilder) downloadArtifactFromR2(runID int64) ([]byte, error) {
	client := NewR2Client()
	if client == nil {
		return nil, fmt.Errorf("R2 client not configured (missing R2_ENDPOINT/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY)")
	}
	key := b.r2ArtifactKey(runID)
	bucket := R2Bucket()

	var data []byte
	err := retryWithBackoff(6, 2*time.Second, 15*time.Second, func() error {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
		defer cancel()
		out, err := client.GetObject(ctx, &s3.GetObjectInput{
			Bucket: aws.String(bucket),
			Key:    aws.String(key),
		})
		if err != nil {
			// The runner may still be uploading; retry until it lands.
			return fmt.Errorf("get object s3://%s/%s: %w", bucket, key, err)
		}
		defer out.Body.Close()
		data, err = io.ReadAll(out.Body)
		return err
	})
	if err != nil {
		return nil, err
	}
	if len(data) == 0 {
		return nil, fmt.Errorf("empty artifact downloaded from s3://%s/%s", bucket, key)
	}
	return data, nil
}

// loadDockerImageFromR2 streams the docker image tar directly into `docker load`
// to avoid buffering multi-GB tars in memory on small worker nodes.
func (b *GitHubActionsBuilder) loadDockerImageFromR2(runID int64) (string, error) {
	client := NewR2Client()
	if client == nil {
		return "", fmt.Errorf("R2 client not configured (missing R2_ENDPOINT/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY)")
	}
	key := b.r2ArtifactKey(runID)
	bucket := R2Bucket()

	var imageName string
	err := retryWithBackoff(6, 2*time.Second, 15*time.Second, func() error {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
		defer cancel()
		out, err := client.GetObject(ctx, &s3.GetObjectInput{
			Bucket: aws.String(bucket),
			Key:    aws.String(key),
		})
		if err != nil {
			return fmt.Errorf("get object s3://%s/%s: %w", bucket, key, err)
		}
		defer out.Body.Close()

		cmd := exec.Command("docker", "load")
		cmd.Stdin = out.Body
		output, err := cmd.CombinedOutput()
		if err != nil {
			return fmt.Errorf("docker load: %w\noutput: %s", err, string(output))
		}
		for _, line := range strings.Split(string(output), "\n") {
			if strings.Contains(line, "Loaded image:") {
				imageName = strings.TrimSpace(strings.TrimPrefix(line, "Loaded image:"))
				break
			}
		}
		if imageName == "" {
			return fmt.Errorf("could not extract image name from docker load output: %s", string(output))
		}
		return nil
	})
	if err != nil {
		return "", err
	}

	// The runner workflow tags every build "riftcloud-build:latest", which is a
	// single shared tag on this host. Two projects building in sequence would
	// overwrite each other and a deploy could start a completely unrelated app.
	// Immediately retag to something unique and drop the shared tag.
	slug := b.imageSlug
	if slug == "" {
		slug = b.repo
	}
	unique := uniqueImageTag(slug, runID)
	if unique != imageName {
		if tagOut, err := runCapture("", "docker", "tag", imageName, unique); err != nil {
			return "", fmt.Errorf("retag %s -> %s: %w\noutput: %s", imageName, unique, err, tagOut)
		}
		// Untag the shared name so a later deploy cannot resolve a stale image
		// through it. The image data survives via the unique tag.
		if strings.HasPrefix(imageName, "riftcloud-build:") {
			_, _ = runCapture("", "docker", "rmi", imageName)
		}
		b.logf(fmt.Sprintf("Retagged build image %s -> %s", imageName, unique))
		imageName = unique
	}

	if !imageExistsLocally(imageName) {
		return "", fmt.Errorf("image %s missing after docker load", imageName)
	}
	return imageName, nil
}

// deleteR2Artifact best-effort removes the build artifact from R2 once it has
// been successfully downloaded, so temporary build output doesn't accumulate.
func (b *GitHubActionsBuilder) deleteR2Artifact(runID int64) {
	client := NewR2Client()
	if client == nil {
		return
	}
	key := b.r2ArtifactKey(runID)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if _, err := client.DeleteObject(ctx, &s3.DeleteObjectInput{
		Bucket: aws.String(R2Bucket()),
		Key:    aws.String(key),
	}); err != nil {
		b.logf(fmt.Sprintf("warning: failed to clean up R2 artifact %s: %v", key, err))
	}
}


func (b *GitHubActionsBuilder) ghGet(url string, out interface{}) error {
	return retryWithBackoff(3, 1*time.Second, 10*time.Second, func() error {
		req, _ := http.NewRequest("GET", url, nil)
		req.Header.Set("Authorization", "token "+b.dispatchToken)
		req.Header.Set("Accept", "application/vnd.github+json")
		req.Header.Set("Accept-Encoding", "identity")
		req.Header.Set("User-Agent", "Savannah-Cloud/1.0")
		req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
		client := &http.Client{Timeout: 30 * time.Second}
		res, err := client.Do(req)
		if err != nil {
			return err
		}
		defer res.Body.Close()
		if res.StatusCode >= 400 {
			body, _ := io.ReadAll(res.Body)
			return fmt.Errorf("github API %s: %d %s", url, res.StatusCode, string(body))
		}
		return json.NewDecoder(res.Body).Decode(out)
	})
}

func (b *GitHubActionsBuilder) ghPost(url string, body interface{}, out interface{}) error {
	return retryWithBackoff(3, 1*time.Second, 10*time.Second, func() error {
		raw, err := json.Marshal(body)
		if err != nil {
			return err
		}
		req, _ := http.NewRequest("POST", url, bytes.NewReader(raw))
		authHeader := "Bearer " + b.dispatchToken
		req.Header.Set("Authorization", authHeader)
		req.Header.Set("Accept", "application/vnd.github+json")
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Accept-Encoding", "identity")
		req.Header.Set("User-Agent", "Savannah-Cloud/1.0")
		req.Header.Set("X-GitHub-Api-Version", "2022-11-28")

		client := &http.Client{Timeout: 30 * time.Second}
		res, err := client.Do(req)
		if err != nil {
			return err
		}
		defer res.Body.Close()
		b2, _ := io.ReadAll(res.Body)
		if res.StatusCode >= 400 {
			return fmt.Errorf("github API POST %s: %d (body=%s)", url, res.StatusCode, string(b2))
		}
		if res.StatusCode == http.StatusNoContent || out == nil {
			return nil
		}
		if len(b2) == 0 {
			return nil
		}
		return json.Unmarshal(b2, out)
	})
}

// extractZip extracts a zip archive (as []byte) into destDir.
func extractZip(data []byte, destDir string) error {
	r, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return err
	}
	for _, f := range r.File {
		target := filepath.Join(destDir, f.Name)
		if !strings.HasPrefix(target, filepath.Clean(destDir)+string(os.PathSeparator)) {
			continue // zip slip protection
		}
		if f.FileInfo().IsDir() {
			os.MkdirAll(target, 0o755)
			continue
		}
		if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
			return err
		}
		rc, err := f.Open()
		if err != nil {
			return err
		}
		out, err := os.Create(target)
		if err != nil {
			rc.Close()
			return err
		}
		_, err = io.Copy(out, rc)
		out.Close()
		rc.Close()
		if err != nil {
			return err
		}
	}
	return nil
}
