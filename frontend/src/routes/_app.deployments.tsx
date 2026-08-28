import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Rocket, Filter, MoreHorizontal, GitBranch, X, Loader2, Github, Terminal, ExternalLink, ChevronDown, ChevronUp, Settings, RefreshCw, Trash2, Plus, Pencil } from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { StacksSection } from "@/components/StacksSection";
import { deployments as mockDeployments, type Deployment } from "@/lib/api";
import { listDeployments, createDeployment, updateDeployment, getDeploymentLogs, retryDeployment, deleteDeployment, getGitHubInstall, getGitHubRepos, getGitHubBranches } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { duration } from "@/lib/format";
import { TimeAgo } from "@/components/TimeAgo";

export const Route = createFileRoute("/_app/deployments")({
  component: DeploymentsPage,
});

const frameworkBadge: Record<string, string> = {
  "Next.js": "bg-foreground/5 text-foreground",
  "Vite / React": "bg-accent text-accent-foreground",
  "Create React App": "bg-accent text-accent-foreground",
  "TanStack Start": "bg-accent text-accent-foreground",
  "Nuxt 3": "bg-warning-soft text-warning",
  "SvelteKit": "bg-warning-soft text-warning",
  "Remix": "bg-accent text-accent-foreground",
  "Astro": "bg-accent text-accent-foreground",
  "Node API": "bg-success-soft text-success",
  "Python": "bg-warning-soft text-warning",
  "Django": "bg-warning-soft text-warning",
  "FastAPI": "bg-warning-soft text-warning",
  "Laravel": "bg-warning-soft text-warning",
  "Go": "bg-accent text-accent-foreground",
  "Rust": "bg-danger-soft text-danger",
  "NestJS": "bg-accent text-accent-foreground",
  "Spring Boot": "bg-accent text-accent-foreground",
  "Static": "bg-muted text-muted-foreground",
  "Auto-detect": "bg-muted text-muted-foreground",
};

const frameworks = [
  { value: "vite", label: "Vite / React / Vue / Svelte", outputDir: "dist" },
  { value: "next", label: "Next.js (Static Export)", outputDir: "out" },
  { value: "next-ssr", label: "Next.js (SSR - Container)", outputDir: ".next" },
  { value: "cra", label: "Create React App", outputDir: "build" },
  { value: "tanstack-start", label: "TanStack Start", outputDir: ".output/public" },
  { value: "nuxt", label: "Nuxt 3", outputDir: ".output/public" },
  { value: "sveltekit", label: "SvelteKit", outputDir: ".svelte-kit/output" },
  { value: "remix", label: "Remix", outputDir: "build" },
  { value: "astro", label: "Astro", outputDir: "dist" },
  { value: "python", label: "Python (Container)", outputDir: "" },
  { value: "go", label: "Go (Container)", outputDir: "" },
  { value: "rust", label: "Rust (Container)", outputDir: "" },
  { value: "node-api", label: "Node.js API (Container)", outputDir: "" },
  { value: "static", label: "Static HTML/CSS/JS", outputDir: "." },
  { value: "auto", label: "Auto-detect", outputDir: "" },
];

// Migration stage mapping for narrative deployment experience
const migrationStages = [
  { id: "queued", title: "The herd gathers at first light", subtext: "Waiting for a clear path" },
  { id: "cloning", title: "Scouts return with supplies", subtext: "Cloning repository" },
  { id: "installing", title: "Scouts return with supplies", subtext: "Pulling in dependencies" },
  { id: "building", title: "Breaking camp, raising the frame", subtext: "Compiling and bundling" },
  { id: "optimizing", title: "Trimming the load for the crossing", subtext: "Optimizing assets" },
  { id: "deploying", title: "The herd moves out", subtext: "Deploying to edge" },
  { id: "health_check", title: "Scouting the watering hole", subtext: "Confirming the ground is solid" },
  { id: "live", title: "Arrived. The watering hole is full.", subtext: "Deployment is live" },
  { id: "failed", title: "Migration stopped", subtext: "Deployment failed" },
];

