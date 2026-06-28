import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/ai/gateway")({ component: Gateway });

function Gateway() {
  const [gateway, setGateway] = useState<{ total_requests: number; provider_mix: Array<{ provider: string; percentage: number }> } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadGateway() {
      try {
        const data = await savannah.ai.gateway();
        setGateway(data);
      } catch (error) {
        console.error("Failed to load gateway:", error);
      } finally {
        setLoading(false);
      }
    }
    loadGateway();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const rows = gateway?.provider_mix || [];
  return (
    <div>
      <PageHeader title={"AI Gateway"} description={"Unified routing layer for every LLM provider you use."} />
      <ResourceTable rows={rows} columns={[
    { header: "Provider", cell: (r: any) => (<span className='font-medium text-foreground'>{r.provider}</span>) },
    { header: "Percentage", align: "right", cell: (r: any) => (<span className='num'>{Num(r.percentage)}%</span>) }
  ]}/>
    </div>
  );
}
