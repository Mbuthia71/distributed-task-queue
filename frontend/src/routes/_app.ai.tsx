import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/ai")({ component: AiOverview });

import { Hexagon, Bot, Network, Database } from "lucide-react";
function AiOverview() {
  const [aiData, setAiData] = useState<{ models: number; agents: number; requests: number } | null>(null);
  const [models, setModels] = useState<Array<{ id: string; name: string; provider: string; status: string; created_at: string }>>([]);
  const [gateway, setGateway] = useState<{ total_requests: number; provider_mix: Array<{ provider: string; percentage: number }> } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAI() {
      try {
        const [overviewData, modelsData, gatewayData] = await Promise.all([
          savannah.ai.overview(),
          savannah.ai.models(),
          savannah.ai.gateway(),
        ]);
        setAiData(overviewData);
        setModels(modelsData);
        setGateway(gatewayData);
      } catch (error) {
        console.error("Failed to load AI data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadAI();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const stats: StatItem[] = [
    { label: "Models Deployed", value: Num(aiData?.models || 0), icon: Hexagon, hint: "LLM · vision · audio" },
    { label: "Gateway Requests · 24h", value: Num(aiData?.requests || 0), icon: Network },
    { label: "Agents Running", value: Num(aiData?.agents || 0), icon: Bot },
    { label: "Vector Stores", value: Num(0), icon: Database, hint: "RAG-ready" },
  ];
  return (
    <div>
      <HeroBanner eyebrow="AI Platform" title="Ship AI like you ship code." description="Host, route and monitor your AI workloads — models, gateways, agents and vector stores, all on the same edge that runs your apps." metric={`${(gateway?.total_requests || 0) / 1000000}M`} metricLabel="tokens · 24h" />
      <StatStrip stats={stats} />
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard className="p-0 overflow-hidden"><div className="px-6 py-5"><SectionLabel>Top models by traffic</SectionLabel></div><table className="w-full text-sm"><thead><tr className="bg-foreground text-[11px] uppercase tracking-wider text-background"><th className="px-6 py-3 text-left font-medium">Model</th><th className="px-6 py-3 text-left font-medium">Provider</th><th className="px-6 py-3 text-right font-medium">Status</th></tr></thead><tbody>{models.slice(0,6).map(m => (<tr key={m.id} className="border-b border-border last:border-0"><td className="px-6 py-3 text-foreground">{m.name}</td><td className="px-6 py-3 text-xs text-muted-foreground">{m.provider}</td><td className="px-6 py-3 text-right"><StatusPill status={m.status} tone={m.status === 'active' ? 'success' : 'info'}/></td></tr>))}</tbody></table></SurfaceCard>
        <SurfaceCard><SectionLabel>AI Gateway · provider mix</SectionLabel><div className="mt-4 space-y-4">{gateway?.provider_mix.map((g, i) => (<div key={i}><div className="flex justify-between text-sm"><span className="font-medium text-foreground">{g.provider}</span><span className="num text-muted-foreground">{Num(g.percentage)}%</span></div><div className="mt-1.5 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${g.percentage}%` }}/></div></div>))}</div></SurfaceCard>
      </div>
    </div>
  );
}
