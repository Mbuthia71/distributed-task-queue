import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/compute")({ component: ComputeOverview });

import { Cpu, Zap, Box, Workflow, Clock, Rocket } from "lucide-react";
function ComputeOverview() {
  const [computeData, setComputeData] = useState<{ applications: number; containers: number; functions: number } | null>(null);
  const [applications, setApplications] = useState<Array<{ id: string; name: string; status: string; cpu: string; memory: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCompute() {
      try {
        const [overviewData, appsData] = await Promise.all([
          savannah.compute.overview(),
          savannah.compute.applications(),
        ]);
        setComputeData(overviewData);
        setApplications(appsData);
      } catch (error) {
        console.error("Failed to load compute data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadCompute();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const stats: StatItem[] = [
    { label: "Applications", value: Num(computeData?.applications || 0), icon: Cpu, hint: "across all regions" },
    { label: "Edge Functions", value: Num(computeData?.functions || 0), icon: Zap, hint: "globally replicated" },
    { label: "Containers", value: Num(computeData?.containers || 0), icon: Box, hint: "running pods" },
    { label: "Workers", value: Num(0), icon: Workflow, hint: "edge runtime" },
  ];
  return (
    <div>
      <HeroBanner eyebrow="Compute" title="Run code anywhere, instantly." description="Applications, functions, containers, workers and scheduled jobs — orchestrated across 38 regions." metric={Num(0, 0)} metricLabel="invocations · 24h" />
      <StatStrip stats={stats} />
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard className="p-0 overflow-hidden">
          <div className="px-6 py-5"><SectionLabel>Top applications by traffic</SectionLabel></div>
          <table className="w-full text-sm">
            <thead><tr className="bg-foreground text-[11px] uppercase tracking-wider text-background"><th className="px-6 py-3 text-left font-medium">App</th><th className="px-6 py-3 text-left font-medium">Status</th><th className="px-6 py-3 text-right font-medium">CPU</th></tr></thead>
            <tbody>{applications.slice(0,6).map(a => (
              <tr key={a.id} className="border-b border-border last:border-0"><td className="px-6 py-3 text-foreground">{a.name}</td><td className="px-6 py-3"><StatusPill status={a.status} tone={a.status==='running'?'success':'warning'}/></td><td className="num px-6 py-3 text-right">{a.cpu}</td></tr>))}</tbody>
          </table>
        </SurfaceCard>
        <SurfaceCard>
          <SectionLabel>Runtime mix</SectionLabel>
          <div className="space-y-3 mt-4">
            {[
              ["Node 20", 38],
              ["Bun 1.2", 18],
              ["Python 3.12", 14],
              ["Go 1.23", 12],
              ["Rust 1.80", 10],
              ["Deno", 8]
            ].map(([n, p]) => (
              <div key={n as string}>
                <div className="flex justify-between text-xs"><span className="text-foreground">{n}</span><span className="num text-muted-foreground">{p}%</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${p}%` }} /></div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
