import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Plus, Trash2, Save, Loader2, Globe, KeyRound, X, Terminal, Zap, Rocket, CheckCircle, AlertCircle } from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { useNavigate } from "@tanstack/react-router";
import {
  getDeploymentEnvVars,
  setDeploymentEnvVars,
  getDeploymentDomain,
  setDeploymentDomain,
  deleteDeploymentDomain,
} from "@/lib/services";

export const Route = createFileRoute("/_app/deployments/$id")({
  component: DeploymentDetailPage,
});

function DeploymentDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [envVars, setEnvVars] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customDomain, setCustomDomain] = useState("");
  const [domainVerified, setDomainVerified] = useState(false);
  const [savingDomain, setSavingDomain] = useState(false);
  const [logs, setLogs] = useState<Array<{ timestamp: string; level: string; message: string }>>([]);
  const [streamingLogs, setStreamingLogs] = useState(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Real-time log streaming
  useEffect(() => {
    let eventSource: EventSource | null = null;

    function connectLogs() {
      eventSource = new EventSource(`/api/deployments/${id}/logs/stream`);

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setLogs((prev) => [...prev, data]);
          // Auto-scroll to bottom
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

      eventSource.onopen = () => {
        setStreamingLogs(true);
      };
    }

    connectLogs();

    return () => {
      eventSource?.close();
    };
  }, [id]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [env, domain] = await Promise.all([
          getDeploymentEnvVars(id),
          getDeploymentDomain(id),
        ]);
        setEnvVars(env || {});
        if (domain) {
          setCustomDomain(domain.domain);
          setDomainVerified(domain.verified);
        }
      } catch (err) {
        console.error("Failed to load deployment config", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  async function handleSaveEnvVars() {
    setSaving(true);
    try {
      await setDeploymentEnvVars(id, envVars);
    } catch (err) {
      alert("Failed to save environment variables");
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDomain() {
    if (!customDomain.trim()) return;
    setSavingDomain(true);
    try {
      await setDeploymentDomain(id, customDomain.trim());
      setDomainVerified(false);
    } catch (err) {
      alert("Failed to set custom domain");
    } finally {
      setSavingDomain(false);
    }
  }

  async function handleRemoveDomain() {
    setSavingDomain(true);
    try {
      await deleteDeploymentDomain(id);
      setCustomDomain("");
      setDomainVerified(false);
    } catch (err) {
      alert("Failed to remove custom domain");
    } finally {
      setSavingDomain(false);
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

  // Creative message transformer
  function getCreativeMessage(message: string): { icon: any; color: string; creative: string } {
    const lower = message.toLowerCase();

    if (lower.includes("cloning") || lower.includes("fetching")) {
      return { icon: Rocket, color: "text-blue-400", creative: "🌍 Tracking down the herd's territory..." };
    }
    if (lower.includes("building") || lower.includes("compile")) {
      return { icon: Zap, color: "text-yellow-400", creative: "⚡ Forging the artifacts..." };
    }
    if (lower.includes("docker") || lower.includes("container")) {
      return { icon: Terminal, color: "text-purple-400", creative: "🐳 Wrangling the containers..." };
    }
    if (lower.includes("port") || lower.includes("allocate")) {
      return { icon: Globe, color: "text-green-400", creative: "🏔️ Staking out grazing grounds..." };
    }
    if (lower.includes("health") || lower.includes("check")) {
      return { icon: CheckCircle, color: "text-cyan-400", creative: "🩺 Checking the herd's pulse..." };
    }
    if (lower.includes("error") || lower.includes("failed")) {
      return { icon: AlertCircle, color: "text-red-400", creative: "⚠️ Something spooked the herd..." };
    }
    if (lower.includes("live") || lower.includes("deployed")) {
      return { icon: CheckCircle, color: "text-emerald-400", creative: "🎉 The herd is roaming free!" };
    }

    return { icon: Terminal, color: "text-muted-foreground", creative: "" };
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Deployment Settings"
        description="Configure environment variables and custom domains."
        actions={
          <button
            onClick={() => navigate({ to: "/deployments" })}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            <ArrowLeft className="size-4" /> Back
          </button>
        }
      />

      <div className="space-y-6">
        {/* Real-time Logs */}
        <SurfaceCard className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <Terminal className="size-5" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">Deployment Logs</h3>
                <p className="text-sm text-muted-foreground">
                  {streamingLogs ? "🔴 Live streaming" : "⚪ Disconnected"}
                </p>
              </div>
            </div>
          </div>

          <div className="neu-inset rounded-lg bg-black p-4 font-mono text-sm">
            <div className="max-h-96 overflow-y-auto space-y-2">
              {logs.length === 0 ? (
                <div className="text-muted-foreground italic">Waiting for logs...</div>
              ) : (
                logs.map((log, idx) => {
                  const { icon: Icon, color, creative } = getCreativeMessage(log.message);
                  return (
                    <div key={idx} className="flex gap-2">
                      <span className="text-muted-foreground text-xs">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      <span className={color}>
                        <Icon className="inline size-4 mr-1" />
                      </span>
                      <span className="text-foreground">
                        {log.message}
                      </span>
                      {creative && (
                        <span className="text-muted-foreground italic ml-2">
                          {creative}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={logsEndRef} />
            </div>
          </div>
        </SurfaceCard>
        {/* Environment Variables */}
        <SurfaceCard className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <KeyRound className="size-5" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">Environment Variables</h3>
                <p className="text-sm text-muted-foreground">Set environment variables for your deployment</p>
              </div>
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
          </div>

          <div className="mt-4 flex justify-end">
            <button
              onClick={handleSaveEnvVars}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {saving ? "Saving..." : "Save Variables"}
            </button>
          </div>
        </SurfaceCard>

        {/* Custom Domain */}
        <SurfaceCard className="p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
              <Globe className="size-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">Custom Domain</h3>
              <p className="text-sm text-muted-foreground">Point your own domain to this deployment</p>
            </div>
          </div>

          {customDomain ? (
            <div className="space-y-4">
              <div className="neu-inset flex items-center justify-between rounded-lg px-4 py-3">
                <div>
                  <div className="font-medium text-foreground">{customDomain}</div>
                  <div className="flex items-center gap-2 mt-1">
                    <StatusPill status={domainVerified ? "Verified" : "Pending"} tone={domainVerified ? "success" : "warning"} />
                  </div>
                </div>
                <button
                  onClick={handleRemoveDomain}
                  disabled={savingDomain}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  {savingDomain ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                  Remove
                </button>
              </div>
              {!domainVerified && (
                <div className="rounded-lg bg-warning-soft p-4 text-sm text-warning">
                  <strong>DNS Configuration Required:</strong> Add a CNAME record pointing{" "}
                  <code className="neu-inset mx-1 rounded px-1">{customDomain}</code> to{" "}
                  <code className="neu-inset mx-1 rounded px-1">*.savannahcloud.com</code>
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
                disabled={savingDomain || !customDomain.trim()}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
              >
                {savingDomain ? <Loader2 className="size-4 animate-spin" /> : <Globe className="size-4" />}
                Add Domain
              </button>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
