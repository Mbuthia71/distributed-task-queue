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
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

//go:embed assets/sav.png
var savPNG []byte

//go:embed assets/fav.png
var favPNG []byte

// ProjectType identifies the runtime detected in a cloned repository.
type ProjectType string

const (
	ProjectNode    ProjectType = "node"
	ProjectGo      ProjectType = "go"
	ProjectPython  ProjectType = "python"
	ProjectUnknown ProjectType = "unknown"
)

// FrameworkType is a more granular classification used by the static deploy pipeline.
type FrameworkType string

const (
	// Static Site Generators
	FrameworkVite         FrameworkType = "vite"         // Vite / React+Vite / Vue / Svelte+Vite
	FrameworkNext         FrameworkType = "next"         // Next.js (static-export mode)
	FrameworkNextSSR      FrameworkType = "next-ssr"     // Next.js (server-side — container needed)
	FrameworkCRA          FrameworkType = "cra"          // Create React App (react-scripts)
	FrameworkTanStackStart FrameworkType = "tanstack-start" // TanStack Start (vinxi) → .output/public/
	FrameworkNuxt         FrameworkType = "nuxt"         // Nuxt 3 (SSR/SSG)
	FrameworkSvelteKit    FrameworkType = "sveltekit"    // SvelteKit (SSR/SSG)
	FrameworkRemix        FrameworkType = "remix"        // Remix (SSR)
	FrameworkAstro        FrameworkType = "astro"        // Astro (static + SSR)
	
	// Backend Frameworks (Container-based)
	FrameworkPython       FrameworkType = "python"       // Generic Python
	FrameworkDjango       FrameworkType = "django"       // Django (Python)
	FrameworkFastAPI      FrameworkType = "fastapi"      // FastAPI (Python)
	FrameworkLaravel      FrameworkType = "laravel"      // Laravel (PHP)
	FrameworkGo           FrameworkType = "go"           // Go HTTP service
	FrameworkNestJS       FrameworkType = "nestjs"       // NestJS (Node.js)
	FrameworkSpringBoot   FrameworkType = "springboot"   // Spring Boot (Java)
	FrameworkRust         FrameworkType = "rust"         // Rust (Actix, Rocket, etc.)

	// Monorepo Build Systems
	FrameworkNX           FrameworkType = "nx"           // NX monorepo
	FrameworkTurborepo    FrameworkType = "turborepo"    // Turborepo
	FrameworkLerna       FrameworkType = "lerna"       // Lerna

	FrameworkUnknown      FrameworkType = "unknown"
)

// detectRepoFramework shallow-clones ownerRepo@branch into a temp dir and runs
// detectFramework against it (or against subdirectory, for monorepo services).
// Used by callers — like stack deploys — that never clone locally themselves
// and would otherwise have no way to know what a service actually is.
func detectRepoFramework(repoToken, ownerRepo, branch, subdirectory string) (FrameworkType, error) {
	dir, err := os.MkdirTemp("", "sc-detect-*")
	if err != nil {
		return FrameworkUnknown, fmt.Errorf("mktemp: %w", err)
	}
	defer os.RemoveAll(dir)

	cloneURL := fmt.Sprintf("https://x-access-token:%s@github.com/%s.git", repoToken, ownerRepo)
	out, err := runCapture("", "git", "clone", "--depth", "1", "--branch", branch, cloneURL, dir)
	if err != nil {
		return FrameworkUnknown, fmt.Errorf("git clone: %w\noutput: %s", err, out)
	}

	detectDir := dir
	if subdirectory != "" {
		detectDir = filepath.Join(dir, subdirectory)
	}
	return detectFramework(detectDir), nil
}

// detectFramework inspects the cloned directory and returns the most specific
// framework type, used to choose build command and output directory.
func detectFramework(dir string) FrameworkType {
	// 1. Rust Detection (Cargo.toml)
	if fileExists(filepath.Join(dir, "Cargo.toml")) {
		return FrameworkRust
	}

	// 2. Java / Spring Boot Detection (pom.xml or build.gradle)
	if fileExists(filepath.Join(dir, "pom.xml")) || fileExists(filepath.Join(dir, "build.gradle")) {
		return FrameworkSpringBoot
	}

	// 3. PHP / Laravel Detection (composer.json)
	if fileExists(filepath.Join(dir, "composer.json")) {
		return FrameworkLaravel
	}

	// 4. Go Detection (go.mod)
	if fileExists(filepath.Join(dir, "go.mod")) {
		return FrameworkGo
	}

	// 5. Python variations (requirements.txt or pyproject.toml)
	if fileExists(filepath.Join(dir, "requirements.txt")) || fileExists(filepath.Join(dir, "pyproject.toml")) {
		// Check for specific Python frameworks
		reqFile := filepath.Join(dir, "requirements.txt")
		if content, err := os.ReadFile(reqFile); err == nil {
			strContent := strings.ToLower(string(content))
			if strings.Contains(strContent, "django") {
				return FrameworkDjango
			}
			if strings.Contains(strContent, "fastapi") {
				return FrameworkFastAPI
			}
		}
		return FrameworkPython
	}

	// 6. Monorepo Build Systems (check before individual frameworks)
	if fileExists(filepath.Join(dir, "nx.json")) {
		return FrameworkNX
	}
	if fileExists(filepath.Join(dir, "turbo.json")) {
		return FrameworkTurborepo
	}
	if fileExists(filepath.Join(dir, "lerna.json")) {
		return FrameworkLerna
	}

	// 7. Node.js Ecosystem (package.json) — most specific detection first
	pkgJSON := filepath.Join(dir, "package.json")
	if raw, err := os.ReadFile(pkgJSON); err == nil {
		s := string(raw)
		switch {
		// Check for Nuxt
		case strings.Contains(s, `"nuxt"`) || strings.Contains(s, `"@nuxt/`):
			return FrameworkNuxt
		// Check for SvelteKit
		case strings.Contains(s, `"@sveltejs/kit"`):
			return FrameworkSvelteKit
		// Check for Remix
		case strings.Contains(s, `"@remix-run/dev"`) || strings.Contains(s, `"@remix-run/node"`):
			return FrameworkRemix
		// Check for Astro
		case strings.Contains(s, `"astro"`):
			return FrameworkAstro
		// Check for NestJS
		case strings.Contains(s, `"@nestjs/core"`):
			return FrameworkNestJS
		// Check for Next.js
		case strings.Contains(s, `"next"`):
			if isNextStaticExport(dir) {
				return FrameworkNext
			}
			return FrameworkNextSSR
		// Check for Create React App
		case strings.Contains(s, `"react-scripts"`):
			return FrameworkCRA
		// Check for TanStack Start (vinxi). Package names have changed across
		// versions: legacy "@tanstack/start", and current "@tanstack/react-start",
		// "@tanstack/solid-start", "@tanstack/vue-start". Also catch via "vinxi"
		// since Start is built on top of it.
		case strings.Contains(s, `"vinxi"`) ||
			strings.Contains(s, `"@tanstack/start"`) ||
			strings.Contains(s, `"@tanstack/react-start"`) ||
			strings.Contains(s, `"@tanstack/solid-start"`) ||
			strings.Contains(s, `"@tanstack/vue-start"`) ||
			strings.Contains(s, `"@tanstack/start-`):
			return FrameworkTanStackStart
		// Default to Vite for any other Node.js project
		case strings.Contains(s, `"vite"`):
			return FrameworkVite
		default:
			// If it has package.json but no recognized framework, assume Vite
			return FrameworkVite
		}
	}

	return FrameworkUnknown
}