function getMigrationStage(logs: string | null | undefined): { stage: typeof migrationStages[number]; details: string } {
  if (!logs) return { stage: migrationStages[0], details: "Initializing" };
  const lowerLogs = logs.toLowerCase();
  
  if (lowerLogs.includes("error") || lowerLogs.includes("failed")) {
    return { stage: migrationStages[8], details: "Deployment encountered an error" };
  }
  if (lowerLogs.includes("live") || lowerLogs.includes("deployed successfully")) {
    return { stage: migrationStages[7], details: "Deployment is live" };
  }
  if (lowerLogs.includes("health check") || lowerLogs.includes("verifying")) {
    return { stage: migrationStages[6], details: "Running health checks" };
  }
  if (lowerLogs.includes("deploying") || lowerLogs.includes("uploading")) {
    return { stage: migrationStages[5], details: "Deploying to edge servers" };
  }
  if (lowerLogs.includes("optimizing") || lowerLogs.includes("minifying")) {
    return { stage: migrationStages[4], details: "Optimizing build output" };
  }
  if (lowerLogs.includes("building") || lowerLogs.includes("compiling") || lowerLogs.includes("bundling")) {
    return { stage: migrationStages[3], details: "Building project" };
  }
  if (lowerLogs.includes("installing") || lowerLogs.includes("npm install") || lowerLogs.includes("yarn")) {
    return { stage: migrationStages[2], details: "Installing dependencies" };
  }
  if (lowerLogs.includes("cloning") || lowerLogs.includes("git clone")) {
    return { stage: migrationStages[1], details: "Cloning repository" };
  }
  if (lowerLogs.includes("queued") || lowerLogs.includes("pending")) {
    return { stage: migrationStages[0], details: "Waiting to start" };
  }
  
  return { stage: migrationStages[0], details: "Initializing" };
}

