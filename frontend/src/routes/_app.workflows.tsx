import { createFileRoute } from "@tanstack/react-router";
import { Workflow as WorkflowIcon, Plus, MoreHorizontal, Zap } from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { EmptyState } from "@/components/EmptyState";
import { workflows as mockWorkflows } from "@/lib/api";
import { listWorkflows } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { Num } from "@/lib/format";
import { TimeAgo } from "@/components/TimeAgo";

export const Route = createFileRoute("/_app/workflows")({
  component: WorkflowsPage,
});

function WorkflowsPage() {
  const { data: workflows } = useApiData(listWorkflows, mockWorkflows, []);
  return (
    <div>
      <PageHeader
        title="Workflows"
        description="Automate deploys, alerts, and scheduled jobs across your projects."
        searchPlaceholder="Search workflows…"
        actions={
          <button className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110">
            <Plus className="size-4" /> Create Workflow
          </button>
        }
      />

      {workflows.length === 0 ? (
        <SurfaceCard>
          <EmptyState
            icon={WorkflowIcon}
            title="No workflows yet"
            description="Set up automation — deploy on push, alert on failure, run tests."
            action={
              <button className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110">
                <Plus className="size-4" /> Create Workflow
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
                  <th className="px-6 py-3 font-medium">Workflow</th>
                  <th className="px-6 py-3 font-medium">Trigger</th>
                  <th className="px-6 py-3 font-medium">Target</th>
                  <th className="px-6 py-3 text-right font-medium">Runs / week</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Last run</th>
                  <th className="px-6 py-3 text-right font-medium" />
                </tr>
              </thead>
              <tbody>
                {workflows.map((w) => (
                  <tr key={w.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
                          <Zap className="size-4" />
                        </div>
                        <div className="font-medium text-foreground">{w.name}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                        {w.trigger}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-muted-foreground">{w.target}</td>
                    <td className="num px-6 py-4 text-right text-muted-foreground">{Num(w.runsThisWeek)}</td>
                    <td className="px-6 py-4">
                      <StatusPill
                        status={w.status}
                        tone={w.status === "Active" ? "success" : w.status === "Failing" ? "danger" : "warning"}
                      />
                    </td>
                    <td className="px-6 py-4 text-xs text-muted-foreground"><TimeAgo iso={w.lastRunAt} /></td>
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
