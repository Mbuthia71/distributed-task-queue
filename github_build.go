package taskqueue

import (
	"archive/zip"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httputil"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// GitHubBuildResult holds the extracted dist directory path.
type GitHubBuildResult struct {
	DistDir string
}

// GitHubActionsBuilder offloads Node.js builds to GitHub Actions and downloads
// the resulting artifact instead of building locally (keeps VPS RAM negligible).
type GitHubActionsBuilder struct {
	token     string
	owner     string
	repo      string
	branch    string // source branch to build from
	framework FrameworkType
	envVars   map[string]string
	logf      func(string)
}

// NewGitHubActionsBuilder constructs a builder from a "owner/repo" string.
func NewGitHubActionsBuilder(token, ownerRepo, branch string, fw FrameworkType, envVars map[string]string, logf func(string)) (*GitHubActionsBuilder, error) {
	parts := strings.SplitN(ownerRepo, "/", 2)
	if len(parts) != 2 {
		return nil, fmt.Errorf("invalid repo format: %s", ownerRepo)
	}
	return &GitHubActionsBuilder{
		token:     token,
		owner:     parts[0],
		repo:      parts[1],
		branch:    branch,
		framework: fw,
		envVars:   envVars,
		logf:      logf,
	}, nil
}

// Build triggers a GitHub Actions workflow, waits for it, downloads the artifact,
// and extracts it to a temp directory.  Returns the path to the dist/ directory.
func (b *GitHubActionsBuilder) Build() (string, error) {
	b.logf("Using GitHub Actions build mode…")

	// 1. Get HEAD SHA of source branch
	headSHA, err := b.getBranchSHA(b.branch)
	if err != nil {
		return "", fmt.Errorf("get branch SHA: %w", err)
	}
	b.logf(fmt.Sprintf("HEAD SHA: %s", headSHA[:8]))

	// 2. Create a temp build branch
	buildBranch := fmt.Sprintf("sc-build-%d", time.Now().UnixMilli())

	// 3. Create the workflow file content
	workflowYAML := b.buildWorkflow()

	// 4. Push workflow file to the new branch via GitHub API (tree + commit + ref)
	if err := b.pushWorkflowBranch(headSHA, buildBranch, workflowYAML); err != nil {
		return "", fmt.Errorf("push build branch: %w", err)
	}
	defer b.deleteBranch(buildBranch) // cleanup on exit
	b.logf(fmt.Sprintf("Pushed build branch: %s", buildBranch))

	// 5. Poll for the workflow run to appear (up to 90s)
	b.logf("Waiting for GitHub Actions workflow run…")
	runID, err := b.waitForRun(buildBranch, 90*time.Second)
	if err != nil {
		return "", fmt.Errorf("wait for run: %w", err)
	}
	b.logf(fmt.Sprintf("Workflow run #%d started", runID))

	// 6. Poll for completion (up to 12 min)
	b.logf("Building on GitHub Actions (up to 12 minutes)…")
	if err := b.waitForCompletion(runID, 12*time.Minute); err != nil {
		return "", fmt.Errorf("build failed on GitHub Actions: %w", err)
	}
	b.logf("GitHub Actions build complete ✓")

	// 7. Download artifact
	b.logf("Downloading build artifact…")
	zipData, err := b.downloadArtifact(runID)
	if err != nil {
		return "", fmt.Errorf("download artifact: %w", err)
	}

	// 8. Extract to temp dir
	destDir, err := os.MkdirTemp("", "sc-gha-dist-*")
	if err != nil {
		return "", fmt.Errorf("mktemp: %w", err)
	}
	if err := extractZip(zipData, destDir); err != nil {
		os.RemoveAll(destDir)
		return "", fmt.Errorf("extract artifact: %w", err)
	}
	b.logf("Artifact extracted ✓")
	return destDir, nil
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

func (b *GitHubActionsBuilder) buildWorkflow() string {
	var envBlock strings.Builder
	for k, v := range b.envVars {
		envBlock.WriteString(fmt.Sprintf("          %s: %q\n", k, v))
	}
	return fmt.Sprintf(`name: Savannah Cloud Build
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - name: Install dependencies
        run: npm install --legacy-peer-deps
        env:
          NODE_OPTIONS: "--max-old-space-size=6144"
      - name: Build
        run: %s
        env:
          NODE_OPTIONS: "--max-old-space-size=6144"
%s      - name: Upload artifact
        uses: actions/upload-artifact@v4
        with:
          name: dist
          path: %s
          retention-days: 1
`, b.buildCommand(), envBlock.String(), b.artifactPath())
}

func (b *GitHubActionsBuilder) getBranchSHA(branch string) (string, error) {
	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/git/ref/heads/%s", b.owner, b.repo, branch)
	var resp struct {
		Object struct {
			SHA string `json:"sha"`
		} `json:"object"`
	}
	if err := b.ghGet(url, &resp); err != nil {
		return "", err
	}
	return resp.Object.SHA, nil
}

func (b *GitHubActionsBuilder) pushWorkflowBranch(headSHA, buildBranch, workflowYAML string) error {
	log.Printf("DEBUG: repo=%q owner=%q headSHA=%q (len=%d)", b.repo, b.owner, headSHA, len(headSHA))
	api := fmt.Sprintf("https://api.github.com/repos/%s/%s", b.owner, b.repo)
	log.Printf("DEBUG: api URL=%q", api)

	// Create blob
	var blobResp struct{ SHA string `json:"sha"` }
	if err := b.ghPost(api+"/git/blobs", map[string]string{
		"content":  base64.StdEncoding.EncodeToString([]byte(workflowYAML)),
		"encoding": "base64",
	}, &blobResp); err != nil {
		return fmt.Errorf("create blob: %w", err)
	}

	// Get base tree SHA
	var commitResp map[string]interface{}
	if err := b.ghGet(api+"/git/commits/"+headSHA, &commitResp); err != nil {
		return fmt.Errorf("get commit: %w", err)
	}
	commitJSON, _ := json.Marshal(commitResp)
	log.Printf("DEBUG: commit response=%s", string(commitJSON))
	treeSHA := ""
	if tree, ok := commitResp["tree"].(map[string]interface{}); ok {
		if sha, ok := tree["sha"].(string); ok {
			treeSHA = sha
		}
	}
	log.Printf("DEBUG: extracted tree SHA=%q", treeSHA)

	// Create new tree (without base_tree to test)
	var treeResp struct{ SHA string `json:"sha"` }
	if err := b.ghPost(api+"/git/trees", map[string]interface{}{
		"tree": []map[string]string{{
			"path": ".github/workflows/savannah-build.yml",
			"mode": "100644",
			"type": "blob",
			"sha":  blobResp.SHA,
		}},
	}, &treeResp); err != nil {
		return fmt.Errorf("create tree: %w", err)
	}

	// Create commit
	var newCommit struct{ SHA string `json:"sha"` }
	if err := b.ghPost(api+"/git/commits", map[string]interface{}{
		"message": "chore: savannah cloud build",
		"tree":    treeResp.SHA,
		"parents": []string{headSHA},
	}, &newCommit); err != nil {
		return fmt.Errorf("create commit: %w", err)
	}

	// Create branch ref
	var refResp interface{}
	return b.ghPost(api+"/git/refs", map[string]string{
		"ref": "refs/heads/" + buildBranch,
		"sha": newCommit.SHA,
	}, &refResp)
}

func (b *GitHubActionsBuilder) waitForRun(branch string, timeout time.Duration) (int64, error) {
	deadline := time.Now().Add(timeout)
	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/actions/runs?branch=%s&event=push&per_page=5",
		b.owner, b.repo, branch)
	for time.Now().Before(deadline) {
		time.Sleep(5 * time.Second)
		var resp struct {
			Runs []struct {
				ID int64 `json:"id"`
			} `json:"workflow_runs"`
		}
		if err := b.ghGet(url, &resp); err != nil {
			continue
		}
		if len(resp.Runs) > 0 {
			return resp.Runs[0].ID, nil
		}
	}
	return 0, fmt.Errorf("timed out waiting for workflow run after %s", timeout)
}

func (b *GitHubActionsBuilder) waitForCompletion(runID int64, timeout time.Duration) error {
	deadline := time.Now().Add(timeout)
	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/actions/runs/%d", b.owner, b.repo, runID)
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

func (b *GitHubActionsBuilder) downloadArtifact(runID int64) ([]byte, error) {
	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/actions/runs/%d/artifacts",
		b.owner, b.repo, runID)
	var resp struct {
		Artifacts []struct {
			ID   int64  `json:"id"`
			Name string `json:"name"`
		} `json:"artifacts"`
	}
	if err := b.ghGet(url, &resp); err != nil {
		return nil, err
	}
	var artifactID int64
	for _, a := range resp.Artifacts {
		if a.Name == "dist" {
			artifactID = a.ID
			break
		}
	}
	if artifactID == 0 {
		return nil, fmt.Errorf("no 'dist' artifact found in run %d", runID)
	}

	// Download redirect
	dlURL := fmt.Sprintf("https://api.github.com/repos/%s/%s/actions/artifacts/%d/zip",
		b.owner, b.repo, artifactID)
	req, _ := http.NewRequest("GET", dlURL, nil)
	req.Header.Set("Authorization", "token "+b.token)
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Accept-Encoding", "identity")
	req.Header.Set("User-Agent", "Savannah-Cloud/1.0")
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	client := &http.Client{Timeout: 5 * time.Minute}
	res, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	return io.ReadAll(res.Body)
}

func (b *GitHubActionsBuilder) deleteBranch(branch string) {
	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/git/refs/heads/%s",
		b.owner, b.repo, branch)
	req, _ := http.NewRequest("DELETE", url, nil)
	req.Header.Set("Authorization", "token "+b.token)
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Accept-Encoding", "identity")
	req.Header.Set("User-Agent", "Savannah-Cloud/1.0")
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	client := &http.Client{Timeout: 30 * time.Second}
	res, _ := client.Do(req)
	if res != nil {
		res.Body.Close()
	}
}

func (b *GitHubActionsBuilder) ghGet(url string, out interface{}) error {
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("Authorization", "token "+b.token)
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
}

func (b *GitHubActionsBuilder) ghPost(url string, body interface{}, out interface{}) error {
	raw, err := json.Marshal(body)
	if err != nil {
		return err
	}
	req, _ := http.NewRequest("POST", url, bytes.NewReader(raw))
	authHeader := "token " + b.token
	req.Header.Set("Authorization", authHeader)
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept-Encoding", "identity")
	req.Header.Set("User-Agent", "Savannah-Cloud/1.0")
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	
	// Dump raw request for debugging
	reqDump, _ := httputil.DumpRequestOut(req, true)
	log.Printf("RAW REQUEST:\n%s", reqDump)
	
	client := &http.Client{Timeout: 30 * time.Second}
	res, err := client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode >= 400 {
		b2, _ := io.ReadAll(res.Body)
		return fmt.Errorf("github API POST %s: %d %s (auth: %s...)", url, res.StatusCode, string(b2), b.token[:8])
	}
	return json.NewDecoder(res.Body).Decode(out)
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
