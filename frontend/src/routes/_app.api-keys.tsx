import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { KeyRound, Plus, MoreHorizontal, X } from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { apiKeys as mockApiKeys, type ApiKey } from "@/lib/api";
import { listApiKeys, createApiKey, deleteApiKey } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { formatDate } from "@/lib/format";
import { TimeAgo } from "@/components/TimeAgo";

export const Route = createFileRoute("/_app/api-keys")({
  component: ApiKeysPage,
});

const scopeBadge: Record<string, string> = {
  Read: "bg-accent text-accent-foreground",
  Write: "bg-warning-soft text-warning",
  Admin: "bg-danger-soft text-danger",
};

const keyScopes = [
  { value: "*", label: "Full Access (Admin)" },
  { value: "email", label: "Email Only" },
  { value: "sms", label: "SMS Only" },
  { value: "maps", label: "Maps Only" },
  { value: "deployments", label: "Deployments Only" },
];

function ApiKeysPage() {
  const { data: fetchedKeys, refetch } = useApiData(listApiKeys, mockApiKeys, []);
  const [apiKeys, setApiKeys] = useState(fetchedKeys);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newScope, setNewScope] = useState("*");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setApiKeys(fetchedKeys);
  }, [fetchedKeys]);

  async function handleCreate() {
    if (!newName.trim()) return;
    setBusy(true);
    try {
      const res = await createApiKey(newName.trim(), newScope);
      setRevealedKey(res.raw_key);
      setApiKeys((prev) => [
        {
          id: res.key.id,
          name: res.key.name,
          scope: newScope === "*" ? "Admin" : newScope,
          prefix: res.key.prefix,
          createdAt: new Date().toISOString().slice(0, 10),
          lastUsedAt: "",
          createdBy: "you",
        } as ApiKey,
        ...prev,
      ]);
      setNewName("");
      setNewScope("*");
      setCreating(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setApiKeys((prev) => prev.filter((k) => k.id !== id));
    await deleteApiKey(id).catch(() => refetch());
  }

  const createButton = (
    <button
      onClick={() => setCreating(true)}
      className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
    >
      <Plus className="size-4" /> Create key
    </button>
  );

  return (
    <div>
      <PageHeader
        title="API Keys"
        description="Programmatic access tokens for the Savannah Cloud API and CLI."
        actions={createButton}
      />

      {creating && (
        <SurfaceCard className="mb-6 flex items-center gap-3">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            placeholder="Key name, e.g. Production deploy hook"
            className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <select
            value={newScope}
            onChange={(e) => setNewScope(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          >
            {keyScopes.map((scope) => (
              <option key={scope.value} value={scope.value}>
                {scope.label}
              </option>
            ))}
          </select>
          <button disabled={busy} onClick={handleCreate} className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
            {busy ? "Creating…" : "Create"}
          </button>
          <button onClick={() => setCreating(false)} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted">
            <X className="size-4" />
          </button>
        </SurfaceCard>
      )}

      {revealedKey && (
        <SurfaceCard className="mb-6 border border-warning/40">
          <div className="text-xs font-medium text-warning">Copy this key now — it will not be shown again.</div>
          <div className="num mt-2 break-all rounded-lg bg-muted px-3 py-2 text-sm">{revealedKey}</div>
          <button onClick={() => setRevealedKey(null)} className="mt-3 text-xs font-medium text-muted-foreground hover:text-foreground">Dismiss</button>
        </SurfaceCard>
      )}

      {apiKeys.length === 0 ? (
        <SurfaceCard>
          <EmptyState
            icon={KeyRound}
            title="No keys yet"
            description="Create API keys for programmatic access to the Savannah Cloud API."
            action={createButton}
          />
        </SurfaceCard>
      ) : (
        <SurfaceCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                  <th className="px-6 py-3 font-medium">Key name</th>
                  <th className="px-6 py-3 font-medium">Scope</th>
                  <th className="px-6 py-3 font-medium">Prefix</th>
                  <th className="px-6 py-3 font-medium">Created by</th>
                  <th className="px-6 py-3 font-medium">Created</th>
                  <th className="px-6 py-3 font-medium">Last used</th>
                  <th className="px-6 py-3 text-right font-medium" />
                </tr>
              </thead>
              <tbody>
                {apiKeys.map((k) => (
                  <tr key={k.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
                          <KeyRound className="size-4" />
                        </div>
                        <div className="font-medium text-foreground">{k.name}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${scopeBadge[k.scope]}`}>{k.scope}</span>
                    </td>
                    <td className="num px-6 py-4 text-xs text-muted-foreground">{k.prefix}</td>
                    <td className="px-6 py-4 text-xs text-muted-foreground">{k.createdBy}</td>
                    <td className="px-6 py-4 text-xs text-muted-foreground">{formatDate(k.createdAt)}</td>
                    <td className="px-6 py-4 text-xs text-muted-foreground"><TimeAgo iso={k.lastUsedAt} /></td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleDelete(k.id)}
                        title="Revoke key"
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-danger"
                      >
                        <MoreHorizontal className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}
