package taskqueue

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log/slog"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

//go:embed dashboard/public/sav.png
var savPNG []byte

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

// serveDir is the root where built Vite apps are written so nginx can pick them up.
const serveDir = "/var/deployments"

// NewViteDeployHandler returns a HandlerFunc that clones a GitHub repo,
// builds it with Node/Vite (npm ci + npm run build), injects any Supabase
// integration env vars, and writes the dist/ output to
// /var/deployments/{slug}.savannahcloud.com/ so that the nginx wildcard
// server block serves it immediately — no container restart needed.
func NewViteDeployHandler(pg *PostgresStore) HandlerFunc {
	return func(payload []byte) error {
		var dp DeployPayload
		if err := json.Unmarshal(payload, &dp); err != nil {
			return fmt.Errorf("decode deploy payload: %w", err)
		}

		token := os.Getenv("GITHUB_TOKEN")
		if token == "" {
			return fmt.Errorf("GITHUB_TOKEN env variable not set")
		}

		logf := func(msg string) {
			slog.Info("vite_deploy", "deployment_id", dp.DeploymentID, "msg", msg)
			if pg != nil && dp.DeploymentID != "" {
				_ = pg.AppendDeploymentLogs(dp.DeploymentID, msg+"\n")
			}
		}

		fail := func(err error) error {
			if pg != nil && dp.DeploymentID != "" {
				_ = pg.UpdateDeploymentStatus(dp.DeploymentID, "failed", "", "")
			}
			return err
		}

		if pg != nil && dp.DeploymentID != "" {
			_ = pg.UpdateDeploymentStatus(dp.DeploymentID, "building", "", "")
		}

		// 1. Clone repo (depth=1 for speed)
		dir, err := os.MkdirTemp("", "sc-deploy-*")
		if err != nil {
			return fail(fmt.Errorf("mktemp: %w", err))
		}
		defer os.RemoveAll(dir)

		branch := dp.Branch
		if branch == "" {
			branch = "main"
		}
		cloneURL := fmt.Sprintf("https://x-access-token:%s@github.com/%s.git", token, dp.Repo)
		logf(fmt.Sprintf("Cloning %s @ %s ...", dp.Repo, branch))
		cloneOut, err := runCapture("", "git", "clone", "--depth", "1", "--branch", branch, cloneURL, dir)
		if err != nil {
			logf(cloneOut)
			return fail(fmt.Errorf("git clone: %w", err))
		}

		// Capture HEAD SHA
		shaOut, _ := runCapture(dir, "git", "rev-parse", "HEAD")
		commitSHA := strings.TrimSpace(shaOut)

		// 2. Verify it's a Vite project
		isVite := fileExists(filepath.Join(dir, "vite.config.ts")) ||
			fileExists(filepath.Join(dir, "vite.config.js")) ||
			fileExists(filepath.Join(dir, "vite.config.mts")) ||
			fileExists(filepath.Join(dir, "vite.config.mjs"))
		if !isVite {
			if raw, err := os.ReadFile(filepath.Join(dir, "package.json")); err == nil {
				isVite = strings.Contains(string(raw), `"vite"`)
			}
		}
		if !isVite {
			logf("ERROR: no vite.config.* found — not a Vite project")
			return fail(fmt.Errorf("not a Vite project"))
		}

		// 3. Collect env vars (base OS env + per-deployment vars + Supabase integration)
		env := os.Environ()
		env = append(env, "NODE_OPTIONS=--max-old-space-size=512")

		// 3a. Per-deployment env vars (highest priority)
		if pg != nil && dp.DeploymentID != "" {
			if depVars, err := pg.GetDeploymentEnvVars(dp.DeploymentID, dp.OrgID); err == nil {
				for k, v := range depVars {
					env = append(env, k+"="+v)
					logf(fmt.Sprintf("Injecting deployment env: %s", k))
				}
			}
		}

		// 3b. Org-level Supabase integration (fallback if not overridden above)
		if pg != nil && dp.OrgID != "" {
			if intg, err := pg.GetOrgIntegrationByType(dp.OrgID, "supabase"); err == nil {
				decrypted, decErr := DecryptMap(intg.Config)
				if decErr != nil {
					logf(fmt.Sprintf("WARNING: could not decrypt integration config: %v", decErr))
					decrypted = intg.Config
				}
				for k, v := range decrypted {
					env = append(env, k+"="+v)
					logf(fmt.Sprintf("Injecting integration env: %s", k))
				}
			}
		}

		// 4 & 5. Build — GitHub Actions mode OR local npm
		buildMode := os.Getenv("BUILD_MODE")
		if buildMode == "github" && token != "" {
			// Collect plain env vars for injection into the workflow YAML
			plainVars := map[string]string{}
			if pg != nil && dp.DeploymentID != "" {
				if dv, err := pg.GetDeploymentEnvVars(dp.DeploymentID, dp.OrgID); err == nil {
					for k, v := range dv {
						plainVars[k] = v
					}
				}
			}
			if pg != nil && dp.OrgID != "" {
				if intg, err := pg.GetOrgIntegrationByType(dp.OrgID, "supabase"); err == nil {
					if dec, err := DecryptMap(intg.Config); err == nil {
						for k, v := range dec {
							if _, exists := plainVars[k]; !exists {
								plainVars[k] = v
							}
						}
					}
				}
			}
			builder, err := NewGitHubActionsBuilder(token, dp.Repo, branch, plainVars, logf)
			if err != nil {
				return fail(fmt.Errorf("github builder: %w", err))
			}
			distDir, err := builder.Build()
			if err != nil {
				return fail(fmt.Errorf("github actions build: %w", err))
			}
			defer os.RemoveAll(distDir)
			// Copy GitHub Actions dist → serve dir
			slug := dp.Slug
			if slug == "" {
				parts := strings.Split(dp.Repo, "/")
				slug = strings.ToLower(parts[len(parts)-1])
			}
			destHost := slug + ".savannahcloud.com"
			destDir := filepath.Join(serveDir, destHost)
			_ = os.RemoveAll(destDir)
			if err := os.MkdirAll(destDir, 0o755); err != nil {
				return fail(fmt.Errorf("mkdir %s: %w", destDir, err))
			}
			cpOut, err := runCapture("", "cp", "-r", distDir+"/.", destDir)
			if err != nil {
				logf(cpOut)
				return fail(fmt.Errorf("copy gha dist: %w", err))
			}
			logf(fmt.Sprintf("Deployed to %s", destDir))
			injectSavannahBadge(filepath.Join(destDir, "index.html"))
			if r2 := NewR2Client(); r2 != nil {
				bucket := R2Bucket()
				keyPrefix := destHost + "/"
				logf(fmt.Sprintf("Uploading to R2 bucket %s/%s ...", bucket, keyPrefix))
				if err := UploadDirToR2(context.Background(), r2, bucket, destDir, keyPrefix); err != nil {
					logf(fmt.Sprintf("WARNING: R2 upload failed: %v", err))
				} else {
					logf("R2 upload complete ✓")
				}
			}
			deployURL := "https://" + destHost
			if pg != nil && dp.DeploymentID != "" {
				_ = pg.UpdateDeploymentStatus(dp.DeploymentID, "live", deployURL, commitSHA)
			}
			logf(fmt.Sprintf("Live at %s", deployURL))
			return nil
		}

		// Local npm build (default)
		logf("Running npm install ...")
		ciOut, err := runCaptureEnv(dir, env, "npm", "install", "--legacy-peer-deps")
		logf(ciOut)
		if err != nil {
			return fail(fmt.Errorf("npm install: %w", err))
		}

		// 5. npm run build
		logf("Running npm run build ...")
		buildOut, err := runCaptureEnv(dir, env, "npm", "run", "build")
		logf(buildOut)
		if err != nil {
			// OOM-killer may send SIGKILL after a successful build; if dist/index.html
			// already exists the build succeeded — proceed instead of failing.
			if !fileExists(filepath.Join(dir, "dist", "index.html")) {
				return fail(fmt.Errorf("npm run build: %w", err))
			}
			logf("WARNING: build process was killed but dist/index.html exists — continuing")
		}

		// 6. Copy dist/ → /var/deployments/{slug}.savannahcloud.com/
		slug := dp.Slug
		if slug == "" {
			parts := strings.Split(dp.Repo, "/")
			slug = strings.ToLower(parts[len(parts)-1])
		}
		destHost := slug + ".savannahcloud.com"
		destDir := filepath.Join(serveDir, destHost)

		_ = os.RemoveAll(destDir)
		if err := os.MkdirAll(destDir, 0o755); err != nil {
			return fail(fmt.Errorf("mkdir %s: %w", destDir, err))
		}
		srcDist := filepath.Join(dir, "dist") + "/."
		cpOut, err := runCapture("", "cp", "-r", srcDist, destDir)
		if err != nil {
			logf(cpOut)
			return fail(fmt.Errorf("copy dist: %w", err))
		}
		logf(fmt.Sprintf("Deployed to %s", destDir))

		// 6b. Inject Savannah Cloud branding badge into index.html
		injectSavannahBadge(filepath.Join(destDir, "index.html"))

		// 7. Upload to Cloudflare R2 (non-fatal if not configured)
		if r2 := NewR2Client(); r2 != nil {
			bucket := R2Bucket()
			keyPrefix := destHost + "/"
			logf(fmt.Sprintf("Uploading to R2 bucket %s/%s ...", bucket, keyPrefix))
			if err := UploadDirToR2(context.Background(), r2, bucket, destDir, keyPrefix); err != nil {
				logf(fmt.Sprintf("WARNING: R2 upload failed: %v", err))
			} else {
				logf("R2 upload complete ✓")
			}
		}

		// 8. Update deployment record to live
		deployURL := "https://" + destHost
		if pg != nil && dp.DeploymentID != "" {
			_ = pg.UpdateDeploymentStatus(dp.DeploymentID, "live", deployURL, commitSHA)
		}
		logf(fmt.Sprintf("Live at %s", deployURL))
		return nil
	}
}

