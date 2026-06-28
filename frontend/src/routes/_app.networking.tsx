import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/networking")({ component: NetworkingOverview });

import { Globe, Server, GitBranch, Shield, Activity } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

const regions = [
  ["Frankfurt","fra1","Healthy"],
  ["Ashburn","iad1","Healthy"],
  ["Singapore","sin1","Healthy"],
  ["São Paulo","gru1","Healthy"],
  ["Cape Town","cpt1","Healthy"],
  ["Sydney","syd1","Degraded"]
] as const;

function NetworkingOverview() {
  const [netData, setNetData] = useState<{ api_gateways: number; load_balancers: number; domains: number } | null>(null);
  const [loadBalancers, setLoadBalancers] = useState<Array<{ id: string; name: string; type: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadNetworking() {
      try {
        const [overviewData, lbData] = await Promise.all([
          savannah.networking.overview(),
          savannah.networking.loadBalancers(),
        ]);
        setNetData(overviewData);
        setLoadBalancers(lbData);
      } catch (error) {
        console.error("Failed to load networking data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadNetworking();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const stats: StatItem[] = [
    { label: "Domains", value: Num(netData?.domains || 0), icon: Globe },
    { label: "DNS Records", value: Num(0), icon: Server },
    { label: "Load Balancers", value: Num(netData?.load_balancers || 0), icon: GitBranch },
    { label: "Traffic", value: `0 Gbps`, icon: Activity, hint: `0 req/s` },
  ];
  return (
    <div>
      <HeroBanner eyebrow="Networking" title="Move the internet, faster." description="Domains, DNS, load balancing, API gateways and Zero-Trust tunnels — anycast across 38 PoPs." metric={`0 Gbps`} metricLabel="global throughput" />
      <StatStrip stats={stats} />
      <SurfaceCard className="mb-5">
        <SectionLabel>Edge traffic · 24h</SectionLabel>
        <div className="h-64">
          <ResponsiveContainer><AreaChart data={[]}><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="oklch(0.265 0.045 162)" stopOpacity={0.45}/><stop offset="95%" stopColor="oklch(0.265 0.045 162)" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="2 4" stroke="oklch(0 0 0 / 0.06)" vertical={false}/><XAxis dataKey="t" tick={{ fontSize: 11 }} axisLine={false} tickLine={false}/><YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={40}/><Tooltip contentStyle={{ borderRadius: 12, fontSize: 12, border: '1px solid oklch(0 0 0 / 0.06)' }}/><Area type="monotone" dataKey="req" stroke="oklch(0.265 0.045 162)" fill="url(#g1)" strokeWidth={2}/></AreaChart></ResponsiveContainer>
        </div>
      </SurfaceCard>
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard><SectionLabel>Anycast network</SectionLabel><div className="grid grid-cols-2 gap-3 mt-4">{regions.map(([city,id,s]) => (<div key={id as string} className="rounded-xl border border-border p-3"><div className="text-xs font-medium text-foreground">{city}</div><div className="num text-[10px] uppercase tracking-widest text-muted-foreground">{id}</div><div className="mt-2"><StatusPill status={s as string} /></div></div>))}</div></SurfaceCard>
        <SurfaceCard><SectionLabel>Active load balancers</SectionLabel><div className="mt-4 space-y-3">{loadBalancers.slice(0,4).map(lb => (<div key={lb.id} className="flex items-center justify-between border-b border-border last:border-0 pb-3 last:pb-0"><div><div className="text-sm font-medium text-foreground">{lb.name}</div><div className="text-xs text-muted-foreground">{lb.type}</div></div><div className="text-right"><div className="num text-sm font-medium">{lb.status}</div></div></div>))}</div></SurfaceCard>
      </div>
    </div>
  );
}
