import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/observability")({ component: ObsOverview });

import { Activity, AlertTriangle, FileText, Zap } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
function ObsOverview() {
  const [obsData, setObsData] = useState<{ metrics: number; logs: number; alerts: number } | null>(null);
  const [alerts, setAlerts] = useState<Array<{ id: string; name: string; status: string; created_at: string }>>([]);
  const [incidents, setIncidents] = useState<Array<{ id: string; title: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadObservability() {
      try {
        const [overviewData, alertsData, incidentsData] = await Promise.all([
          savannah.observability.overview(),
          savannah.observability.alerts(),
          savannah.observability.incidents(),
        ]);
        setObsData(overviewData);
        setAlerts(alertsData);
        setIncidents(incidentsData);
      } catch (error) {
        console.error("Failed to load observability data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadObservability();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const stats: StatItem[] = [
    { label: "Request Rate", value: `0/min`, icon: Activity },
    { label: "Error Rate", value: Pct(0, 2), icon: AlertTriangle, hint: "last 5 min" },
    { label: "P95 Latency", value: `0ms`, icon: Zap },
    { label: "Open Incidents", value: Num(incidents.filter(i => i.status !== 'resolved').length), icon: FileText, hint: `${alerts.length} alerts firing` },
  ];
  return (
    <div>
      <HeroBanner eyebrow="Observability" title="See every signal in real time." description="Metrics, structured logs, distributed traces, alerts, incidents and status pages — a single pane of glass across the stack." metric={Pct(99.9,3)} metricLabel="30-day uptime" />
      <StatStrip stats={stats} />
      <SurfaceCard className="mb-5"><SectionLabel>Request latency · last 24 hours</SectionLabel><div className="h-64"><ResponsiveContainer><LineChart data={[]}><CartesianGrid strokeDasharray="2 4" stroke="oklch(0 0 0 / 0.06)" vertical={false}/><XAxis dataKey="t" tick={{ fontSize: 11 }} axisLine={false} tickLine={false}/><YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={36} tickFormatter={(v)=>`${v}ms`}/><Tooltip contentStyle={{ borderRadius: 12, fontSize: 12, border: '1px solid oklch(0 0 0 / 0.06)' }}/><Line type="monotone" dataKey="p50" stroke="oklch(0.55 0.07 160)" strokeWidth={2} dot={false}/><Line type="monotone" dataKey="p95" stroke="oklch(0.265 0.045 162)" strokeWidth={2.5} dot={false}/></LineChart></ResponsiveContainer></div></SurfaceCard>
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard className="p-0 overflow-hidden"><div className="px-6 py-5"><SectionLabel>Active alerts</SectionLabel></div><table className="w-full text-sm"><tbody>{alerts.map(a => (<tr key={a.id} className="border-b border-border last:border-0"><td className="px-6 py-3"><div className="text-sm text-foreground">{a.name}</div><div className="text-xs text-muted-foreground">{timeAgo(a.created_at)}</div></td><td className="px-6 py-3 text-right"><StatusPill status={a.status} tone={a.status==='active'?'danger':'warning'}/></td></tr>))}</tbody></table></SurfaceCard>
        <SurfaceCard className="p-0 overflow-hidden"><div className="px-6 py-5"><SectionLabel>Open incidents</SectionLabel></div><table className="w-full text-sm"><tbody>{incidents.filter(i=>i.status!=='resolved').map(i => (<tr key={i.id} className="border-b border-border last:border-0"><td className="px-6 py-3"><div className="text-sm text-foreground">{i.title}</div><div className="text-xs text-muted-foreground">opened {timeAgo(i.created_at)}</div></td><td className="px-6 py-3 text-right"><StatusPill status={i.status} tone="info"/></td></tr>))}</tbody></table></SurfaceCard>
      </div>
    </div>
  );
}
