import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/observability/metrics")({ component: Metrics });

function Metrics() {
  const [metrics, setMetrics] = useState<Array<{ id: string; name: string; value: number; unit: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMetrics() {
      try {
        const data = await savannah.observability.metrics();
        setMetrics(data);
      } catch (error) {
        console.error("Failed to load metrics:", error);
      } finally {
        setLoading(false);
      }
    }
    loadMetrics();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Metrics"} description={"Numeric time series across the platform."} />
      <ResourceTable rows={metrics} columns={[
    { header: "Name", cell: (r: any) => (<span className='num text-foreground'>{r.name}</span>) },
    { header: "Value", align: "right", cell: (r: any) => (<span className='num text-muted-foreground'>{Num(r.value)} {r.unit}</span>) }
  ]}/>
    </div>
  );
}
