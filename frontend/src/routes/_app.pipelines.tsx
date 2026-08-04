import { createFileRoute } from "@tanstack/react-router";
import { GitBranch, Activity, CheckCircle2, XCircle, MoreHorizontal } from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { pipelines as mockPipelines } from "@/lib/api";
import { listPipelines } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { Num, Pct, duration } from "@/lib/format";
import { TimeAgo } from "@/components/TimeAgo";

export const Route = createFileRoute("/_app/pipelines")({
  component: PipelinesPage,
});

function Stat({ label, value, icon: Icon, tone }: { label: string; value: string; icon: typeof Activity; tone: "primary" | "success" | "danger" }) {
  const styles = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success-soft text-success",
    danger: "bg-danger-soft text-danger",
  } as const;
  return (
    <SurfaceCard className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="label-eyebrow">{label}</div>
        <div className={`grid size-8 place-items-center rounded-lg ${styles[tone]}`}>
          <Icon className="size-4" />
        </div>
      </div>
      <div className="num display text-4xl font-bold tracking-tight text-foreground">{value}</div>
    </SurfaceCard>
  );
}

function PipelinesPage() {
  const { data: pipelines } = useApiData(listPipelines, mockPipelines, []);
  const passing = pipelines.filter((p) => p.status === "Passing").length;
  const failing = pipelines.filter((p) => p.status === "Failing").length;
  const totalRuns = pipelines.reduce((s, p) => s + p.runs, 0);

  return (
    <div>
      <PageHeader title="Pipelines" description="CI runs across every connected project." searchPlaceholder="Search pipelines…" />

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Stat label="Total Runs" value={Num(totalRuns)} icon={Activity} tone="primary" />
        <Stat label="Passing Pipelines" value={Num(passing)} icon={CheckCircle2} tone="success" />
        <Stat label="Failing Pipelines" value={Num(failing)} icon={XCircle} tone="danger" />
      </div>

      <SurfaceCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-medium">Pipeline</th>
                <th className="px-6 py-3 font-medium">Branch</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 text-right font-medium">Runs</th>
                <th className="px-6 py-3 text-right font-medium">Passing</th>
                <th className="px-6 py-3 font-medium">Duration</th>
                <th className="px-6 py-3 font-medium">Last run</th>
                <th className="px-6 py-3 text-right font-medium" />
              </tr>
            </thead>
            <tbody>
              {pipelines.map((p) => (
                <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-6 py-4 font-medium text-foreground">{p.name}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5"><GitBranch className="size-3" /> {p.branch}</span>
                  </td>
                  <td className="px-6 py-4">
                    <StatusPill
                      status={p.status}
                      tone={p.status === "Passing" ? "success" : p.status === "Failing" ? "danger" : "info"}
                    />
                  </td>
                  <td className="num px-6 py-4 text-right text-muted-foreground">{Num(p.runs)}</td>
                  <td className="num px-6 py-4 text-right font-medium">{Pct(p.passingRate)}</td>
                  <td className="num px-6 py-4 text-xs text-muted-foreground">{duration(p.durationSeconds)}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground"><TimeAgo iso={p.lastRunAt} /></td>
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
