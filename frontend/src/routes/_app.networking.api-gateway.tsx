import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/networking/api-gateway")({ component: AG });

function AG() {
  const [apiGateways, setApiGateways] = useState<Array<{ id: string; name: string; endpoint: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadApiGateways() {
      try {
        const data = await savannah.networking.apiGateway();
        setApiGateways(data);
      } catch (error) {
        console.error("Failed to load API gateways:", error);
      } finally {
        setLoading(false);
      }
    }
    loadApiGateways();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"API Gateways"} description={"Public, internal and partner API surfaces."} />
      <ResourceTable rows={apiGateways} columns={[
    { header: "Gateway", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Endpoint", cell: (r: any) => (<span className='text-xs text-muted-foreground'>{r.endpoint}</span>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
