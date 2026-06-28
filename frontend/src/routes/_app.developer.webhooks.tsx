import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/developer/webhooks")({ component: Webhooks });

function Webhooks() {
  const [webhooks, setWebhooks] = useState<Array<{ id: string; name: string; url: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadWebhooks() {
      try {
        const data = await savannah.developer.webhooks();
        setWebhooks(data);
      } catch (error) {
        console.error("Failed to load webhooks:", error);
      } finally {
        setLoading(false);
      }
    }
    loadWebhooks();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Webhooks"} description={"Inbound webhooks routed into your services."} />
      <ResourceTable rows={webhooks} columns={[
    { header: "Name", cell: (r: any) => (<><div className='font-medium text-foreground'>{r.name}</div><div className='num text-xs text-muted-foreground'>{r.url}</div></>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'danger'}/>) }
  ]}/>
    </div>
  );
}
