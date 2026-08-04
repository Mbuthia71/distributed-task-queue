import { createFileRoute } from "@tanstack/react-router";
import { Activity, AlertTriangle, Clock, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { monitoring as mockMonitoring } from "@/lib/api";
import { getMonitoring } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { Num, Pct } from "@/lib/format";
import { TimeAgo } from "@/components/TimeAgo";

export const Route = createFileRoute("/_app/monitoring")({
  component: MonitoringPage,
});

function Stat({ label, value, icon: Icon, hint }: { label: string; value: string; icon: typeof Activity; hint?: string }) {
  return (
    <SurfaceCard className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="label-eyebrow">{label}</div>
        <div className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="size-4" />
        </div>
      </div>
      <div>
        <div className="num display text-4xl font-bold tracking-tight text-foreground">{value}</div>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </div>
    </SurfaceCard>
  );
}

function MonitoringPage() {
  const { data: monitoring } = useApiData(getMonitoring, mockMonitoring, []);
  return (
    <div>
      <PageHeader title="Monitoring" description="Real-time metrics, errors, and slow requests." />

      <div className="mb-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Stat label="Request Rate" value={`${Num(monitoring.requestRate)}/min`} icon={Activity} />
        <Stat label="Error Rate" value={Pct(monitoring.errorRate, 2)} icon={AlertTriangle} hint="last 5 min" />
        <Stat label="P95 Latency" value={`${monitoring.p95LatencyMs}ms`} icon={Clock} />
        <Stat label="Uptime" value={Pct(monitoring.uptimePercent, 3)} icon={TrendingUp} hint="30-day avg" />
      </div>

      <SurfaceCard className="mb-6">
        <SectionLabel>Request latency · last 24 hours</SectionLabel>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monitoring.latencySeries}>
              <CartesianGrid strokeDasharray="2 4" stroke="oklch(0 0 0 / 0.06)" vertical={false} />
              <XAxis dataKey="t" tick={{ fontSize: 11, fill: "oklch(0.48 0.012 150)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "oklch(0.48 0.012 150)" }} axisLine={false} tickLine={false} width={36} tickFormatter={(v) => `${v}ms`} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid oklch(0 0 0 / 0.06)", fontSize: 12 }} />
              <Line type="monotone" dataKey="p50" stroke="oklch(0.55 0.07 160)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="p95" stroke="oklch(0.265 0.045 162)" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </SurfaceCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SurfaceCard className="p-0 overflow-hidden">
          <div className="px-6 py-5">
            <SectionLabel>Recent errors</SectionLabel>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-medium">Endpoint</th>
                <th className="px-6 py-3 font-medium">Message</th>
                <th className="px-6 py-3 text-right font-medium">Code</th>
                <th className="px-6 py-3 text-right font-medium">×</th>
                <th className="px-6 py-3 font-medium">When</th>
              </tr>
            </thead>
            <tbody>
              {monitoring.errors.map((e) => (
                <tr key={e.id} className="border-b border-border last:border-0">
                  <td className="num px-6 py-4 text-xs text-foreground">{e.endpoint}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{e.message}</td>
                  <td className="px-6 py-4 text-right">
                    <span className="inline-flex rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">{e.statusCode}</span>
                  </td>
                  <td className="num px-6 py-4 text-right text-xs text-muted-foreground">{e.count}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground"><TimeAgo iso={e.at} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </SurfaceCard>

        <SurfaceCard className="p-0 overflow-hidden">
          <div className="px-6 py-5">
            <SectionLabel>Slow requests</SectionLabel>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-medium">Endpoint</th>
                <th className="px-6 py-3 text-right font-medium">Duration</th>
                <th className="px-6 py-3 font-medium">Region</th>
                <th className="px-6 py-3 font-medium">When</th>
              </tr>
            </thead>
            <tbody>
              {monitoring.slowRequests.map((s) => (
                <tr key={s.id} className="border-b border-border last:border-0">
                  <td className="num px-6 py-4 text-xs text-foreground">{s.endpoint}</td>
                  <td className="num px-6 py-4 text-right text-xs font-medium text-warning">{s.durationMs}ms</td>
                  <td className="px-6 py-4 text-xs uppercase tracking-wider text-muted-foreground">{s.region}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground"><TimeAgo iso={s.at} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </SurfaceCard>
      </div>
    </div>
  );
}
