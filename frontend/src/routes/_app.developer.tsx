import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/developer")({ component: DevOverview });

import { Code2, Terminal, Plug, BookOpen, Webhook } from "lucide-react";
function DevOverview() {
  const [devData, setDevData] = useState<{ pipelines: number; workflows: number; webhooks: number } | null>(null);
  const [sdks, setSdks] = useState<Array<{ id: string; name: string; version: string; downloads: number; created_at: string }>>([]);
  const [webhooks, setWebhooks] = useState<Array<{ id: string; name: string; url: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDev() {
      try {
        const [overviewData, sdksData, webhooksData] = await Promise.all([
          savannah.developer.overview(),
          savannah.developer.sdks(),
          savannah.developer.webhooks(),
        ]);
        setDevData(overviewData);
        setSdks(sdksData);
        setWebhooks(webhooksData);
      } catch (error) {
        console.error("Failed to load developer data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadDev();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const stats: StatItem[] = [
    { label: "CLI installs", value: Num(0), icon: Terminal },
    { label: "Active webhooks", value: Num(devData?.webhooks || 0), icon: Webhook },
    { label: "MCP servers", value: Num(0), icon: Plug, hint: "for AI agents" },
    { label: "Docs pages", value: Num(0), icon: BookOpen },
  ];
  return (
    <div>
      <HeroBanner eyebrow="Developer Platform" title="Built for the way you build." description="Pipelines, workflows, API keys, CLI, SDKs, webhooks and MCP servers — every primitive a developer needs, shipped first-class." metric={`${Num(0)}`} metricLabel="CLI installations" />
      <StatStrip stats={stats} />
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard><SectionLabel>Official SDKs</SectionLabel><div className="mt-4 space-y-3">{sdks.map(s => (<div key={s.id} className="flex items-center justify-between border-b border-border last:border-0 pb-3 last:pb-0"><div><div className="text-sm font-medium text-foreground">{s.name}</div><div className="text-xs text-muted-foreground">v{s.version}</div></div><div className="text-right"><div className="num text-sm">{Num(s.downloads)}</div><div className="text-xs text-muted-foreground">downloads</div></div></div>))}</div></SurfaceCard>
        <SurfaceCard className="p-0 overflow-hidden"><div className="px-6 py-5"><SectionLabel>Active webhooks</SectionLabel></div><table className="w-full text-sm"><tbody>{webhooks.map(w => (<tr key={w.id} className="border-b border-border last:border-0"><td className="px-6 py-3"><div className="text-sm font-medium text-foreground">{w.name}</div><div className="num text-xs text-muted-foreground">{w.url}</div></td><td className="px-6 py-3 text-right"><StatusPill status={w.status} tone={w.status==='active'?'success':'danger'}/></td></tr>))}</tbody></table></SurfaceCard>
      </div>
    </div>
  );
}
