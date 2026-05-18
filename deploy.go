package taskqueue

import (
	"encoding/json"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

// ProjectType identifies the runtime detected in a cloned repository.
type ProjectType string

const (
	ProjectNode    ProjectType = "node"
	ProjectGo      ProjectType = "go"
	ProjectPython  ProjectType = "python"
	ProjectUnknown ProjectType = "unknown"
)

// DeployResult is written back to Postgres after a successful deployment.
type DeployResult struct {
	Status string `json:"status"`
	Port   int    `json:"port"`
	URL    string `json:"url"`
}

// Commander abstracts os/exec so the deploy pipeline is testable without
// real Docker or Git installed.
type Commander interface {
	Run(dir, name string, args ...string) error
}

// osCommander is the production Commander backed by os/exec.
type osCommander struct{}

func (osCommander) Run(dir, name string, args ...string) error {
	cmd := exec.Command(name, args...)
	if dir != "" {
		cmd.Dir = dir
	}
	out, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("%s %v: %w\noutput: %s", name, args, err, string(out))
	}
	return nil
}

// Deployer executes the full git_deploy pipeline:
//
//	clone → detect → dockerfile → build → find port → run → report
type Deployer struct {
	store     JobStore
	cmd       Commander
	cloneFunc func(repo, sha, token string) (string, error) // injectable for tests
}

func newDeployer(store JobStore, cmd Commander) *Deployer {
	d := &Deployer{store: store, cmd: cmd}
	d.cloneFunc = d.cloneRepo
	return d
}

// NewDeployHandler returns a HandlerFunc wired to the full deploy pipeline.
// Pass a real PostgresStore to persist deployment results; nil store skips that step.
func NewDeployHandler(store JobStore) HandlerFunc {
	d := newDeployer(store, osCommander{})
	return func(payload []byte) error {
		var dp DeployPayload
		if err := json.Unmarshal(payload, &dp); err != nil {
			return fmt.Errorf("decode deploy payload: %w", err)
		}
		return d.Deploy(dp)
	}
}

// Deploy runs the full pipeline for a single git_deploy job.
func (d *Deployer) Deploy(dp DeployPayload) error {
	token := os.Getenv("GITHUB_TOKEN")
	if token == "" {
		return fmt.Errorf("GITHUB_TOKEN env variable not set")
	}

	// 1. Clone the repo at the exact commit SHA.
	dir, err := d.cloneFunc(dp.Repo, dp.CommitSHA, token)
	if err != nil {
		return fmt.Errorf("clone: %w", err)
	}
	defer os.RemoveAll(dir)

	// 2. Detect the project type.
	pt := detectProjectType(dir)

	// 3. Generate a Dockerfile if the repo does not already have one.
	if err := ensureDockerfile(dir, pt); err != nil {
		return fmt.Errorf("dockerfile: %w", err)
	}

	// 4. Build the Docker image.
	repoSlug := strings.ToLower(strings.ReplaceAll(dp.Repo, "/", "-"))
	sha8 := dp.CommitSHA
	if len(sha8) > 8 {
		sha8 = sha8[:8]
	}
	imageName := fmt.Sprintf("rift-%s-%s", repoSlug, sha8)
	if err := d.cmd.Run(dir, "docker", "build", "-t", imageName, "."); err != nil {
		return fmt.Errorf("docker build: %w", err)
	}

	// 5. Find a free host port in the reserved range.
	port, err := findFreePort(8100, 8999)
	if err != nil {
		return fmt.Errorf("find port: %w", err)
	}

	// 6. Run the container, mapping the found port → container port 8080.
	containerName := imageName
	if err := d.cmd.Run("", "docker", "run", "-d",
		"-p", fmt.Sprintf("%d:8080", port),
		"--name", containerName,
		"--restart", "unless-stopped",
		imageName,
	); err != nil {
		return fmt.Errorf("docker run: %w", err)
	}

	// 7. Persist the deploy result back to Postgres.
	if d.store != nil && dp.JobID != "" {
		repoName := dp.Repo[strings.LastIndex(dp.Repo, "/")+1:]
		result, _ := json.Marshal(DeployResult{
			Status: "live",
			Port:   port,
			URL:    fmt.Sprintf("http://%s.riftcloud.co.ke", repoName),
		})
		_ = d.store.UpdatePayload(dp.JobID, result)
	}

	return nil
}

// cloneRepo clones repo at commitSHA into a fresh temp directory and returns
// its path. The caller is responsible for os.RemoveAll when done.
func (d *Deployer) cloneRepo(repo, commitSHA, token string) (string, error) {
	dir, err := os.MkdirTemp("", "rift-deploy-*")
	if err != nil {
		return "", err
	}
	cloneURL := fmt.Sprintf("https://x-access-token:%s@github.com/%s.git", token, repo)
	if err := d.cmd.Run("", "git", "clone", cloneURL, dir); err != nil {
		os.RemoveAll(dir)
		return "", err
	}
	if err := d.cmd.Run(dir, "git", "checkout", commitSHA); err != nil {
		os.RemoveAll(dir)
		return "", err
	}
	return dir, nil
}

// detectProjectType checks for well-known marker files in the given directory.
// Precedence: package.json > go.mod > requirements.txt
func detectProjectType(dir string) ProjectType {
	switch {
	case fileExists(filepath.Join(dir, "package.json")):
		return ProjectNode
	case fileExists(filepath.Join(dir, "go.mod")):
		return ProjectGo
	case fileExists(filepath.Join(dir, "requirements.txt")):
		return ProjectPython
	default:
		return ProjectUnknown
	}
}

func fileExists(path string) bool {
	_, err := os.Stat(path)
	return err == nil
}

// ensureDockerfile writes a generated Dockerfile when the repo does not
// already have one. An existing Dockerfile is always left untouched.
func ensureDockerfile(dir string, pt ProjectType) error {
	dst := filepath.Join(dir, "Dockerfile")
	if fileExists(dst) {
		return nil
	}
	content, err := dockerfileFor(pt)
	if err != nil {
		return err
	}
	return os.WriteFile(dst, []byte(content), 0o644)
}

func dockerfileFor(pt ProjectType) (string, error) {
	switch pt {
	case ProjectNode:
		return nodeDockerfile, nil
	case ProjectGo:
		return goDockerfile, nil
	case ProjectPython:
		return pythonDockerfile, nil
	default:
		return "", fmt.Errorf("no Dockerfile present and project type is unknown")
	}
}

// findFreePort scans [low, high] and returns the first port that is not in use.
func findFreePort(low, high int) (int, error) {
	for port := low; port <= high; port++ {
		l, err := net.Listen("tcp", fmt.Sprintf(":%d", port))
		if err != nil {
			continue
		}
		l.Close()
		return port, nil
	}
	return 0, fmt.Errorf("no free port found in range %d-%d", low, high)
}

// --- Generated Dockerfiles ---------------------------------------------------

const nodeDockerfile = `FROM node:20-alpine
WORKDIR /app
COPY . .
RUN npm ci --production
EXPOSE 8080
CMD ["npm", "start"]
`

const goDockerfile = `FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY . .
RUN go build -o app .

FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/app .
EXPOSE 8080
CMD ["./app"]
`

const pythonDockerfile = `FROM python:3.11-slim
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
EXPOSE 8080
CMD ["python", "app.py"]
`
