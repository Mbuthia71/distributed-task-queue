package taskqueue

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"os"
	"strings"
)

// cleanupStackResources tears down everything DeleteStack's plain SQL row
// delete never touched: every service's container, its nginx vhost (if
// exposed), its port allocation, any provisioned database, and the stack's
// dedicated Docker network. Without this, deleting a broken stack leaves
// every exposed service's nginx config proxying to a port nothing listens
// on — a 502 that outlives the stack it belonged to. Best-effort throughout.
func cleanupStackResources(pg *PostgresStore, st Stack, logf func(string)) {
	var hosts []string
	for _, svc := range st.Services {
		containerName := st.Slug + "-" + svc.Name
		removeExistingContainer(containerName)

		if pg != nil {
			if err := pg.ReleasePorts(context.Background(), st.ID+"-"+svc.Name); err != nil {
				logf(fmt.Sprintf("cleanup: failed to release ports for %s: %v", containerName, err))
			}
			dbProvisioner := NewDatabaseProvisioner(pg, logf)
			_ = dbProvisioner.DropDatabase(context.Background(), svc.ID, st.Slug+"-"+svc.Name)
		}

		if svc.Expose {
			destHost := st.Slug + "-" + svc.Name + ".savannahcloud.com"
			if svc.Name == "web" && st.CustomDomain.Valid && st.CustomDomain.String != "" {
				destHost = st.CustomDomain.String
			}
			hosts = append(hosts, destHost)
		}
	}
	if len(hosts) > 0 {
		removeHostNginxVhost(hosts...)
		if err := hostNginxReload(); err != nil {
			logf(fmt.Sprintf("cleanup: nginx reload failed: %v", err))
		}
	}

	networkName := st.NetworkName
	if networkName == "" {
		networkName = "sc-stack-" + st.Slug
	}
	_, _ = runCapture("", "docker", "network", "rm", networkName)
}

func isSSRFramework(fw FrameworkType) bool {
	switch fw {
	case FrameworkNextSSR, FrameworkNuxt, FrameworkSvelteKit, FrameworkRemix,
		FrameworkAstro, FrameworkTanStackStart, FrameworkNestJS, FrameworkPython,
		FrameworkDjango, FrameworkFastAPI, FrameworkLaravel, FrameworkGo,
		FrameworkRust, FrameworkSpringBoot:
		return true
	}
	return false
}