// injectSavannahBadge injects a dismissible "Powered by Savannah Cloud" badge
// into the deployed app's index.html just before </body>.
func injectSavannahBadge(indexPath string) {
	raw, err := os.ReadFile(indexPath)
	if err != nil {
		return
	}
	if bytes.Contains(raw, []byte("sc-badge")) {
		return // already injected
	}
	logoDataURL := "data:image/png;base64," + base64.StdEncoding.EncodeToString(savPNG)
	badge := `
<!-- Savannah Cloud badge -->
<style>
#sc-badge{position:fixed;bottom:18px;right:18px;z-index:99999;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
#sc-badge a{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #e5e7eb;border-radius:999px;padding:6px 14px 6px 8px;text-decoration:none;box-shadow:0 2px 10px rgba(0,0,0,.13);color:#111;font-size:12px;font-weight:600;white-space:nowrap}
#sc-badge img{height:22px;width:auto;mix-blend-mode:multiply;object-fit:contain}
#sc-badge-close{position:absolute;top:-6px;right:-6px;width:16px;height:16px;background:#6b7280;border-radius:50%;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;font-size:9px;line-height:1;padding:0}
</style>
<div id="sc-badge">
  <a href="https://savannahcloud.com" target="_blank" rel="noopener">
    <img src="` + logoDataURL + `" alt="Savannah Cloud" />
    Powered by Savannah Cloud
  </a>
  <button id="sc-badge-close" onclick="document.getElementById('sc-badge').style.display='none';localStorage.setItem('sc_badge_dismissed','1')" title="Dismiss">✕</button>
</div>
<script>if(localStorage.getItem('sc_badge_dismissed'))document.getElementById('sc-badge').style.display='none'</script>
<!-- /Savannah Cloud badge -->
`
	modified := bytes.Replace(raw, []byte("</body>"), []byte(badge+"</body>"), 1)
	if bytes.Equal(modified, raw) {
		// No </body> tag found — append at end
		modified = append(raw, []byte(badge)...)
	}
	_ = os.WriteFile(indexPath, modified, 0o644)
}

// runCapture runs a command and returns combined stdout+stderr as a string.
func runCapture(dir, name string, args ...string) (string, error) {
	cmd := exec.Command(name, args...)
	if dir != "" {
		cmd.Dir = dir
	}
	var buf bytes.Buffer
	cmd.Stdout = &buf
	cmd.Stderr = &buf
	err := cmd.Run()
	return buf.String(), err
}

// runCaptureEnv runs a command with a custom env and captures output.
func runCaptureEnv(dir string, env []string, name string, args ...string) (string, error) {
	cmd := exec.Command(name, args...)
	cmd.Dir = dir
	cmd.Env = env
	var buf bytes.Buffer
	cmd.Stdout = &buf
	cmd.Stderr = &buf
	err := cmd.Run()
	return buf.String(), err
}
