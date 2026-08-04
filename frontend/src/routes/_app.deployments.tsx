import { createFileRoute } from "@tanstack/react-router";
import { Rocket, Filter, MoreHorizontal, GitBranch } from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { deployments as mockDeployments } from "@/lib/api";
import { listDeployments } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { duration } from "@/lib/format";
import { TimeAgo } from "@/components/TimeAgo";

export const Route = createFileRoute("/_app/deployments")({
  component: DeploymentsPage,
});

const frameworkBadge: Record<string, string> = {
  "Next.js": "bg-foreground/5 text-foreground",
  "Vite / React": "bg-accent text-accent-foreground",
  "Node API": "bg-success-soft text-success",
  "Python": "bg-warning-soft text-warning",
  "Rust": "bg-danger-soft text-danger",
  "Go": "bg-accent text-accent-foreground",
  "SvelteKit": "bg-warning-soft text-warning",
};

function DeploymentsPage() {
  const { data: deployments } = useApiData(listDeployments, mockDeployments, []);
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
            <button className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110">
              <Rocket className="size-4" /> New deployment
            </button>
          </>
        }
      />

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
              {deployments.map((d) => (
                <tr key={d.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Rocket className="size-4" />
                      </div>
                      <div>
                        <div className="font-medium text-foreground">{d.name}</div>
                        <div className="text-xs text-muted-foreground">{d.author}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${frameworkBadge[d.framework] ?? "bg-muted text-muted-foreground"}`}>
                      {d.framework}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <GitBranch className="size-3" /> {d.branch}
                    </div>
                    <div className="num mt-0.5 text-xs text-muted-foreground/70">{d.commit}</div>
                  </td>
                  <td className="px-6 py-4">
                    <StatusPill
                      status={d.status}
                      tone={
                        d.status === "Live"
                          ? "success"
                          : d.status === "Failed"
                          ? "danger"
                          : d.status === "Deploying"
                          ? "info"
                          : "warning"
                      }
                    />
                  </td>
                  <td className="px-6 py-4 text-xs uppercase tracking-wider text-muted-foreground">{d.region}</td>
                  <td className="num px-6 py-4 text-xs text-muted-foreground">{duration(d.buildSeconds)}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground"><TimeAgo iso={d.deployedAt} /></td>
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
    </div>
  );
}