// NewStackDeployHandler returns a HandlerFunc that builds and runs every
// service in a Stack on a shared Docker network, so services can reach each
// other by container name (e.g. http://fineract:8080) instead of localhost.
// Services marked Expose get a public host port + nginx reverse proxy;
// internal services are only reachable from other containers on the network.
func NewStackDeployHandler(pg *PostgresStore, hub ...*DeploymentLogHub) HandlerFunc {
	var logHub *DeploymentLogHub
	if len(hub) > 0 {
		logHub = hub[0]
	}
	return func(payload []byte) error {
		var sp StackDeployPayload
		if err := json.Unmarshal(payload, &sp); err != nil {
			return fmt.Errorf("decode stack deploy payload: %w", err)
		}

		repoToken, dispatchToken, err := resolveGitHubTokens(pg, sp.OrgID)
		if err != nil {
			return err
		}

		logf := func(msg string) {
			slog.Info("stack_deploy", "stack_id", sp.StackID, "msg", msg)
			if logHub != nil {
				logHub.BroadcastLog(sp.StackID, "info", msg)
			}
		}
		fail := func(err error) error {
			_ = pg.UpdateStackStatus(sp.StackID, "failed")
			logf(fmt.Sprintf("ERROR: %v", err))
			return err
		}

		st, err := pg.GetStack(sp.StackID, sp.OrgID)
		if err != nil {
			return fmt.Errorf("get stack: %w", err)
		}

		_ = pg.UpdateStackStatus(sp.StackID, "building")

		// Create (or reuse) a dedicated Docker network for this stack so
		// containers can resolve each other by name.
		networkName := "sc-stack-" + st.Slug
		logf(fmt.Sprintf("Preparing network %s...", networkName))
		if out, err := runCapture("", "docker", "network", "create", networkName); err != nil {
			if !strings.Contains(out, "already exists") {
				logf(out)
			}
		}
		_ = pg.SetStackNetworkName(sp.StackID, networkName)

		anyFailed := false

		// Track web and api service so the web domain can proxy /api/
		var webHost string
		var webPort int
		var apiPort int
		hasAPI := false
		for _, s := range st.Services {
			if s.Name == "api" {
				hasAPI = true
				break
			}
		}

	for _, svc := range st.Services {
		// Make the web frontend talk to /api on the same domain instead of Docker internal names
		if svc.Name == "web" && hasAPI && !isSSRFramework(svc.Framework) {
			if svc.EnvVars == nil {
				svc.EnvVars = make(map[string]string)
			}
			if _, ok := svc.EnvVars["VITE_API_URL"]; !ok {
				svc.EnvVars["VITE_API_URL"] = "/api"
			}
			if _, ok := svc.EnvVars["NEXT_PUBLIC_API_URL"]; !ok {
				svc.EnvVars["NEXT_PUBLIC_API_URL"] = "/api"
			}
		}
		logf(fmt.Sprintf("=== Building service: %s (%s) ===", svc.Name, svc.Repo))
		_ = pg.UpdateStackServiceStatus(svc.ID, "building", "", 0)

		branch := svc.Branch
		if branch == "" {
			branch = "main"
		}

		// The stack creation dashboard has no framework picker, so svc.Framework
		// is normally empty. Detect it from the repo the same way the
		// single-app deploy path does — without this, NeedsDatabase() always
		// returns false and Postgres-backed services (Go, Django, Laravel...)
		// never get a DATABASE_URL, crash-looping on their own hardcoded
		// localhost default instead.
		if svc.Framework == "" || svc.Framework == FrameworkUnknown || svc.Framework == "auto" {
			detected, derr := detectRepoFramework(repoToken, svc.Repo, branch, svc.Subdirectory)
			if derr != nil {
				logf(fmt.Sprintf("service %s: framework auto-detect failed, defaulting to unknown: %v", svc.Name, derr))
			} else {
				svc.Framework = detected
				logf(fmt.Sprintf("Detected framework for %s: %s", svc.Name, detected))
				_ = pg.UpdateStackServiceFramework(svc.ID, detected)
			}
		}

		builder, err := NewGitHubActionsBuilder(dispatchToken, repoToken, svc.Repo, branch, svc.Subdirectory, svc.Framework, svc.EnvVars, logf)
		if err != nil {
			logf(fmt.Sprintf("service %s: builder error: %v", svc.Name, err))
			_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
			anyFailed = true
			continue
		}

		// Set custom build command if provided
		if svc.BuildCommand != "" {
			builder.SetCustomBuildCommand(svc.BuildCommand)
		}
		// Give the built image a tag unique to this stack service.
		builder.SetImageSlug(st.Slug + "-" + svc.Name)

		buildResult, err := builder.Build()
		if err != nil {
			logf(fmt.Sprintf("service %s: build error: %v", svc.Name, err))
				_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
				anyFailed = true
				continue
			}

			if buildResult.BuildMode != "docker" {
				logf(fmt.Sprintf("service %s: only docker-mode services are supported in stacks (found %s)", svc.Name, buildResult.BuildMode))
				_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
				anyFailed = true
				continue
			}

			func() {
				if buildResult.TempDir != "" {
					defer os.RemoveAll(buildResult.TempDir)
				}

				imageName := buildResult.ImageName
				if imageName == "" {
					logf(fmt.Sprintf("service %s: no image name returned from build", svc.Name))
					_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
					anyFailed = true
					return
				}
				// Never fall back to a stale image left on the host by another build.
				if !imageExistsLocally(imageName) {
					logf(fmt.Sprintf("service %s: build image %s not present on host; aborting instead of running a stale image", svc.Name, imageName))
					_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
					anyFailed = true
					return
				}
				logf(fmt.Sprintf("Docker image ready for %s: %s", svc.Name, imageName))

				// Force-remove so a retried deploy cannot hit a name conflict.
				containerName := st.Slug + "-" + svc.Name
				removeExistingContainer(containerName)

				// Provision PostgreSQL database if this service needs one
				dbProvisioner := NewDatabaseProvisioner(pg, logf)
				needsPostgresNetwork := false
				if dbProvisioner.NeedsDatabase(svc.Framework, svc.EnvVars, false) {
					logf(fmt.Sprintf("Service %s requires PostgreSQL database, provisioning...", svc.Name))
					databaseURL, err := dbProvisioner.ProvisionDatabase(context.Background(), svc.ID, st.Slug+"-"+svc.Name)
					if err != nil {
						logf(fmt.Sprintf("service %s: database provisioning failed: %v", svc.Name, err))
						_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
						anyFailed = true
						return
					}
					if svc.EnvVars == nil {
						svc.EnvVars = make(map[string]string)
					}
					svc.EnvVars["DATABASE_URL"] = databaseURL
					needsPostgresNetwork = true
					logf(fmt.Sprintf("DATABASE_URL injected for %s", svc.Name))
				}

				dockerArgs := []string{
					"run", "-d",
					"--name", containerName,
					"--network", networkName,
					"--restart", "unless-stopped",
				}

				var hostPort int
				if svc.Expose || svc.Name == "api" {
					services := []Service{{Name: st.Slug + "-" + svc.Name, Framework: string(svc.Framework)}}
					portMap, err := pg.AllocatePorts(context.Background(), services, sp.StackID+"-"+svc.Name)
					if err != nil {
						logf(fmt.Sprintf("service %s: port allocation failed: %v", svc.Name, err))
						_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
						anyFailed = true
						return
					}
					hostPort = portMap[st.Slug+"-"+svc.Name]
					// Fall back to the framework's conventional port when the
					// service has no explicit container_port, otherwise we would
					// publish to port 0 and every request would 502.
					containerPort := svc.ContainerPort
					if containerPort <= 0 {
						containerPort = frameworkContainerPort(svc.Framework)
					}
					dockerArgs = append(dockerArgs, "-p", fmt.Sprintf("127.0.0.1:%d:%d", hostPort, containerPort))
					logf(fmt.Sprintf("Allocated port %d -> %d for %s", hostPort, containerPort, svc.Name))
					if svc.Name == "api" {
						apiPort = hostPort
					}
				}

				for k, v := range svc.EnvVars {
					dockerArgs = append(dockerArgs, "-e", fmt.Sprintf("%s=%s", k, v))
				}
				dockerArgs = append(dockerArgs, imageName)

				logf(fmt.Sprintf("Starting container %s...", containerName))
				runOut, err := runCapture("", "docker", dockerArgs...)
				if err != nil {
					logf(runOut)
					logf(fmt.Sprintf("service %s: docker run failed: %v", svc.Name, err))
					_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
					anyFailed = true
					return
				}
				logf(runOut)

				// The stack network is isolated from the platform Postgres network,
				// so a service with a provisioned database must join it explicitly.
				if needsPostgresNetwork {
					if err := connectContainerToNetwork(containerName, postgresNetwork()); err != nil {
						logf(fmt.Sprintf("service %s: %v", svc.Name, err))
						_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
						anyFailed = true
						return
					}
					logf(fmt.Sprintf("Attached %s to %s for database access", containerName, postgresNetwork()))
				}

				svcURL := ""
				if svc.Expose {
					logf(fmt.Sprintf("Skipping health check for Docker deployment (%s)", svc.Name))
					destHost := st.Slug + "-" + svc.Name + ".savannahcloud.com"
					if svc.Name == "web" && st.CustomDomain.Valid && st.CustomDomainVerified {
						destHost = st.CustomDomain.String
					}
					if svc.Name == "api" {
						apiPort = hostPort
					}
					if svc.Name == "web" {
						webHost = destHost
						webPort = hostPort
					}
					if isSavannahCloudHost(destHost) {
						if err := configureNginxReverseProxy(destHost, hostPort, 0); err != nil {
							logf(fmt.Sprintf("service %s: nginx config failed: %v", svc.Name, err))
						}
					} else {
						configureCustomDomain(pg, st.OrgID, destHost, hostPort, 0, "", logf)
					}
					svcURL = "https://" + destHost
					logf(fmt.Sprintf("Service %s live at %s", svc.Name, svcURL))
				} else {
					logf(fmt.Sprintf("Service %s running internally as %s:%d", svc.Name, svc.Name, svc.ContainerPort))
				}

				_ = pg.UpdateStackServiceStatus(svc.ID, "live", svcURL, hostPort)
			}()
		}

	// Finalize the web service with the correct /api/ route once the api port is known
	if webHost != "" && apiPort > 0 {
		logf(fmt.Sprintf("Reconfiguring %s with /api/ -> 127.0.0.1:%d", webHost, apiPort))
		if isSavannahCloudHost(webHost) {
			if err := configureNginxReverseProxy(webHost, webPort, apiPort); err != nil {
				logf(fmt.Sprintf("web nginx reconfig failed: %v", err))
			}
		} else {
			configureCustomDomain(pg, st.OrgID, webHost, webPort, apiPort, "", logf)
		}
	}

	if anyFailed {
			return fail(fmt.Errorf("one or more services in stack %s failed", st.Slug))
		}

		_ = pg.UpdateStackStatus(sp.StackID, "live")
		logf("=== Stack deployment complete ===")
		return nil
	}
}
