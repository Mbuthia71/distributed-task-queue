import { createFileRoute } from "@tanstack/react-router";
import { Server, Cpu, MemoryStick, Network, MoreHorizontal } from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { infrastructure as mockInfrastructure } from "@/lib/api";
import { getInfrastructure } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { Num, Pct } from "@/lib/format";

export const Route = createFileRoute("/_app/infrastructure")({
  component: InfraPage,
});

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Server }) {
  return (
    <SurfaceCard className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="label-eyebrow">{label}</div>
        <div className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="size-4" />
        </div>
      </div>
      <div className="num display text-4xl font-bold tracking-tight text-foreground">{value}</div>
    </SurfaceCard>
  );
}

function Meter({ value, tone = "primary" }: { value: number; tone?: "primary" | "warning" | "danger" }) {
  const color = tone === "danger" ? "bg-danger" : tone === "warning" ? "bg-warning" : "bg-primary";
  return (
    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
      <div className={`h-full ${color}`} style={{ width: `${value}%` }} />
    </div>
  );
}

function InfraPage() {
  const { data: infrastructure } = useApiData(getInfrastructure, mockInfrastructure, []);
  return (
    <div>
      <PageHeader title="Infrastructure" description="Compute, memory, and network across all regions." />

      <div className="mb-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Stat label="Active Instances" value={Num(infrastructure.activeInstances)} icon={Server} />
        <Stat label="Avg CPU" value={Pct(infrastructure.avgCpu, 0)} icon={Cpu} />
        <Stat label="Avg Memory" value={Pct(infrastructure.avgMemory, 0)} icon={MemoryStick} />
        <Stat label="Network I/O" value={`${infrastructure.networkIoMbps} Mbps`} icon={Network} />
      </div>

      <SurfaceCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-medium">Instance</th>
                <th className="px-6 py-3 font-medium">Region</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">CPU</th>
                <th className="px-6 py-3 font-medium">Memory</th>
                <th className="px-6 py-3 font-medium">Allocation</th>
                <th className="px-6 py-3 text-right font-medium">Uptime</th>
                <th className="px-6 py-3 text-right font-medium" />
              </tr>
            </thead>
            <tbody>
              {infrastructure.instances.map((i) => (
                <tr key={i.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-6 py-4 font-medium text-foreground">{i.name}</td>
                  <td className="px-6 py-4 text-xs uppercase tracking-wider text-muted-foreground">{i.region}</td>
                  <td className="px-6 py-4">
                    <StatusPill
                      status={i.status}
                      tone={i.status === "Healthy" ? "success" : i.status === "Degraded" ? "warning" : "danger"}
                    />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Meter value={i.cpu} tone={i.cpu > 75 ? "danger" : i.cpu > 60 ? "warning" : "primary"} />
                      <span className="num text-xs text-muted-foreground">{i.cpu}%</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Meter value={i.memory} tone={i.memory > 75 ? "danger" : i.memory > 60 ? "warning" : "primary"} />
                      <span className="num text-xs text-muted-foreground">{i.memory}%</span>
                    </div>
                  </td>
                  <td className="num px-6 py-4 text-xs text-muted-foreground">
                    {i.vcpu} vCPU · {i.ramGb} GB RAM
                  </td>
                  <td className="num px-6 py-4 text-right text-xs text-muted-foreground">{i.uptimeDays}d</td>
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