// isNextStaticExport returns true when next.config.* contains output:'export'
// which means `next build` will produce a fully static `out/` directory.
func isNextStaticExport(dir string) bool {
	for _, name := range []string{
		"next.config.js", "next.config.ts",
		"next.config.mjs", "next.config.cjs",
	} {
		raw, err := os.ReadFile(filepath.Join(dir, name))
		if err != nil {
			continue
		}
		s := string(raw)
		if strings.Contains(s, `output`) && strings.Contains(s, `export`) {
			return true
		}
	}
	return false
}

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

// dockerfileForFramework generates an optimized Dockerfile for a specific framework.
// Used when deploy.go can detect the exact framework type.
func dockerfileForFramework(fw FrameworkType) (string, error) {
	switch fw {
	case FrameworkNuxt:
		return nuxtDockerfile, nil
	case FrameworkTanStackStart:
		return tanStackStartDockerfile, nil
	case FrameworkSvelteKit:
		return svelteKitDockerfile, nil
	case FrameworkRemix:
		return remixDockerfile, nil
	case FrameworkAstro:
		return astroDockerfile, nil
	case FrameworkLaravel:
		return laravelDockerfile, nil
	case FrameworkDjango:
		return djangoDockerfile, nil
	case FrameworkFastAPI:
		return fastAPIDockerfile, nil
	case FrameworkSpringBoot:
		return springBootDockerfile, nil
	case FrameworkNestJS:
		return nestJSDockerfile, nil
	case FrameworkRust:
		return rustDockerfile, nil
	default:
		return "", fmt.Errorf("no Dockerfile template for framework %s", fw)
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
RUN npm install --legacy-peer-deps --production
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

// resolveGitHubTokens returns the repo token (customer checkout) and dispatch token
// (runner workflow trigger). It prefers the GitHub App installation for the org,
// falling back to GITHUB_TOKEN for both.
func resolveGitHubTokens(pg *PostgresStore, orgID string) (repoToken, dispatchToken string, err error) {
	dispatchToken = os.Getenv("GITHUB_TOKEN")
	repoToken = dispatchToken
	if pg != nil && orgID != "" {
		if inst, _ := pg.GetGitHubAppInstallation(orgID); inst != nil {
			gh := NewGitHubApp()
			if t, e := gh.GetInstallationToken(inst.InstallationID); e == nil && t != "" {
				repoToken = t
			}
		}
	}
	if repoToken == "" {
		return "", "", fmt.Errorf("no github token available: set GITHUB_TOKEN or configure the GitHub App")
	}
	if dispatchToken == "" {
		dispatchToken = repoToken
	}
	return
}

// NewViteDeployHandler returns a HandlerFunc that clones a GitHub repo,
// builds it with Node/Vite (npm ci + npm run build), injects any Supabase
// integration env vars, and writes the dist/ output to
// /var/deployments/{slug}.savannahcloud.com/ so that the nginx wildcard
// server block serves it immediately — no container restart needed.
func NewViteDeployHandler(pg *PostgresStore, hub ...*DeploymentLogHub) HandlerFunc {
	var logHub *DeploymentLogHub
	if len(hub) > 0 {
		logHub = hub[0]
	}
	return func(payload []byte) error {
		var dp DeployPayload
		if err := json.Unmarshal(payload, &dp); err != nil {
			return fmt.Errorf("decode deploy payload: %w", err)
		}

		repoToken, dispatchToken, err := resolveGitHubTokens(pg, dp.OrgID)
		if err != nil {
			return err
		}

		logf := func(msg string) {
			slog.Info("vite_deploy", "deployment_id", dp.DeploymentID, "msg", msg)
			if pg != nil && dp.DeploymentID != "" {
				_ = pg.AppendDeploymentLogs(context.Background(), dp.DeploymentID, msg+"\n")
			}
			if logHub != nil && dp.DeploymentID != "" {
				logHub.BroadcastLog(dp.DeploymentID, "info", msg)
			}
		}

		fail := func(err error) error {
			if pg != nil && dp.DeploymentID != "" {
				_ = pg.UpdateDeploymentStatus(context.Background(), dp.DeploymentID, "failed", "", "")
			}
			return err
		}

		if pg != nil && dp.DeploymentID != "" {
			_ = pg.UpdateDeploymentStatus(context.Background(), dp.DeploymentID, "building", "", "")
		}

		removeBranding := false
		if pg != nil && dp.OrgID != "" {
			if org, err := pg.GetOrgByID(dp.OrgID); err == nil {
				removeBranding = org.RemoveBranding
			}
		}

		customDomain := dp.CustomDomain
		if customDomain == "" && pg != nil && dp.DeploymentID != "" && dp.OrgID != "" {
			if d, err := pg.GetDeploymentByID(context.Background(), dp.DeploymentID, dp.OrgID); err == nil && d.CustomDomain.Valid && d.CustomDomainVerified {
				customDomain = d.CustomDomain.String
			}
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
		cloneURL := fmt.Sprintf("https://x-access-token:%s@github.com/%s.git", repoToken, dp.Repo)
		logf(fmt.Sprintf("Cloning %s @ %s ...", dp.Repo, branch))
		cloneOut, err := runCapture("", "git", "clone", "--depth", "1", "--branch", branch, cloneURL, dir)
		if err != nil {
			logf(cloneOut)
			return fail(fmt.Errorf("git clone: %w", err))
		}

		// Capture HEAD SHA
		shaOut, _ := runCapture(dir, "git", "rev-parse", "HEAD")
		commitSHA := strings.TrimSpace(shaOut)

		// 2. Detect (or use caller-specified) framework
		var fw FrameworkType
		if dp.Framework != "" && dp.Framework != "auto" {
			fw = dp.Framework
			logf(fmt.Sprintf("Using specified framework: %s", fw))
		} else {
			fw = detectFramework(dir)
			logf(fmt.Sprintf("Detected framework: %s", fw))
		}

		// 4 & 5. Build — GitHub Actions is the DEFAULT when a dispatch token is available.
		// Set BUILD_MODE=local to force an on-VPS npm build (not recommended for heavy frameworks).
		buildMode := os.Getenv("BUILD_MODE")
		useGitHub := dispatchToken != "" && buildMode != "local"

		// Python, Go, and SSR frameworks (TanStack Start, Nuxt, Next.js SSR) use
		// container-based deployment. When GitHub Actions is available, route
		// through the standard Docker pipeline so these deployments get PostgreSQL
		// auto-provisioning + nginx reverse proxy parity with other backend frameworks.
		// Only fall back to the local on-VPS docker build when GitHub Actions is
		// disabled (BUILD_MODE=local).
		if (fw == FrameworkPython || fw == FrameworkGo || fw == FrameworkTanStackStart || fw == FrameworkNuxt || fw == FrameworkNextSSR) && !useGitHub {
			return deployContainer(dp, dir, fw, pg, logf, fail)
		}

		// Next.js SSR needs a container — handled above when BUILD_MODE=local
		if fw == FrameworkNextSSR && useGitHub {
			logf("ERROR: Next.js SSR (server mode) requires container deployment.")
			logf("Add `output: 'export'` to your next.config.js to deploy as a static site.")
			return fail(fmt.Errorf("next.js SSR not yet supported — use output:'export' for static sites"))
		}

		// 3. Collect env vars (base OS env + per-deployment vars + Supabase integration)
		env := os.Environ()
		env = append(env, "NODE_OPTIONS=--max-old-space-size=512")

		// 3a. Per-deployment env vars (highest priority)
		if pg != nil && dp.DeploymentID != "" {
			if depVars, err := pg.GetDeploymentEnvVars(context.Background(), dp.DeploymentID, dp.OrgID); err == nil {
				for k, v := range depVars {
					env = append(env, k+"="+v)
					logf(fmt.Sprintf("Injecting deployment env: %s", k))
				}
			}
		}

		// 3b. Org-level Supabase integration (fallback if not overridden above)
		if pg != nil && dp.OrgID != "" {
			if intg, err := pg.GetOrgIntegrationByType(context.Background(), dp.OrgID, "supabase"); err == nil {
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

		if useGitHub {
			// Collect plain env vars for injection into the workflow YAML
			plainVars := map[string]string{}
			if pg != nil && dp.DeploymentID != "" {
				if dv, err := pg.GetDeploymentEnvVars(context.Background(), dp.DeploymentID, dp.OrgID); err == nil {
					for k, v := range dv {
						plainVars[k] = v
					}
				}
			}
			if pg != nil && dp.OrgID != "" {
				if intg, err := pg.GetOrgIntegrationByType(context.Background(), dp.OrgID, "supabase"); err == nil {
					if dec, err := DecryptMap(intg.Config); err == nil {
						for k, v := range dec {
							if _, exists := plainVars[k]; !exists {
								plainVars[k] = v
							}
						}
					}
				}
			}
			builder, err := NewGitHubActionsBuilder(dispatchToken, repoToken, dp.Repo, branch, "", fw, plainVars, logf)
			if err != nil {
				return fail(fmt.Errorf("github builder: %w", err))
			}
			// Branch on build mode: static vs docker
			slug := dp.Slug
			if slug == "" {
				parts := strings.Split(dp.Repo, "/")
				slug = strings.ToLower(parts[len(parts)-1])
			}
			// Tag the built image per project so deploys of different projects
			// cannot overwrite each other's image on this host.
			builder.SetImageSlug(slug)

			buildResult, err := builder.Build()
			if err != nil {
				return fail(fmt.Errorf("github actions build: %w", err))
			}
			destHost := slug + ".savannahcloud.com"
			if customDomain != "" {
				destHost = customDomain
			}

			if buildResult.BuildMode == "docker" {
				// Docker mode: the image was already streamed into docker load by the builder
				if buildResult.TempDir != "" {
					defer os.RemoveAll(buildResult.TempDir)
				}

				imageName := buildResult.ImageName
				if imageName == "" {
					return fail(fmt.Errorf("no image name returned from build"))
				}
				// Refuse to deploy against an image that is not actually present.
				// Without this the deploy would fall through to whatever stale tag
				// existed on the host and silently run the wrong application.
				if !imageExistsLocally(imageName) {
					return fail(fmt.Errorf("build image %s not present on host; aborting instead of running a stale image", imageName))
				}
				logf(fmt.Sprintf("Docker image ready: %s", imageName))

				// Allocate port for this deployment
				var allocatedPort int
				if pg != nil && dp.DeploymentID != "" {
					// Use transactional port allocation from deployment_store
					services := []Service{{Name: slug, Framework: string(fw)}}
					portMap, err := pg.AllocatePorts(context.Background(), services, dp.DeploymentID)
					if err != nil {
						return fail(fmt.Errorf("allocate port: %w", err))
					}
					allocatedPort = portMap[slug]
				} else {
					// Fallback: allocate from 9100-9999 range (non-transactional)
					allocatedPort, err = allocatePortFallback(slug)
					if err != nil {
						return fail(fmt.Errorf("allocate port fallback: %w", err))
					}
				}
				logf(fmt.Sprintf("Allocated port %d for %s", allocatedPort, slug))

				// Provision PostgreSQL database if needed
				dbProvisioner := NewDatabaseProvisioner(pg, logf)
				needsPostgresNetwork := false
				if dbProvisioner.NeedsDatabase(fw, dp.EnvVars, false) {
					logf("Deployment requires PostgreSQL database, provisioning...")
					databaseURL, err := dbProvisioner.ProvisionDatabase(context.Background(), dp.DeploymentID, slug)
					if err != nil {
						logf(fmt.Sprintf("Failed to provision database: %v", err))
						return fail(fmt.Errorf("provision database: %w", err))
					}
					// Inject DATABASE_URL into environment variables
					if dp.EnvVars == nil {
						dp.EnvVars = make(map[string]string)
					}
					dp.EnvVars["DATABASE_URL"] = databaseURL
					needsPostgresNetwork = true
					logf("DATABASE_URL injected into container environment")
				}

				// Force-remove any container still holding this name so a retried
				// deploy cannot fail with a name conflict.
				containerName := "sc-" + slug
				removeExistingContainer(containerName)

				// Map the host port to the port this framework actually listens on.
				// Hardcoding 8080 sent every Node/SSR container's traffic to a closed
				// port, which surfaces as a 502 even though the container is healthy.
				containerPort := frameworkContainerPort(fw)
				logf(fmt.Sprintf("Starting container %s (host %d -> container %d)...", containerName, allocatedPort, containerPort))
				dockerArgs := []string{"run", "-d", "--name", containerName, "-p", fmt.Sprintf("127.0.0.1:%d:%d", allocatedPort, containerPort), "--restart", "unless-stopped"}
				// Add environment variables
				for key, value := range dp.EnvVars {
					dockerArgs = append(dockerArgs, "-e", fmt.Sprintf("%s=%s", key, value))
					logf(fmt.Sprintf("  Setting env var: %s", key))
				}
				dockerArgs = append(dockerArgs, imageName)
				runOut, err := runCapture("", "docker", dockerArgs...)
				if err != nil {
					logf(runOut)
					return fail(fmt.Errorf("docker run: %w", err))
				}
				logf(runOut)

				// A provisioned database is only reachable from the network the
				// Postgres container is on.
				if needsPostgresNetwork {
					if err := connectContainerToNetwork(containerName, postgresNetwork()); err != nil {
						return fail(fmt.Errorf("attach %s to postgres network: %w", containerName, err))
					}
					logf(fmt.Sprintf("Attached %s to %s for database access", containerName, postgresNetwork()))
				}

				// Wait for container to start and health check
				logf("Waiting for container to start...")
				time.Sleep(5 * time.Second)
				
				// Health check - verify container is responding
				healthURL := fmt.Sprintf("http://127.0.0.1:%d", allocatedPort)
				maxRetries := 10
				for i := 0; i < maxRetries; i++ {
					resp, err := http.Get(healthURL)
					if err == nil && resp.StatusCode < 500 {
						resp.Body.Close()
						logf(fmt.Sprintf("Container health check passed (status: %d)", resp.StatusCode))
						break
					}
					if resp != nil {
						resp.Body.Close()
					}
					if i < maxRetries-1 {
						logf(fmt.Sprintf("Health check attempt %d/%d failed, retrying...", i+1, maxRetries))
						time.Sleep(3 * time.Second)
					} else {
						logf("WARNING: Container health check failed, but continuing with deployment")
					}
				}

				// Configure nginx for the public host
				if isSavannahCloudHost(destHost) {
					if err := configureNginxReverseProxy(destHost, allocatedPort, 0); err != nil {
						return fail(fmt.Errorf("configure nginx: %w", err))
					}
				} else {
					configureCustomDomain(pg, dp.OrgID, destHost, allocatedPort, 0, "", logf)
				}
				logf(fmt.Sprintf("Nginx configured for %s -> 127.0.0.1:%d", destHost, allocatedPort))

				deployURL := "https://" + destHost
				if pg != nil && dp.DeploymentID != "" {
					_ = pg.UpdateDeploymentStatus(context.Background(), dp.DeploymentID, "live", deployURL, commitSHA)
					// Track deployment usage for billing
					_ = pg.TrackUsage(context.Background(), dp.OrgID, "deployment", dp.DeploymentID, 1, "count")
				}
				logf(fmt.Sprintf("Live at %s", deployURL))
				return nil
			} else {
				// Static mode: copy dist to serve dir (existing code)
				defer os.RemoveAll(buildResult.DistDir)
				destDir := filepath.Join(serveDir, destHost)
				_ = os.RemoveAll(destDir)
				if err := os.MkdirAll(destDir, 0o755); err != nil {
					return fail(fmt.Errorf("mkdir %s: %w", destDir, err))
				}
				cpOut, err := runCapture("", "cp", "-r", buildResult.DistDir+"/.", destDir)
				if err != nil {
					logf(cpOut)
					return fail(fmt.Errorf("copy gha dist: %w", err))
				}
				logf(fmt.Sprintf("Deployed to %s", destDir))
				injectSavannahBadge(filepath.Join(destDir, "index.html"), removeBranding)
				if !isSavannahCloudHost(destHost) {
					configureCustomDomain(pg, dp.OrgID, destHost, 0, 0, destDir, logf)
				}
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
					_ = pg.UpdateDeploymentStatus(context.Background(), dp.DeploymentID, "live", deployURL, commitSHA)
					// Track deployment usage for billing
					_ = pg.TrackUsage(context.Background(), dp.OrgID, "deployment", dp.DeploymentID, 1, "count")
				}
				logf(fmt.Sprintf("Live at %s", deployURL))
				return nil
			}
		}

		// Choose build command and output directory based on framework
		var buildCmd []string
		var outputDir string
		switch fw {
		case FrameworkNext:
			buildCmd = []string{"npx", "next", "build"}
			outputDir = filepath.Join(dir, "out")
		case FrameworkCRA:
			buildCmd = []string{"npm", "run", "build"}
			outputDir = filepath.Join(dir, "build")
		case FrameworkTanStackStart:
			buildCmd = []string{"npm", "run", "build"}
			outputDir = filepath.Join(dir, ".output", "public")
		default: // Vite, TanStack Router, and anything else
			buildCmd = []string{"npm", "run", "build"}
			outputDir = filepath.Join(dir, "dist")
		}

		// Local npm install
		logf("Running npm install ...")
		ciOut, err := runCaptureEnv(dir, env, "npm", "install", "--legacy-peer-deps")
		logf(ciOut)
		if err != nil {
			return fail(fmt.Errorf("npm install: %w", err))
		}

		// Build
		logf(fmt.Sprintf("Running %s ...", strings.Join(buildCmd, " ")))
		buildOut, err := runCaptureEnv(dir, env, buildCmd[0], buildCmd[1:]...)
		logf(buildOut)
		if err != nil {
			// OOM-killer may send SIGKILL after a successful build; if index.html
			// already exists in the output dir proceed instead of failing.
			if !fileExists(filepath.Join(outputDir, "index.html")) {
				return fail(fmt.Errorf("%s: %w", strings.Join(buildCmd, " "), err))
			}
			logf("WARNING: build process was killed but index.html exists — continuing")
		}

		// 6. Copy output/ → /var/deployments/{slug}.savannahcloud.com/
		slug := dp.Slug
		if slug == "" {
			parts := strings.Split(dp.Repo, "/")
			slug = strings.ToLower(parts[len(parts)-1])
		}
		destHost := slug + ".savannahcloud.com"
		if customDomain != "" {
			destHost = customDomain
		}
		destDir := filepath.Join(serveDir, destHost)

		_ = os.RemoveAll(destDir)
		if err := os.MkdirAll(destDir, 0o755); err != nil {
			return fail(fmt.Errorf("mkdir %s: %w", destDir, err))
		}
		srcDist := outputDir + "/."
		cpOut, err := runCapture("", "cp", "-r", srcDist, destDir)
		if err != nil {
			logf(cpOut)
			return fail(fmt.Errorf("copy dist: %w", err))
		}
		logf(fmt.Sprintf("Deployed to %s", destDir))

		// 6b. Inject Savannah Cloud branding badge into index.html
		injectSavannahBadge(filepath.Join(destDir, "index.html"), removeBranding)
		if isSavannahCloudHost(destHost) {
			if err := configureNginxStatic(destHost, destDir); err != nil {
				logf(fmt.Sprintf("WARNING: failed to configure nginx for %s: %v", destHost, err))
			}
		} else {
			configureCustomDomain(pg, dp.OrgID, destHost, 0, 0, destDir, logf)
		}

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
			_ = pg.UpdateDeploymentStatus(context.Background(), dp.DeploymentID, "live", deployURL, commitSHA)
		}
		logf(fmt.Sprintf("Live at %s", deployURL))
		return nil
	}
}

// injectSavannahBadge injects a dismissible "Powered by Savannah Cloud" badge
// into the deployed app's index.html just before </body>.
func injectSavannahBadge(indexPath string, removeBranding bool) {
	if removeBranding {
		return
	}
	raw, err := os.ReadFile(indexPath)
	if err != nil {
		return
	}
	if bytes.Contains(raw, []byte("sc-badge")) {
		return // already injected
	}
	iconDataURL := "data:image/png;base64," + base64.StdEncoding.EncodeToString(favPNG)
	badge := `
<!-- Savannah Cloud badge -->
<style>
#sc-badge{display:none;position:fixed;bottom:18px;right:18px;z-index:99999;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
#sc-badge a{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #e5e7eb;border-radius:999px;padding:6px 14px 6px 10px;text-decoration:none;box-shadow:0 2px 10px rgba(0,0,0,.13);color:#111;font-size:12px;font-weight:600;white-space:nowrap}
#sc-badge img{height:22px;width:22px;object-fit:contain}
#sc-badge-close{position:absolute;top:-6px;right:-6px;width:16px;height:16px;background:#6b7280;border-radius:50%;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;font-size:9px;line-height:1;padding:0}
</style>
<div id="sc-badge">
  <a href="https://savannahcloud.com" target="_blank" rel="noopener">
    <img src="` + iconDataURL + `" alt="" />
    Powered by Savannah Cloud
  </a>
  <button id="sc-badge-close" onclick="document.getElementById('sc-badge').style.display='none';localStorage.setItem('sc_badge_dismissed','1')" title="Dismiss">✕</button>
</div>
<script>(function(){if(!localStorage.getItem('sc_badge_dismissed'))document.getElementById('sc-badge').style.display='block';})()</script>
<!-- /Savannah Cloud badge -->
`
	modified := bytes.Replace(raw, []byte("</body>"), []byte(badge+"</body>"), 1)
	if bytes.Equal(modified, raw) {
		// No </body> tag found — append at end
		modified = append(raw, []byte(badge)...)
	}
	_ = os.WriteFile(indexPath, modified, 0o644)
}

// deployContainer handles Python, Go, and SSR framework services by building a Docker image,
// finding a free port, and running the container with a stable name so it can
// be restarted on redeploy without manual cleanup.
func deployContainer(
	dp DeployPayload,
	dir string,
	fw FrameworkType,
	pg *PostgresStore,
	logf func(string),
	fail func(error) error,
) error {
	// For SSR frameworks (TanStack Start, Nuxt), use framework-specific Dockerfile
	if fw == FrameworkTanStackStart || fw == FrameworkNuxt {
		dockerfileContent, err := dockerfileForFramework(fw)
		if err != nil {
			return fail(fmt.Errorf("dockerfile for framework: %w", err))
		}
		dst := filepath.Join(dir, "Dockerfile")
		if err := os.WriteFile(dst, []byte(dockerfileContent), 0o644); err != nil {
			return fail(fmt.Errorf("write dockerfile: %w", err))
		}
	} else {
		// For Go/Python, use generic project type Dockerfile
		pt := ProjectGo
		if fw == FrameworkPython {
			pt = ProjectPython
		}
		if err := ensureDockerfile(dir, pt); err != nil {
			return fail(fmt.Errorf("dockerfile: %w", err))
		}
	}

	slug := dp.Slug
	if slug == "" {
		parts := strings.Split(dp.Repo, "/")
		slug = strings.ToLower(parts[len(parts)-1])
	}
	containerName := "sc-svc-" + slug
	repoSlug := strings.ToLower(strings.ReplaceAll(dp.Repo, "/", "-"))
	imageName := fmt.Sprintf("sc-%s", repoSlug)

	logf(fmt.Sprintf("Building Docker image %s ...", imageName))
	buildOut, err := runCapture(dir, "docker", "build", "-t", imageName, ".")
	logf(buildOut)
	if err != nil {
		return fail(fmt.Errorf("docker build: %w", err))
	}

	// Keep previous container version for rollback (rename instead of remove)
	// Check if current container exists
	inspectOut, _ := runCapture("", "docker", "inspect", containerName)
	if inspectOut != "" {
		// Container exists - rename it to keep as backup
		timestamp := time.Now().Format("20060102-150405")
		backupName := fmt.Sprintf("%s-backup-%s", containerName, timestamp)
		logf(fmt.Sprintf("Backing up current container as %s", backupName))
		_, _ = runCapture("", "docker", "rename", containerName, backupName)
		_, _ = runCapture("", "docker", "stop", backupName)
	}

	port, err := findFreePort(9100, 9999)
	if err != nil {
		return fail(fmt.Errorf("find port: %w", err))
	}

	logf(fmt.Sprintf("Starting container %s on port %d ...", containerName, port))
	runOut, err := runCapture("", "docker", "run", "-d",
		"-p", fmt.Sprintf("%d:8080", port),
		"--name", containerName,
		"--restart", "unless-stopped",
		imageName,
	)
	logf(runOut)
	if err != nil {
		return fail(fmt.Errorf("docker run: %w", err))
	}

	deployURL := fmt.Sprintf("http://%s.savannahcloud.com", slug)
	if pg != nil && dp.DeploymentID != "" {
		// Store the current commit SHA before updating for rollback capability
		_ = pg.UpdateDeploymentStatus(context.Background(), dp.DeploymentID, "live", deployURL, dp.CommitSHA)
	}
	logf(fmt.Sprintf("Container live at %s (→ VPS port %d)", deployURL, port))
	return nil
}

// RollbackDeployment rolls back a deployment to a previous container version
func RollbackDeployment(slug string, backupTimestamp string, logf func(string), fail func(error) error) error {
	containerName := "sc-svc-" + slug
	backupName := fmt.Sprintf("%s-backup-%s", containerName, backupTimestamp)
	
	// Check if backup container exists
	inspectOut, err := runCapture("", "docker", "inspect", backupName)
	if err != nil || inspectOut == "" {
		return fail(fmt.Errorf("backup container %s not found", backupName))
	}
	
	logf(fmt.Sprintf("Rolling back to backup container: %s", backupName))
	
	// Stop current container
	logf("Stopping current container...")
	_, _ = runCapture("", "docker", "stop", containerName)
	
	// Rename current container to temporary backup
	currentBackup := fmt.Sprintf("%s-temp-backup", containerName)
	_, _ = runCapture("", "docker", "rename", containerName, currentBackup)
	
	// Start backup container
	logf("Starting backup container...")
	_, err = runCapture("", "docker", "start", backupName)
	if err != nil {
		// If start fails, try to restore current container
		_, _ = runCapture("", "docker", "rename", currentBackup, containerName)
		_, _ = runCapture("", "docker", "start", containerName)
		return fail(fmt.Errorf("failed to start backup container: %w", err))
	}
	
	// Rename backup container to current name
	_, err = runCapture("", "docker", "rename", backupName, containerName)
	if err != nil {
		logf("Warning: failed to rename container, but backup is running")
	}
	
	// Remove temporary backup
	_, _ = runCapture("", "docker", "rm", "-f", currentBackup)
	
	logf(fmt.Sprintf("Rollback complete. Container %s is now running previous version", containerName))
	return nil
}

// ListDeploymentBackups lists all backup containers for a deployment
func ListDeploymentBackups(slug string) ([]string, error) {
	containerName := "sc-svc-" + slug
	pattern := fmt.Sprintf("%s-backup-", containerName)
	
	// List all containers matching the backup pattern
	output, err := runCapture("", "docker", "ps", "-a", "--format", "{{.Names}}")
	if err != nil {
		return nil, err
	}
	
	var backups []string
	lines := strings.Split(output, "\n")
	for _, line := range lines {
		if strings.Contains(line, pattern) {
			backups = append(backups, line)
		}
	}
	
	return backups, nil
}

// CleanupOldBackups removes old backup containers for a deployment, keeping only the most recent N
func CleanupOldBackups(slug string, keepCount int, logf func(string)) {
	backups, err := ListDeploymentBackups(slug)
	if err != nil {
		logf(fmt.Sprintf("Failed to list backups: %v", err))
		return
	}
	
	if len(backups) <= keepCount {
		return
	}
	
	// Remove oldest backups (keep most recent)
	for i := 0; i < len(backups)-keepCount; i++ {
		logf(fmt.Sprintf("Removing old backup: %s", backups[i]))
		_, _ = runCapture("", "docker", "rm", "-f", backups[i])
	}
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

// --- New Framework Dockerfiles (10 additional frameworks) ---

const nuxtDockerfile = `FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.output ./.output
COPY --from=builder /app/package*.json ./
RUN npm install --legacy-peer-deps --omit=dev
EXPOSE 8080
ENV PORT=8080
CMD ["node", ".output/server/index.mjs"]
`

const tanStackStartDockerfile = `FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
ENV NITRO_PRESET=node-server
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.output ./.output
EXPOSE 8080
ENV PORT=8080
CMD ["node", ".output/server/index.mjs"]
`

const svelteKitDockerfile = `FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/build ./build
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 8080
ENV PORT=8080
CMD ["node", "build/index.js"]
`

const remixDockerfile = `FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/build ./build
COPY --from=builder /app/public ./public
COPY --from=builder /app/package*.json ./
RUN npm install --legacy-peer-deps --omit=dev
EXPOSE 8080
ENV PORT=8080
CMD ["npm", "run", "start"]
`

const astroDockerfile = `FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
`

const laravelDockerfile = `FROM php:8.3-fpm-alpine
RUN apk add --no-cache \
    composer \
    nginx \
    curl \
    && docker-php-ext-install pdo pdo_mysql

WORKDIR /app
COPY . .
RUN composer install --no-dev --optimize-autoloader
RUN chown -R www-data:www-data /app

COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
CMD ["sh", "-c", "php-fpm -D && nginx -g 'daemon off;'"]
`

const djangoDockerfile = `FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn
COPY . .
RUN python manage.py collectstatic --noinput || true
EXPOSE 8080
CMD ["sh", "-c", "python manage.py migrate --noinput || true; WSGI_MODULE=$(find . -maxdepth 2 -name wsgi.py | head -1 | sed 's|^\\./||; s|/wsgi.py$||; s|/|.|g'); gunicorn --bind 0.0.0.0:8080 --workers 4 ${WSGI_MODULE}.wsgi:application"]
`

const fastAPIDockerfile = `FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt uvicorn
COPY . .
EXPOSE 8080
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "4"]
`

const springBootDockerfile = `FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY . .
RUN mvn clean package -DskipTests

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENV JAVA_OPTS="-Xmx512m"
CMD ["java", "-jar", "app.jar", "--server.port=8080"]
`

const nestJSDockerfile = `FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
EXPOSE 8080
ENV NODE_ENV=production
ENV PORT=8080
CMD ["node", "dist/main.js"]
`

const rustDockerfile = `FROM rust:1.75-alpine AS builder
RUN apk add --no-cache musl-dev
WORKDIR /app
COPY . .
RUN cargo build --release

FROM alpine:latest
RUN apk --no-cache add ca-certificates
WORKDIR /app
COPY --from=builder /app/target/release/app .
EXPOSE 8080
CMD ["./app"]
`

// allocatePortFallback allocates a port from 9100-9999 range without transactional locking.
// This is a fallback when pg is not available (e.g., during initial setup).
// It scans ports by checking if they're already in use by docker containers.
func allocatePortFallback(slug string) (int, error) {
	for port := 9100; port < 10000; port++ {
		// Check if port is already allocated by checking existing docker containers
		checkOut, err := runCapture("", "docker", "ps", "--format", "{{.Ports}}")
		if err != nil {
			continue
		}
		// If port is not in use, return it
		if !strings.Contains(checkOut, fmt.Sprintf(":%d->", port)) {
			return port, nil
		}
	}
	return 0, fmt.Errorf("no available ports in range 9100-9999")
}

// writeHostNginxConfig writes a file to the host's /etc/nginx via an ephemeral alpine container.
func writeHostNginxConfig(path, content string) error {
	writeShell := fmt.Sprintf("cat > %s <<'NGINX_EOF'\n%s\nNGINX_EOF", path, content)
	out, err := runCapture("", "docker", "run", "--rm", "--network=host", "-v", "/etc/nginx:/etc/nginx", "alpine", "sh", "-c", writeShell)
	if err != nil {
		return fmt.Errorf("write nginx config to %s: %w\noutput: %s", path, err, out)
	}
	return nil
}

// symlinkHostNginxConfig creates a symlink in the host's /etc/nginx via an ephemeral alpine container.
func symlinkHostNginxConfig(src, dst string) error {
	out, err := runCapture("", "docker", "run", "--rm", "--network=host", "-v", "/etc/nginx:/etc/nginx", "alpine", "sh", "-c",
		fmt.Sprintf("rm -f %s && ln -s %s %s", dst, src, dst))
	if err != nil {
		return fmt.Errorf("symlink nginx config from %s to %s: %w\noutput: %s", src, dst, err, out)
	}
	return nil
}

// ensureDefaultNginxServer writes a catch-all 503 block so unbound subdomains don't fall
// through to another app.
func ensureDefaultNginxServer() error {
	defaultConfig := `server {
    listen 80 default_server;
    listen 443 ssl default_server;
    server_name _;

    ssl_certificate /etc/letsencrypt/live/savannahcloud.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/savannahcloud.com/privkey.pem;

    location / {
        return 503 "Savannah Cloud: Domain routing is updating, please reload shortly.";
    }
}`
	if err := writeHostNginxConfig("/etc/nginx/sites-available/00-default.conf", defaultConfig); err != nil {
		return err
	}
	return symlinkHostNginxConfig("/etc/nginx/sites-available/00-default.conf", "/etc/nginx/sites-enabled/00-default.conf")
}

// hostNginxReload validates the host nginx config and reloads it via chroot.
//
// Two things matter here:
//   - The host root must be mounted read-write. With "/:/host:ro", `nginx -t`
//     fails with `open() "/run/nginx.pid" failed (30: Read-only file system)`
//     even though the config itself is valid, and systemctl cannot reach its
//     socket under /run either.
//   - `nginx -t` is additionally pinned to a PID path under /tmp so the test
//     never contends with the running master process's pid file.
func hostNginxReload() error {
	cmd := `chroot /host /bin/sh -c 'nginx -t -g "pid /tmp/nginx-test.pid;" && (systemctl reload nginx || nginx -s reload)'`
	out, err := runCapture("", "docker", "run", "--rm", "--pid", "host", "--network=host", "--privileged", "-v", "/:/host", "alpine", "sh", "-c", cmd)
	if err != nil {
		return fmt.Errorf("nginx test & reload failed: %w\noutput: %s", err, out)
	}
	return nil
}

// configureNginxReverseProxy creates an nginx config for a docker container.
// It writes server blocks that reverse-proxy destHost to 127.0.0.1:allocatedPort with SSL.
// Uses docker exec to write config to host filesystem since /etc/nginx is not mounted in app container.
func configureNginxReverseProxy(destHost string, allocatedPort int, apiPort int) error {
	apiLocation := ""
	if apiPort > 0 {
		apiLocation = fmt.Sprintf(`

	location /api/ {
		proxy_pass http://127.0.0.1:%d/;
		proxy_http_version 1.1;
		proxy_set_header Host $host;
		proxy_set_header X-Real-IP $proxy_add_x_forwarded_for;
		proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
		proxy_set_header X-Forwarded-Proto $scheme;
	}`, apiPort)
	}
	configPath := "/etc/nginx/sites-available/" + destHost + ".conf"
	configContent := fmt.Sprintf(`server {
	listen 80;
	server_name %s;
	return 301 https://$host$request_uri;
}

server {
	listen 443 ssl;
	http2 on;
	server_name %s;

	ssl_certificate /etc/letsencrypt/live/savannahcloud.com/fullchain.pem;
	ssl_certificate_key /etc/letsencrypt/live/savannahcloud.com/privkey.pem;
	ssl_protocols TLSv1.2 TLSv1.3;

	location / {
		proxy_pass http://127.0.0.1:%d;
		proxy_http_version 1.1;
		proxy_set_header Upgrade $http_upgrade;
		proxy_set_header Connection "upgrade";
		proxy_set_header Host $host;
		proxy_set_header X-Real-IP $proxy_add_x_forwarded_for;
		proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
		proxy_set_header X-Forwarded-Proto $scheme;
		proxy_read_timeout 86400;
	}%s
}`, destHost, destHost, allocatedPort, apiLocation)

	if err := writeHostNginxConfig(configPath, configContent); err != nil {
		return err
	}

	enabledPath := "/etc/nginx/sites-enabled/" + destHost + ".conf"
	if err := symlinkHostNginxConfig(configPath, enabledPath); err != nil {
		return err
	}

	// Always (re)create the default fallback so any orphan 80/443 requests get a clean 503.
	_ = ensureDefaultNginxServer()

	return hostNginxReload()
}

// configureNginxStatic creates an nginx config that serves a static build directory
// directly (no reverse proxy) for a *.savannahcloud.com host, using the same shared
// wildcard cert as configureNginxReverseProxy. This is the static-site counterpart
// to configureNginxReverseProxy -- without it, static deployments to a savannahcloud.com
// subdomain have files on disk but no nginx vhost ever routes to them, so the request
// falls through to the catch-all 503 server block forever.
func configureNginxStatic(destHost, destDir string) error {
	configPath := "/etc/nginx/sites-available/" + destHost + ".conf"
	configContent := fmt.Sprintf(`server {
	listen 80;
	server_name %s;
	return 301 https://$host$request_uri;
}

server {
	listen 443 ssl;
	http2 on;
	server_name %s;

	ssl_certificate /etc/letsencrypt/live/savannahcloud.com/fullchain.pem;
	ssl_certificate_key /etc/letsencrypt/live/savannahcloud.com/privkey.pem;
	ssl_protocols TLSv1.2 TLSv1.3;

	root %s;
	index index.html;

	location / {
		try_files $uri $uri/ /index.html;
		add_header Cache-Control "public, max-age=0, must-revalidate";
	}
}`, destHost, destHost, destDir)

	if err := writeHostNginxConfig(configPath, configContent); err != nil {
		return err
	}

	enabledPath := "/etc/nginx/sites-enabled/" + destHost + ".conf"
	if err := symlinkHostNginxConfig(configPath, enabledPath); err != nil {
		return err
	}

	_ = ensureDefaultNginxServer()

	return hostNginxReload()
}

// cleanupDeploymentResources tears down everything DeleteDeployment's plain
// SQL row delete never touched: the running container (if docker mode), the
// static file directory (if static mode), the nginx vhost, and the port
// allocation row. Without this, a deleted deployment's nginx config keeps
// proxying to a port nothing listens on forever — a 502 that outlives the
// deployment it belonged to. Best-effort: logs and continues past any single
// failure so a stuck resource never blocks the delete itself.
func cleanupDeploymentResources(pg *PostgresStore, d Deployment, logf func(string)) {
	slug := d.Slug
	if slug == "" {
		parts := strings.Split(d.Repo, "/")
		if len(parts) > 0 {
			slug = strings.ToLower(parts[len(parts)-1])
		}
	}
	destHost := slug + ".savannahcloud.com"
	if d.CustomDomain.Valid && d.CustomDomain.String != "" {
		destHost = d.CustomDomain.String
	}

	removeExistingContainer("sc-" + slug)

	staticDir := filepath.Join("/var/deployments", destHost)
	if err := os.RemoveAll(staticDir); err != nil {
		logf(fmt.Sprintf("cleanup: failed to remove static dir %s: %v", staticDir, err))
	}

	removeHostNginxVhost(destHost)
	if err := hostNginxReload(); err != nil {
		logf(fmt.Sprintf("cleanup: nginx reload failed: %v", err))
	}

	if pg != nil {
		if err := pg.ReleasePorts(context.Background(), d.ID); err != nil {
			logf(fmt.Sprintf("cleanup: failed to release ports for %s: %v", d.ID, err))
		}
		dbProvisioner := NewDatabaseProvisioner(pg, logf)
		_ = dbProvisioner.DropDatabase(context.Background(), d.ID, slug)
	}
}

func isSavannahCloudHost(host string) bool {
	return host == "savannahcloud.com" || strings.HasSuffix(host, ".savannahcloud.com")
}

// configureCustomDomain creates/updates the DNS A record and provisions SSL + nginx for a custom domain.
// For static sites pass staticRoot (the served directory) and port=0; for docker pass port and an empty staticRoot.
// If apiPort > 0, an /api/ reverse-proxy route is also added.
func configureCustomDomain(pg *PostgresStore, orgID, customDomain string, port int, apiPort int, staticRoot string, logf func(string)) {
	email := os.Getenv("SC_ADMIN_EMAIL")
	if email == "" {
		email = "admin@savannahcloud.com"
	}

	pdns := NewPowerDNSClient()
	if pdns.available() {
		zone := ""
		recordName := "@"
		if pg != nil && orgID != "" {
			if d, err := pg.GetCustomDomain(orgID, customDomain); err == nil && d != nil {
				zone = d.Zone
			}
		}
		if zone == "" {
			zone = customDomain
		}
		if customDomain == zone {
			recordName = "@"
		} else if strings.HasSuffix(customDomain, "."+zone) {
			recordName = strings.TrimSuffix(customDomain, "."+zone)
		}

		serverIP := os.Getenv("SERVER_IP")
		if serverIP == "" {
			serverIP = NS1IP
		}
		if err := pdns.UpsertRecord(zone, recordName, "A", 300, []string{serverIP}); err != nil {
			logf(fmt.Sprintf("WARNING: failed to create DNS A record for %s: %v", customDomain, err))
		} else {
			logf(fmt.Sprintf("DNS A record for %s -> %s", customDomain, serverIP))
		}
	}

	if err := SetupSSLForDeployment(customDomain, port, apiPort, email, staticRoot); err != nil {
		logf(fmt.Sprintf("WARNING: failed to provision SSL for %s: %v", customDomain, err))
	} else {
		logf(fmt.Sprintf("SSL configured for %s", customDomain))
	}
}