function DeploymentsPage() {
  const { data: deployments, refetch } = useApiData(listDeployments, mockDeployments, []);
  const [showModal, setShowModal] = useState(false);
  const [repo, setRepo] = useState("");
  const [branch, setBranch] = useState("main");
  const [name, setName] = useState("");
  const [framework, setFramework] = useState("auto");
  const [buildCommand, setBuildCommand] = useState("");
  const [outputDir, setOutputDir] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [logsModal, setLogsModal] = useState<{ id: string; name: string } | null>(null);
  const [logs, setLogs] = useState("");
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [showRawLogs, setShowRawLogs] = useState(false);
  const [envVars, setEnvVars] = useState<Record<string, string>>({});
  const [editingDeployment, setEditingDeployment] = useState<Deployment | null>(null);

  // GitHub App integration
  const [githubConnected, setGithubConnected] = useState(false);
  const [githubAccount, setGithubAccount] = useState<string | null>(null);
  const [githubRepos, setGithubRepos] = useState<{ full_name: string; name: string; html_url: string; default_branch: string }[]>([]);
  const [githubBranches, setGithubBranches] = useState<{ name: string }[]>([]);
  const [githubLoading, setGithubLoading] = useState(false);

  useEffect(() => {
    if (!showModal) return;
    setGithubLoading(true);
    getGitHubRepos().then((res) => {
      setGithubConnected(res.connected);
      setGithubAccount(res.account || null);
      setGithubRepos(res.repos || []);
    }).finally(() => setGithubLoading(false));
  }, [showModal]);

  async function handleGitHubInstall() {
    const res = await getGitHubInstall();
    if (res.url) {
      window.open(res.url, "_blank", "width=1200,height=800");
    }
  }

  async function handleRepoSelect(fullName: string) {
    setRepo(fullName);
    const parts = fullName.split("/");
    setName(parts.length > 1 ? parts[1] : fullName);
    setGithubLoading(true);
    try {
      const res = await getGitHubBranches(fullName);
      setGithubBranches(res.branches || []);
      if (res.branches?.length) {
        const main = res.branches.find(b => b.name === "main") || res.branches.find(b => b.name === "master") || res.branches[0];
        setBranch(main.name);
      }
    } finally {
      setGithubLoading(false);
    }
  }

  // Auto-poll deployments in progress every 5 seconds
  useEffect(() => {
    if (!deployments || !Array.isArray(deployments) || deployments.length === 0) return;
    const hasInProgress = deployments.some((d) =>
      d?.status === "Deploying" || d?.status === "Queued"
    );
    if (!hasInProgress) return;

    const interval = setInterval(() => {
      refetch();
    }, 5000);

    return () => clearInterval(interval);
  }, [deployments, refetch]);

  async function handleSave() {
    if (!repo.trim() || !name.trim()) return;
    setBusy(true);
    try {
      if (editingDeployment) {
        await updateDeployment(editingDeployment.id, {
          name: name.trim(),
          framework,
          repo: repo.trim(),
          branch: branch.trim(),
          build_command: buildCommand,
          output_dir: outputDir,
          env_vars: envVars,
        });
      } else {
        await createDeployment(repo.trim(), branch.trim(), name.trim(), framework, buildCommand, outputDir, envVars);
      }
      setShowModal(false);
      setRepo("");
      setBranch("main");
      setName("");
      setFramework("auto");
      setBuildCommand("");
      setOutputDir("");
      setEnvVars({});
      setShowAdvanced(false);
      setEditingDeployment(null);
      refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : `Failed to ${editingDeployment ? "update" : "create"} deployment`);
    } finally {
      setBusy(false);
    }
  }

  function handleFrameworkChange(value: string) {
    setFramework(value);
    const selected = frameworks.find(f => f.value === value);
    if (selected && selected.outputDir) {
      setOutputDir(selected.outputDir);
    }
  }

  async function handleViewLogs(id: string, name: string) {
    setLogsModal({ id, name });
    setLoadingLogs(true);
    setLogs("");
    try {
      const logData = await getDeploymentLogs(id);
      setLogs(logData || "No logs available");
    } catch (err) {
      setLogs("Failed to load logs");
    } finally {
      setLoadingLogs(false);
    }
  }

  async function handleRetry(id: string) {
    try {
      await retryDeployment(id);
      refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to retry deployment");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this deployment?")) return;
    try {
      await deleteDeployment(id);
      refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete deployment");
    }
  }

  function handleEdit(d: Deployment) {
    setEditingDeployment(d);
    setRepo((d as any).repo || "");
    setBranch(d.branch || "main");
    setName(d.name || "");
    setFramework((d as any).framework || d.framework || "auto");
    setBuildCommand((d as any).build_command || "");
    setOutputDir((d as any).output_dir || "");
    setEnvVars((d as any).env_vars || {});
    setShowAdvanced(Boolean((d as any).build_command || (d as any).output_dir || Object.keys((d as any).env_vars || {}).length));
    setShowModal(true);
  }

  return (
    <div>
      <PageHeader
        title="Deployments"
        description="Every production and preview deploy across your projects."
        searchPlaceholder="Search by project, branch, commit…"
        actions={
          <>
            <button className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted">
              <Filter className="size-4" /> Filter
            </button>
            <button onClick={() => {
              setEditingDeployment(null);
              setRepo("");
              setBranch("main");
              setName("");
              setFramework("auto");
              setBuildCommand("");
              setOutputDir("");
              setEnvVars({});
              setShowAdvanced(false);
              setShowModal(true);
            }} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110">
              <Rocket className="size-4" /> New deployment
            </button>
          </>
        }
      />

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
          <div className="neu-raised w-full max-w-md max-h-[90vh] overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">{editingDeployment ? "Edit Deployment" : "New Deployment"}</h2>
              <button onClick={() => { setShowModal(false); setEditingDeployment(null); }} className="text-muted-foreground hover:text-foreground">
                <X className="size-5" />
              </button>
            </div>
            <div className="space-y-4">
              {!githubConnected && !editingDeployment && (
                <div className="rounded-lg border border-border bg-muted/30 p-4 text-center">
                  <p className="text-sm text-muted-foreground mb-2">Connect the Savannah Cloud GitHub App to deploy from your repositories.</p>
                  <button onClick={handleGitHubInstall} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110">
                    <Github className="size-4" /> Connect GitHub
                  </button>
                </div>
              )}
              {githubConnected && !editingDeployment && (
                <div>
                  <label className="mb-2 block text-sm text-muted-foreground">GitHub Account: <span className="text-foreground">{githubAccount}</span></label>
                  <select
                    value={githubRepos.find(r => r.full_name === repo) ? repo : ""}
                    onChange={(e) => handleRepoSelect(e.target.value)}
                    disabled={githubLoading}
                    className="neu-inset h-12 w-full px-4 text-sm text-foreground focus:outline-none"
                  >
                    <option value="">Select a repository…</option>
                    {githubRepos.map((r) => (
                      <option key={r.full_name} value={r.full_name}>{r.full_name}</option>
                    ))}
                  </select>
                  {githubLoading && <Loader2 className="mt-2 size-4 animate-spin text-muted-foreground" />}
                </div>
              )}
              <div>
                <label className="mb-2 block text-sm text-muted-foreground">GitHub Repository</label>
                <div className="relative">
                  <Github className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={repo}
                    onChange={(e) => setRepo(e.target.value)}
                    placeholder="owner/repo"
                    className="neu-inset h-12 w-full pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm text-muted-foreground">Branch</label>
                <div className="relative">
                  <GitBranch className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="main"
                    className="neu-inset h-12 w-full pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm text-muted-foreground">Project Name</label>
                <div className="relative">
                  <Rocket className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="my-awesome-project"
                    className="neu-inset h-12 w-full pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm text-muted-foreground">Framework</label>
                <div className="relative">
                  <select
                    value={framework}
                    onChange={(e) => handleFrameworkChange(e.target.value)}
                    className="neu-inset h-12 w-full px-4 text-sm text-foreground focus:outline-none"
                  >
                    {frameworks.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              >
                <Settings className="size-4" />
                Advanced settings
                {showAdvanced ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </button>
              {showAdvanced && (
                <div className="space-y-4 pt-2">
                  <div>
                    <label className="mb-2 block text-sm text-muted-foreground">Build Command (optional)</label>
                    <input
                      type="text"
                      value={buildCommand}
                      onChange={(e) => setBuildCommand(e.target.value)}
                      placeholder="npm run build"
                      className="neu-inset h-12 w-full px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-muted-foreground">Output Directory (optional)</label>
                    <input
                      type="text"
                      value={outputDir}
                      onChange={(e) => setOutputDir(e.target.value)}
                      placeholder="dist"
                      className="neu-inset h-12 w-full px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-muted-foreground">Environment Variables</label>
                    <div className="space-y-2">
                      {Object.entries(envVars).map(([key, value]) => (
                        <div key={key} className="flex gap-2">
                          <input
                            type="text"
                            value={key}
                            onChange={(e) => {
                              const updated = { ...envVars };
                              delete updated[key];
                              updated[e.target.value] = value;
                              setEnvVars(updated);
                            }}
                            placeholder="KEY"
                            className="neu-inset h-10 w-1/3 px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                          />
                          <input
                            type="text"
                            value={value}
                            onChange={(e) => setEnvVars({ ...envVars, [key]: e.target.value })}
                            placeholder="value"
                            className="neu-inset h-10 flex-1 px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                          />
                          <button
                            onClick={() => {
                              const updated = { ...envVars };
                              delete updated[key];
                              setEnvVars(updated);
                            }}
                            className="grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ))}
                      <button
                        onClick={() => setEnvVars({ ...envVars, "": "" })}
                        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                      >
                        <Plus className="size-4" />
                        Add variable
                      </button>
                    </div>
                  </div>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => { setShowModal(false); setEditingDeployment(null); }}
                  disabled={busy}
                  className="flex-1 rounded-full border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={busy || !repo.trim() || !name.trim()}
                  className="flex-1 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="inline size-4 animate-spin" /> : editingDeployment ? "Update" : "Deploy"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <SurfaceCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-medium">Project</th>
                <th className="px-6 py-3 font-medium">Framework</th>
                <th className="px-6 py-3 font-medium">Branch · Commit</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Region</th>
                <th className="px-6 py-3 font-medium">Build</th>
                <th className="px-6 py-3 font-medium">Deployed</th>
                <th className="px-6 py-3 text-right font-medium" />
              </tr>
            </thead>
            <tbody>
              {deployments && Array.isArray(deployments) && deployments.length > 0 && deployments.filter((d): d is NonNullable<typeof d> => d != null && d.id != null).map((d) => {
                // Ensure all required fields have fallbacks
                const safeName = d.name || d.id || "unknown";
                const safeBranch = d.branch || "main";
                const safeCommit = d.commit || "unknown";
                const safeRegion = d.region || "nbo1";
                const safeStatus = d.status || "Queued";
                const safeFramework = d.framework || "Auto-detect";
                const safeAuthor = d.author || "unknown";

                return (
                <tr key={d.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Rocket className="size-4" />
                      </div>
                      <div>
                        <div className="font-medium text-foreground">{safeName}</div>
                        <div className="text-xs text-muted-foreground">{safeAuthor}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${frameworkBadge[safeFramework] ?? "bg-muted text-muted-foreground"}`}>
                      {safeFramework}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <GitBranch className="size-3" /> {safeBranch}
                    </div>
                    <div className="num mt-0.5 text-xs text-muted-foreground/70">{safeCommit}</div>
                  </td>
                  <td className="px-6 py-4">
                    <StatusPill
                      status={
                        safeStatus === "Deploying" || safeStatus === "Queued"
                          ? getMigrationStage(d.buildLogs || "").stage.title?.split(" ")?.slice(0, 2)?.join(" ") || safeStatus
                          : safeStatus
                      }
                      tone={
                        safeStatus === "Live"
                          ? "success"
                          : safeStatus === "Failed"
                          ? "danger"
                          : safeStatus === "Deploying"
                          ? "info"
                          : "warning"
                      }
                    />
                  </td>
                  <td className="px-6 py-4 text-xs uppercase tracking-wider text-muted-foreground">{safeRegion}</td>
                  <td className="num px-6 py-4 text-xs text-muted-foreground">{duration(d.buildSeconds)}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground"><TimeAgo iso={d.deployedAt} /></td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleViewLogs(d.id, safeName)}
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted"
                        title="View logs"
                      >
                        <Terminal className="size-4" />
                      </button>
                      {safeStatus === "Failed" && (
                        <button
                          onClick={() => handleRetry(d.id)}
                          className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted"
                          title="Retry deployment"
                        >
                          <RefreshCw className="size-4" />
                        </button>
                      )}
                      <a
                        href={`https://${safeName.toLowerCase().replace(/\s+/g, '-')}.savannahcloud.com`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted"
                        title="Open site"
                      >
                        <ExternalLink className="size-4" />
                      </a>
                      <button
                        onClick={() => handleEdit(d)}
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted"
                        title="Edit deployment"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(d.id)}
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-danger"
                        title="Delete deployment"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      {logsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="neu-raised w-full max-w-4xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Deployment: {logsModal.name}</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowRawLogs(!showRawLogs)}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {showRawLogs ? "View Migration" : "View Raw Logs"}
                </button>
                <button onClick={() => setLogsModal(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-5" />
                </button>
              </div>
            </div>
            
            {showRawLogs ? (
              <div className="neu-inset max-h-[500px] overflow-auto rounded-lg bg-black p-4">
                {loadingLogs ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Loading logs...
                  </div>
                ) : (
                  <pre className="whitespace-pre-wrap text-xs text-green-400 font-mono">{logs}</pre>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {loadingLogs ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Loading migration status...
                  </div>
                ) : (
                  <>
                    <div className="text-center">
                      <h3 className="text-2xl font-semibold text-foreground mb-2">
                        {getMigrationStage(logs).stage.title}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {getMigrationStage(logs).stage.subtext}
                      </p>
                    </div>
                    
                    <div className="flex items-center justify-center gap-2">
                      {migrationStages.map((stage, idx) => {
                        const currentStage = getMigrationStage(logs).stage;
                        const isActive = stage.id === currentStage.id;
                        const isCompleted = migrationStages.findIndex(s => s.id === currentStage.id) > idx;
                        const isFailed = currentStage.id === "failed";
                        
                        return (
                          <div
                            key={stage.id}
                            className={`h-2 w-8 rounded-full transition-all ${
                              isFailed && stage.id === "failed"
                                ? "bg-danger"
                                : isActive
                                ? "bg-primary"
                                : isCompleted
                                ? "bg-success"
                                : "bg-muted"
                            }`}
                          />
                        );
                      })}
                    </div>
                    
                    <div className="neu-inset max-h-[300px] overflow-auto rounded-lg bg-black p-4">
                      <pre className="whitespace-pre-wrap text-xs text-green-400 font-mono">{logs}</pre>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <StacksSection />
    </div>
  );
}
