import { createFileRoute } from "@tanstack/react-router";
import { KeyRound, Plus, MoreHorizontal } from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { apiKeys } from "@/lib/api";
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

function ApiKeysPage() {
  return (
    <div>
      <PageHeader
        title="API Keys"
        description="Programmatic access tokens for the Savannah Cloud API and CLI."
        actions={
          <button className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110">
            <Plus className="size-4" /> Create key
          </button>
        }
      />

      {apiKeys.length === 0 ? (
        <SurfaceCard>
          <EmptyState
            icon={KeyRound}
            title="No keys yet"
            description="Create API keys for programmatic access to the Savannah Cloud API."
            action={
              <button className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110">
                <Plus className="size-4" /> Create key
              </button>
            }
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
                      <button className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted">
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
