package taskqueue

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"os"
	"strings"
)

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

		token := os.Getenv("GITHUB_TOKEN")
		if token == "" {
			return fmt.Errorf("GITHUB_TOKEN env variable not set")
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

	for _, svc := range st.Services {
		logf(fmt.Sprintf("=== Building service: %s (%s) ===", svc.Name, svc.Repo))
		_ = pg.UpdateStackServiceStatus(svc.ID, "building", "", 0)

		branch := svc.Branch
		if branch == "" {
			branch = "main"
		}

		builder, err := NewGitHubActionsBuilder(token, svc.Repo, branch, svc.Subdirectory, svc.Framework, svc.EnvVars, logf)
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
				defer os.RemoveAll(buildResult.TempDir)

				logf(fmt.Sprintf("Loading Docker image for %s...", svc.Name))
				loadOut, err := runCapture("", "docker", "load", "-i", buildResult.ImageTarPath)
				if err != nil {
					logf(loadOut)
					logf(fmt.Sprintf("service %s: docker load failed: %v", svc.Name, err))
					_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
					anyFailed = true
					return
				}
				logf(loadOut)

				var imageName string
				for _, line := range strings.Split(loadOut, "\n") {
					if strings.Contains(line, "Loaded image:") {
						imageName = strings.TrimSpace(strings.TrimPrefix(line, "Loaded image:"))
					}
				}
				if imageName == "" {
					logf(fmt.Sprintf("service %s: could not extract image name", svc.Name))
					_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
					anyFailed = true
					return
				}

				containerName := svc.Name
				runCapture("", "docker", "stop", containerName)
				runCapture("", "docker", "rm", containerName)

				// Provision PostgreSQL database if this service needs one
				dbProvisioner := NewDatabaseProvisioner(pg, logf)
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
					logf(fmt.Sprintf("DATABASE_URL injected for %s", svc.Name))
				}

				dockerArgs := []string{
					"run", "-d",
					"--name", containerName,
					"--network", networkName,
					"--restart", "unless-stopped",
				}

				var hostPort int
				if svc.Expose {
					services := []Service{{Name: st.Slug + "-" + svc.Name, Framework: string(svc.Framework)}}
					portMap, err := pg.AllocatePorts(context.Background(), services, sp.StackID+"-"+svc.Name)
					if err != nil {
						logf(fmt.Sprintf("service %s: port allocation failed: %v", svc.Name, err))
						_ = pg.UpdateStackServiceStatus(svc.ID, "failed", "", 0)
						anyFailed = true
						return
					}
					hostPort = portMap[st.Slug+"-"+svc.Name]
					dockerArgs = append(dockerArgs, "-p", fmt.Sprintf("%d:%d", hostPort, svc.ContainerPort))
					logf(fmt.Sprintf("Allocated public port %d -> %d for %s", hostPort, svc.ContainerPort, svc.Name))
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

				svcURL := ""
				if svc.Expose {
					logf(fmt.Sprintf("Skipping health check for Docker deployment (%s)", svc.Name))
					destHost := st.Slug + "-" + svc.Name + ".savannahcloud.com"
					if err := configureNginxReverseProxy(destHost, hostPort); err != nil {
						logf(fmt.Sprintf("service %s: nginx config failed: %v", svc.Name, err))
					}
					svcURL = "https://" + destHost
					logf(fmt.Sprintf("Service %s live at %s", svc.Name, svcURL))
				} else {
					logf(fmt.Sprintf("Service %s running internally as %s:%d", svc.Name, svc.Name, svc.ContainerPort))
				}

				_ = pg.UpdateStackServiceStatus(svc.ID, "live", svcURL, hostPort)
			}()
		}

		if anyFailed {
			return fail(fmt.Errorf("one or more services in stack %s failed", st.Slug))
		}

		_ = pg.UpdateStackStatus(sp.StackID, "live")
		logf("=== Stack deployment complete ===")
		return nil
	}
}
