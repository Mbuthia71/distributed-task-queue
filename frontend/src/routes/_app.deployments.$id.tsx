import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft, Plus, Trash2, Save, Loader2, Globe, KeyRound, Terminal, Zap, Rocket,
  CheckCircle, AlertCircle, XCircle, RefreshCw, RotateCcw, Activity, Settings as SettingsIcon,
  Cpu, HardDrive, Network, History, ExternalLink, GitBranch, Calendar, Clock, Code2,
} from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import {
  getDeployment,
  updateDeployment,
  deleteDeployment,
  getDeploymentEnvVars,
  setDeploymentEnvVars,
  setDeploymentDomain,
  deleteDeploymentDomain,
  verifyDeploymentDomain,
  getDeploymentHistory,
  rollbackDeployment,
  getDeploymentMetrics,
  createDeployment,
  type RawDeployment,
  type DeploymentMetricsPoint,
} from "@/lib/services";

export const Route = createFileRoute("/_app/deployments/$id")({
  component: DeploymentDetailPage,
});

type TabKey = "overview" | "settings" | "integrations" | "domain" | "metrics" | "history" | "logs";

const TABS: { key: TabKey; label: string; icon: typeof Activity }[] = [
  { key: "overview", label: "Overview", icon: Activity },
  { key: "settings", label: "Settings", icon: SettingsIcon },
  { key: "integrations", label: "Integrations", icon: KeyRound },
  { key: "domain", label: "Domain", icon: Globe },
  { key: "metrics", label: "Metrics", icon: Cpu },
  { key: "history", label: "History", icon: History },
  { key: "logs", label: "Logs", icon: Terminal },
];

const statusTone: Record<string, "success" | "warning" | "danger" | "info"> = {
  live: "success",
  building: "info",
  queued: "warning",
  failed: "danger",
};

function getCreativeMessage(message: string): { icon: any; color: string; creative: string } {
  const lower = message.toLowerCase();
  if (lower.includes("cloning") || lower.includes("fetching")) return { icon: Rocket, color: "text-blue-400", creative: "🌍 Tracking down the herd's territory..." };
  if (lower.includes("building") || lower.includes("compile")) return { icon: Zap, color: "text-yellow-400", creative: "⚡ Forging the artifacts..." };
  if (lower.includes("docker") || lower.includes("container")) return { icon: Terminal, color: "text-purple-400", creative: "🐳 Wrangling the containers..." };
  if (lower.includes("port") || lower.includes("allocate")) return { icon: Globe, color: "text-green-400", creative: "🏔️ Staking out grazing grounds..." };
  if (lower.includes("health") || lower.includes("check")) return { icon: CheckCircle, color: "text-cyan-400", creative: "🩺 Checking the herd's pulse..." };
  if (lower.includes("error") || lower.includes("failed")) return { icon: AlertCircle, color: "text-red-400", creative: "⚠️ Something spooked the herd..." };
  if (lower.includes("live") || lower.includes("deployed")) return { icon: CheckCircle, color: "text-emerald-400", creative: "🎉 The herd is roaming free!" };
  return { icon: Terminal, color: "text-muted-foreground", creative: "" };
}

function DeploymentDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>("overview");
  const [deployment, setDeployment] = useState<RawDeployment | null>(null);
  const [loading, setLoading] = useState(true);
  const [redeploying, setRedeploying] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function loadDeployment() {
    try {
      const d = await getDeployment(id);
      setDeployment(d);
    } catch (err) {
      console.error("Failed to load deployment", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDeployment();
  }, [id]);

  const isActive = deployment?.status === "building" || deployment?.status === "queued";

  useEffect(() => {
    if (!isActive) return;
    const t = setInterval(loadDeployment, 2500);
    return () => clearInterval(t);
  }, [isActive, id]);

  async function handleRedeploy() {
    if (!deployment) return;
    setRedeploying(true);
    try {
      await createDeployment(deployment.repo, deployment.branch, deployment.name, deployment.framework);
      await loadDeployment();
    } catch (err) {
      alert("Failed to queue redeploy");
    } finally {
      setRedeploying(false);
    }
  }

  async function handleDelete() {
    if (!deployment) return;
    if (!confirm("Are you sure you want to delete this deployment?")) return;
    setDeleting(true);
    try {
      await deleteDeployment(deployment.id);
      navigate({ to: "/deployments" });
    } catch (err) {
      alert("Failed to delete deployment");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!deployment) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <AlertCircle className="mb-3 size-12 text-muted-foreground" />
        <p className="mb-4 font-semibold text-foreground">Deployment not found</p>
        <button
          onClick={() => navigate({ to: "/deployments" })}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
        >
          <ArrowLeft className="size-4" /> Back to deployments
        </button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={deployment.name || deployment.repo}
        description={`${deployment.repo} · ${deployment.branch}`}
        actions={
          <div className="flex items-center gap-3">
            {deployment.url && deployment.status === "live" && (
              <a
                href={deployment.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
              >
                <ExternalLink className="size-4" /> Visit site
              </a>
            )}
            <button
              onClick={handleRedeploy}
              disabled={redeploying}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              {redeploying ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              Redeploy
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="inline-flex items-center gap-2 rounded-full border border-danger/30 bg-danger-soft px-4 py-2 text-sm font-medium text-danger hover:brightness-95 disabled:opacity-50"
            >
              {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Delete
            </button>
            <button
              onClick={() => navigate({ to: "/deployments" })}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              <ArrowLeft className="size-4" /> Back
            </button>
          </div>
        }
      />

      <SurfaceCard className="overflow-hidden p-0">
        <div className="flex gap-1 overflow-x-auto border-b border-border/50 px-3">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                tab === key
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>

        <div className="min-h-[360px] p-6">
          {tab === "overview" && <OverviewTab deployment={deployment} />}
          {tab === "settings" && <SettingsTab deployment={deployment} onUpdate={loadDeployment} />}
          {tab === "integrations" && <IntegrationsTab id={id} />}
          {tab === "domain" && <DomainTab deployment={deployment} onUpdate={loadDeployment} />}
          {tab === "metrics" && <MetricsTab id={id} />}
          {tab === "history" && <HistoryTab id={id} />}
          {tab === "logs" && <LogsTab id={id} />}
        </div>
      </SurfaceCard>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: typeof Activity; label: string; value: string }) {
  return (
    <div className="neu-inset rounded-lg p-4">
      <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-4" />
        {label}
      </div>
      <p className="font-semibold text-foreground">{value}</p>
    </div>
  );
}

function OverviewTab({ deployment }: { deployment: RawDeployment }) {
  return (
    <div className="space-y-6">
      {deployment.status === "live" && (
        <div className="flex items-center justify-between rounded-lg bg-success-soft p-4">
          <div className="flex items-center gap-3">
            <CheckCircle className="size-5 text-success" />
            <div>
              <p className="font-semibold text-success">Deployment is live</p>
              <p className="text-sm text-muted-foreground">Your application is running successfully</p>
            </div>
          </div>
        </div>
      )}
      {deployment.status === "failed" && (
        <div className="rounded-lg bg-danger-soft p-4">
          <div className="flex items-center gap-3">
            <XCircle className="size-5 text-danger" />
            <div>
              <p className="font-semibold text-danger">Deployment failed</p>
              <p className="text-sm text-muted-foreground">Check the Logs tab for more details</p>
            </div>
          </div>
        </div>
      )}
      {(deployment.status === "building" || deployment.status === "queued") && (
        <div className="rounded-lg bg-warning-soft p-4">
          <div className="flex items-center gap-3">
            <Loader2 className="size-5 animate-spin text-warning" />
            <div>
              <p className="font-semibold text-warning">Deployment in progress</p>
              <p className="text-sm text-muted-foreground">Your application is being deployed</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={GitBranch} label="Branch" value={deployment.branch} />
        <StatCard icon={Zap} label="Framework" value={deployment.framework || "Auto"} />
        <StatCard icon={Calendar} label="Created" value={new Date(deployment.created_at).toLocaleDateString()} />
        <StatCard icon={Clock} label="Last updated" value={new Date(deployment.updated_at).toLocaleDateString()} />
      </div>

      <div className="neu-inset rounded-lg p-4">
        <h3 className="mb-3 flex items-center gap-2 font-semibold text-foreground">
          <Code2 className="size-4" /> Repository
        </h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Repository</span>
            <span className="font-mono text-foreground">{deployment.repo}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Branch</span>
            <span className="font-mono text-foreground">{deployment.branch}</span>
          </div>
          {deployment.commit_sha && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Commit</span>
              <span className="font-mono text-foreground">{deployment.commit_sha.slice(0, 8)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SettingsTab({ deployment, onUpdate }: { deployment: RawDeployment; onUpdate: () => void }) {
  const [name, setName] = useState(deployment.name || "");
  const [framework, setFramework] = useState(deployment.framework || "unknown");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await updateDeployment(deployment.id, { name, framework });
      onUpdate();
    } catch (err) {
      alert("Failed to update settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <label className="mb-2 block text-sm font-medium text-muted-foreground">Deployment Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="neu-inset h-10 w-full px-4 text-sm text-foreground focus:outline-none"
        />
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium text-muted-foreground">Framework</label>
        <select
          value={framework}
          onChange={(e) => setFramework(e.target.value)}
          className="neu-inset h-10 w-full px-4 text-sm text-foreground focus:outline-none"
        >
          <option value="unknown">Auto-detect</option>
          <option value="vite">Vite</option>
          <option value="next">Next.js (Static)</option>
          <option value="next-ssr">Next.js (SSR)</option>
          <option value="nuxt">Nuxt</option>
          <option value="sveltekit">SvelteKit</option>
          <option value="remix">Remix</option>
          <option value="astro">Astro</option>
          <option value="go">Go</option>
          <option value="python">Python</option>
        </select>
      </div>
      <div className="border-t border-border/50 pt-4">
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save Settings
        </button>
      </div>
    </div>
  );
}

function IntegrationsTab({ id }: { id: string }) {
  const [envVars, setEnvVars] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getDeploymentEnvVars(id)
      .then((env) => setEnvVars(env || {}))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSave() {
    setSaving(true);
    try {
      await setDeploymentEnvVars(id, envVars);
    } catch (err) {
      alert("Failed to save environment variables");
    } finally {
      setSaving(false);
    }
  }

  function addEnvVar() {
    setEnvVars({ ...envVars, "": "" });
  }
  function updateEnvVar(key: string, newKey: string, value: string) {
    const updated = { ...envVars };
    delete updated[key];
    updated[newKey] = value;
    setEnvVars(updated);
  }
  function removeEnvVar(key: string) {
    const updated = { ...envVars };
    delete updated[key];
    setEnvVars(updated);
  }

  if (loading) {
    return <Loader2 className="size-6 animate-spin text-muted-foreground" />;
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-foreground">Environment Variables</h3>
          <p className="text-sm text-muted-foreground">Set environment variables for your deployment</p>
        </div>
        <button
          onClick={addEnvVar}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
        >
          <Plus className="size-4" /> Add Variable
        </button>
      </div>

      <div className="space-y-3">
        {Object.entries(envVars).map(([key, value]) => (
          <div key={key} className="flex gap-3">
            <input
              type="text"
              value={key}
              onChange={(e) => updateEnvVar(key, e.target.value, value)}
              placeholder="KEY"
              className="neu-inset h-10 w-1/3 px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <input
              type="text"
              value={value}
              onChange={(e) => updateEnvVar(key, key, e.target.value)}
              placeholder="value"
              className="neu-inset h-10 flex-1 px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <button
              onClick={() => removeEnvVar(key)}
              className="grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
        {Object.keys(envVars).length === 0 && (
          <p className="text-center text-sm text-muted-foreground">No environment variables yet.</p>
        )}
      </div>

      <div className="mt-4 flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {saving ? "Saving..." : "Save Variables"}
        </button>
      </div>
    </div>
  );
}

function DomainTab({ deployment, onUpdate }: { deployment: RawDeployment; onUpdate: () => void }) {
  const [customDomain, setCustomDomain] = useState(deployment.custom_domain || "");
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);

  async function handleSetDomain() {
    if (!customDomain.trim()) return;
    setSaving(true);
    try {
      await setDeploymentDomain(deployment.id, customDomain.trim());
      onUpdate();
    } catch (err) {
      alert("Failed to set custom domain");
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify() {
    setVerifying(true);
    try {
      await verifyDeploymentDomain(deployment.id);
      onUpdate();
    } catch (err: any) {
      alert(err?.message || "Domain verification failed");
    } finally {
      setVerifying(false);
    }
  }

  async function handleRemoveDomain() {
    if (!confirm("Remove custom domain?")) return;
    setSaving(true);
    try {
      await deleteDeploymentDomain(deployment.id);
      setCustomDomain("");
      onUpdate();
    } catch (err) {
      alert("Failed to remove custom domain");
    } finally {
      setSaving(false);
    }
  }

  const hasDomain = !!deployment.custom_domain;

  return (
    <div className="max-w-xl">
      <h3 className="mb-2 text-lg font-semibold text-foreground">Custom Domain</h3>
      <p className="mb-4 text-sm text-muted-foreground">Point your own domain to this deployment</p>

      {hasDomain ? (
        <div className="space-y-4">
          <div className="neu-inset flex items-center justify-between rounded-lg px-4 py-3">
            <div>
              <div className="font-medium text-foreground">{deployment.custom_domain}</div>
              <div className="mt-1 flex items-center gap-2">
                <StatusPill
                  status={deployment.custom_domain_verified ? "Verified" : "Pending"}
                  tone={deployment.custom_domain_verified ? "success" : "warning"}
                />
                {deployment.custom_domain_verified && (
                  <StatusPill status={deployment.custom_domain_ssl ? "SSL Active" : "SSL Pending"} tone={deployment.custom_domain_ssl ? "success" : "warning"} />
                )}
              </div>
            </div>
            <button
              onClick={handleRemoveDomain}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Remove
            </button>
          </div>
          {!deployment.custom_domain_verified && (
            <div className="space-y-3 rounded-lg bg-warning-soft p-4 text-sm text-warning">
              <p><strong>DNS Configuration Required:</strong> Add an A record pointing to our server IP.</p>
              <div className="neu-inset space-y-1 rounded p-3 font-mono text-xs text-foreground">
                <div>Type: A</div>
                <div>Name: @</div>
                <div>Value: 178.105.152.34</div>
              </div>
              <button
                onClick={handleVerify}
                disabled={verifying}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
              >
                {verifying ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle className="size-4" />}
                Verify DNS
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex gap-3">
          <input
            type="text"
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            placeholder="app.example.com"
            className="neu-inset h-10 flex-1 px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            onClick={handleSetDomain}
            disabled={saving || !customDomain.trim()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Globe className="size-4" />}
            Add Domain
          </button>
        </div>
      )}
    </div>
  );
}

function MetricCard({ icon: Icon, label, value }: { icon: typeof Activity; label: string; value: string }) {
  return (
    <div className="neu-inset rounded-lg p-4">
      <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-4" />
        {label}
      </div>
      <p className="text-lg font-semibold text-foreground">{value}</p>
    </div>
  );
}

function MetricsTab({ id }: { id: string }) {
  const [metrics, setMetrics] = useState<DeploymentMetricsPoint[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await getDeploymentMetrics(id);
      setMetrics(data);
    } catch {
      // metrics may not exist yet
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  const latest = metrics[0];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Activity className="size-4" /> Resource Usage
        </h3>
        <button
          onClick={load}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
        >
          <RefreshCw className="size-4" /> Refresh
        </button>
      </div>

      {loading ? (
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      ) : !latest ? (
        <div className="py-12 text-center">
          <Activity className="mx-auto mb-3 size-12 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No metrics available yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard icon={Cpu} label="CPU Usage" value={`${latest.cpu_percent.toFixed(1)}%`} />
          <MetricCard icon={HardDrive} label="Memory" value={`${latest.memory_mb} MB`} />
          <MetricCard icon={Activity} label="Memory %" value={`${latest.memory_percent.toFixed(1)}%`} />
          <MetricCard icon={Network} label="Network In" value={`${latest.network_in_mb} MB`} />
          <MetricCard icon={Network} label="Network Out" value={`${latest.network_out_mb} MB`} />
          <MetricCard icon={HardDrive} label="Disk Usage" value={`${latest.disk_mb} MB`} />
        </div>
      )}
    </div>
  );
}

function HistoryTab({ id }: { id: string }) {
  const [history, setHistory] = useState<RawDeployment[]>([]);
  const [loading, setLoading] = useState(false);
  const [rollingBack, setRollingBack] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      setHistory(await getDeploymentHistory(id));
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function handleRollback(commitSHA: string) {
    if (!confirm(`Roll back to commit ${commitSHA.slice(0, 8)}?`)) return;
    setRollingBack(commitSHA);
    try {
      await rollbackDeployment(id, commitSHA);
      await load();
    } catch (err) {
      alert("Failed to roll back deployment");
    } finally {
      setRollingBack(null);
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <History className="size-4" /> Deployment History
        </h3>
        <button
          onClick={load}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
        >
          <RefreshCw className="size-4" /> Refresh
        </button>
      </div>

      {loading ? (
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      ) : history.length === 0 ? (
        <div className="py-12 text-center">
          <History className="mx-auto mb-3 size-12 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No deployment history yet</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border/50">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Commit</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {history.map((h, i) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 font-mono text-xs text-foreground">{h.commit_sha?.slice(0, 8) || "N/A"}</td>
                  <td className="px-4 py-3">
                    <StatusPill status={h.status} tone={statusTone[h.status] || "neutral" as any} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(h.updated_at).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    {i > 0 && h.commit_sha && (
                      <button
                        onClick={() => handleRollback(h.commit_sha)}
                        disabled={rollingBack === h.commit_sha}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                      >
                        {rollingBack === h.commit_sha ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                        Rollback
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function LogsTab({ id }: { id: string }) {
  const [logs, setLogs] = useState<Array<{ timestamp: string; level: string; message: string }>>([]);
  const [streamingLogs, setStreamingLogs] = useState(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let eventSource: EventSource | null = null;

    function connectLogs() {
      eventSource = new EventSource(`/api/deployments/${id}/logs/stream`);
      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setLogs((prev) => [...prev, data]);
          setTimeout(() => {
            logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 100);
        } catch (e) {
          // Ignore heartbeat messages
        }
      };
      eventSource.onerror = () => {
        setStreamingLogs(false);
        eventSource?.close();
      };
      eventSource.onopen = () => setStreamingLogs(true);
    }

    connectLogs();
    return () => eventSource?.close();
  }, [id]);

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
          <Terminal className="size-5" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">Deployment Logs</h3>
          <p className="text-sm text-muted-foreground">{streamingLogs ? "🔴 Live streaming" : "⚪ Disconnected"}</p>
        </div>
      </div>

      <div className="neu-inset rounded-lg bg-black p-4 font-mono text-sm">
        <div className="max-h-96 space-y-2 overflow-y-auto">
          {logs.length === 0 ? (
            <div className="italic text-muted-foreground">Waiting for logs...</div>
          ) : (
            logs.map((log, idx) => {
              const { icon: Icon, color, creative } = getCreativeMessage(log.message);
              return (
                <div key={idx} className="flex gap-2">
                  <span className="text-xs text-muted-foreground">{new Date(log.timestamp).toLocaleTimeString()}</span>
                  <span className={color}><Icon className="mr-1 inline size-4" /></span>
                  <span className="text-foreground">{log.message}</span>
                  {creative && <span className="ml-2 italic text-muted-foreground">{creative}</span>}
                </div>
              );
            })
          )}
          <div ref={logsEndRef} />
        </div>
      </div>
    </div>
  );
}
