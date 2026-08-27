import { useEffect, useState } from "react";
import { Boxes, Plus, Pencil, X, Trash2, Loader2, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { TimeAgo } from "@/components/TimeAgo";
import {
  listStacks,
  createStack,
  updateStack,
  deleteStack,
  type StackData,
  type StackServiceInput,
} from "@/lib/services";

const toneFor = (status: string): "success" | "warning" | "danger" | "neutral" => {
  const s = status.toLowerCase();
  if (s === "live") return "success";
  if (s === "failed") return "danger";
  if (s === "building" || s === "queued") return "warning";
  return "neutral";
};

interface DraftService extends Omit<StackServiceInput, "env_vars"> {
  _key: string;
  env_vars: Record<string, { key: string; value: string }>;
}

function emptyService(): DraftService {
  return {
    _key: Math.random().toString(36).slice(2, 9),
    name: "",
    repo: "",
    branch: "main",
    subdirectory: "",
    container_port: 8080,
    expose: false,
    env_vars: {},
  };
}

export function StacksSection() {
  const [stacks, setStacks] = useState<StackData[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [stackName, setStackName] = useState("");
  const [services, setServices] = useState<DraftService[]>([emptyService()]);
  const [busy, setBusy] = useState(false);
  const [expandedStack, setExpandedStack] = useState<string | null>(null);
  const [editingStack, setEditingStack] = useState<StackData | null>(null);

  async function refetch() {
    try {
      const data = await listStacks();
      setStacks(data);
    } catch {
      // Stacks API may not exist yet on older backends — fail silently.
    }
  }

  useEffect(() => {
    refetch();
  }, []);

  useEffect(() => {
    const hasInProgress = stacks.some((s) => s.status === "queued" || s.status === "building");
    if (!hasInProgress) return;
    const interval = setInterval(refetch, 4000);
    return () => clearInterval(interval);
  }, [stacks]);

  function updateService(key: string, patch: Partial<DraftService>) {
    setServices((prev) => prev.map((s) => (s._key === key ? { ...s, ...patch } : s)));
  }

  function addServiceEnvVar(key: string) {
    setServices((prev) =>
      prev.map((s) => {
        if (s._key !== key) return s;
        const newId = Math.random().toString(36).slice(2, 9);
        return { ...s, env_vars: { ...s.env_vars, [newId]: { key: "", value: "" } } };
      }),
    );
  }

  function updateServiceEnvVar(serviceKey: string, envId: string, field: "key" | "value", newValue: string) {
    setServices((prev) =>
      prev.map((s) => {
        if (s._key !== serviceKey) return s;
        const envVar = s.env_vars[envId];
        if (!envVar) return s;
        return { ...s, env_vars: { ...s.env_vars, [envId]: { ...envVar, [field]: newValue } } };
      }),
    );
  }

  function removeServiceEnvVar(serviceKey: string, envId: string) {
    setServices((prev) =>
      prev.map((s) => {
        if (s._key !== serviceKey) return s;
        const vars = { ...s.env_vars };
        delete vars[envId];
        return { ...s, env_vars: vars };
      }),
    );
  }

  async function handleSave() {
    if (!stackName.trim() || services.some((s) => !s.repo.trim())) return;
    setBusy(true);
    try {
      const apiServices = services.map((s) => {
        // Convert env_vars from new structure to API format
        const apiEnvVars: Record<string, string> = {};
        Object.values(s.env_vars || {}).forEach((env) => {
          if (env.key && env.key.trim()) {
            apiEnvVars[env.key.trim()] = env.value || "";
          }
        });
        return {
          name: s.name.trim(),
          repo: s.repo.trim(),
          branch: s.branch || "main",
          subdirectory: s.subdirectory || "",
          framework: s.framework || "",
          container_port: s.container_port || 8080,
          expose: s.expose || false,
          env_vars: apiEnvVars,
        };
      });
      if (editingStack) {
        await updateStack(editingStack.id, stackName.trim(), apiServices);
      } else {
        await createStack(stackName.trim(), apiServices);
      }
      setShowModal(false);
      setStackName("");
      setServices([emptyService()]);
      setEditingStack(null);
      refetch();
    } catch (err: any) {
      alert(err?.message || `Failed to ${editingStack ? "update" : "create"} stack`);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this stack and stop all its services?")) return;
    try {
      await deleteStack(id);
      refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete stack");
    }
  }

  function handleEdit(stack: StackData) {
    setEditingStack(stack);
    setStackName(stack.name);
    setServices(
      (stack.services ?? []).map((svc) => {
        const envVars: Record<string, { key: string; value: string }> = {};
        Object.entries(svc.env_vars || {}).forEach(([key, value]) => {
          const id = Math.random().toString(36).slice(2, 9);
          envVars[id] = { key, value: value || "" };
        });
        return {
          _key: Math.random().toString(36).slice(2, 9),
          name: svc.name || "",
          repo: svc.repo || "",
          branch: svc.branch || "main",
          subdirectory: svc.subdirectory || "",
          framework: svc.framework || "",
          container_port: svc.container_port || 8080,
          expose: svc.expose || false,
          env_vars: envVars,
        };
      }),
    );
    setShowModal(true);
  }

  async function handleRetry(stack: StackData) {
    if (!confirm(`Retry deploying stack "${stack.name}"? This will re-deploy all services with the same configuration.`)) return;
    try {
      await createStack(
        stack.name,
        (stack.services ?? []).map((s) => ({
          name: s.name,
          repo: s.repo,
          branch: s.branch,
          subdirectory: s.subdirectory || "",
          framework: s.framework || "",
          container_port: s.container_port,
          expose: s.expose,
          env_vars: s.env_vars || {},
        })),
      );
      refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to retry stack");
    }
  }

  return (
    <div className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Boxes className="size-5" /> Multi-Service Stacks
          </h2>
          <p className="text-sm text-muted-foreground">
            Deploy several services together on a shared network — they reach each other by
            name (e.g. <code className="text-xs">http://fineract:8080</code>), not localhost.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingStack(null);
            setStackName("");
            setServices([emptyService()]);
            setShowModal(true);
          }}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
        >
          <Boxes className="size-4" /> New Stack
        </button>
      </div>

      {stacks.length === 0 ? (
        <SurfaceCard className="p-6 text-sm text-muted-foreground">
          No stacks yet. Use "New Stack" to deploy multiple services (e.g. backend + bridge +
          admin panel) that need to talk to each other.
        </SurfaceCard>
      ) : (
        <div className="space-y-3">
          {stacks.map((stack) => (
            <SurfaceCard key={stack.id} className="p-0 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4">
                <button
                  className="flex items-center gap-3 text-left"
                  onClick={() => setExpandedStack(expandedStack === stack.id ? null : stack.id)}
                >
                  {expandedStack === stack.id ? (
                    <ChevronUp className="size-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="size-4 text-muted-foreground" />
                  )}
                  <div>
                    <div className="text-sm font-medium text-foreground">{stack.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {(stack.services ?? []).length} service{(stack.services ?? []).length !== 1 ? "s" : ""} ·
                      network <code>{stack.network_name || "pending"}</code>
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-3">
                  <StatusPill status={stack.status} tone={toneFor(stack.status)} />
                  <TimeAgo iso={stack.created_at} className="text-xs text-muted-foreground" />
                  {stack.status === "failed" && (
                    <button
                      onClick={() => handleRetry(stack)}
                      className="neu-soft neu-pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-foreground hover:brightness-110"
                      title="Retry deployment"
                    >
                      <RefreshCw className="size-3.5" /> Retry
                    </button>
                  )}
                  <button
                    onClick={() => handleEdit(stack)}
                    className="neu-soft neu-pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-foreground hover:brightness-110"
                    title="Edit stack"
                  >
                    <Pencil className="size-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(stack.id)}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger"
                    title="Delete stack"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>

              {expandedStack === stack.id && (
                <div className="border-t border-border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                        <th className="px-5 py-2 font-medium">Service</th>
                        <th className="px-5 py-2 font-medium">Repo</th>
                        <th className="px-5 py-2 font-medium">Visibility</th>
                        <th className="px-5 py-2 font-medium">Status</th>
                        <th className="px-5 py-2 font-medium">URL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(stack.services ?? []).map((svc) => (
                        <tr key={svc.id} className="border-t border-border/60">
                          <td className="px-5 py-2.5 font-medium text-foreground">{svc.name}</td>
                          <td className="px-5 py-2.5 text-muted-foreground">{svc.repo}</td>
                          <td className="px-5 py-2.5 text-muted-foreground">
                            {svc.expose ? `Public :${svc.container_port}` : "Internal only"}
                          </td>
                          <td className="px-5 py-2.5">
                            <StatusPill status={svc.status} tone={toneFor(svc.status)} />
                          </td>
                          <td className="px-5 py-2.5">
                            {svc.url ? (
                              <a href={svc.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                                {svc.url}
                              </a>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SurfaceCard>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
          <div className="neu-raised w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">{editingStack ? "Edit Stack" : "New Stack"}</h2>
              <button onClick={() => { setShowModal(false); setEditingStack(null); }} className="text-muted-foreground hover:text-foreground">
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-sm text-muted-foreground">Stack Name</label>
                <input
                  type="text"
                  value={stackName}
                  onChange={(e) => setStackName(e.target.value)}
                  placeholder="kindred-core"
                  className="neu-inset h-12 w-full px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
              </div>

              <div className="space-y-4">
                {services.map((svc, idx) => (
                  <div key={svc._key} className="rounded-xl border border-border p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <div className="text-sm font-medium text-foreground">Service {idx + 1}</div>
                      {services.length > 1 && (
                        <button
                          onClick={() => setServices((prev) => prev.filter((s) => s._key !== svc._key))}
                          className="text-muted-foreground hover:text-danger"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs text-muted-foreground">Name (used as hostname)</label>
                        <input
                          type="text"
                          value={svc.name}
                          onChange={(e) => updateService(svc._key, { name: e.target.value })}
                          placeholder="fineract"
                          className="neu-inset h-10 w-full px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-muted-foreground">GitHub Repository</label>
                        <input
                          type="text"
                          value={svc.repo}
                          onChange={(e) => updateService(svc._key, { repo: e.target.value })}
                          placeholder="owner/fineract-service"
                          className="neu-inset h-10 w-full px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-muted-foreground">Branch</label>
                        <input
                          type="text"
                          value={svc.branch}
                          onChange={(e) => updateService(svc._key, { branch: e.target.value })}
                          placeholder="main"
                          className="neu-inset h-10 w-full px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-muted-foreground">Subdirectory (for monorepos)</label>
                        <input
                          type="text"
                          value={svc.subdirectory || ""}
                          onChange={(e) => updateService(svc._key, { subdirectory: e.target.value })}
                          placeholder="mpesa-bridge"
                          className="neu-inset h-10 w-full px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-muted-foreground">Container Port</label>
                        <input
                          type="number"
                          value={svc.container_port}
                          onChange={(e) => updateService(svc._key, { container_port: Number(e.target.value) })}
                          className="neu-inset h-10 w-full px-3 text-sm text-foreground focus:outline-none"
                        />
                      </div>
                    </div>

                    <label className="mt-3 flex items-center gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={svc.expose}
                        onChange={(e) => updateService(svc._key, { expose: e.target.checked })}
                      />
                      Expose publicly (gets a savannahcloud.com URL). Leave unchecked for internal-only services.
                    </label>

                    <div className="mt-3">
                      <label className="mb-1 block text-xs text-muted-foreground">
                        Environment Variables (reference other services by name, e.g. http://fineract:8080)
                      </label>
                      <div className="space-y-2">
                        {Object.entries(svc.env_vars ?? {}).map(([envId, env]) => (
                          <div key={envId} className="flex gap-2">
                            <input
                              type="text"
                              value={env.key}
                              onChange={(e) => updateServiceEnvVar(svc._key, envId, "key", e.target.value)}
                              placeholder="KEY"
                              className="neu-inset h-9 w-1/3 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                            />
                            <input
                              type="text"
                              value={env.value}
                              onChange={(e) => updateServiceEnvVar(svc._key, envId, "value", e.target.value)}
                              placeholder="value"
                              className="neu-inset h-9 flex-1 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                            />
                            <button
                              onClick={() => removeServiceEnvVar(svc._key, envId)}
                              className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted"
                            >
                              <X className="size-4" />
                            </button>
                          </div>
                        ))}
                        <button
                          onClick={() => addServiceEnvVar(svc._key)}
                          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                        >
                          <Plus className="size-3.5" /> Add variable
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                <button
                  onClick={() => setServices((prev) => [...prev, emptyService()])}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border py-3 text-sm text-muted-foreground hover:bg-muted"
                >
                  <Plus className="size-4" /> Add another service
                </button>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => { setShowModal(false); setEditingStack(null); }}
                  disabled={busy}
                  className="flex-1 rounded-full border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={busy || !stackName.trim() || services.some((s) => !s.repo.trim())}
                  className="flex-1 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="inline size-4 animate-spin" /> : editingStack ? "Update Stack" : "Deploy Stack"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
