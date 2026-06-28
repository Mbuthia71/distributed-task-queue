import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/observability/traces")({ component: Traces });

function Traces() {
  const [traces, setTraces] = useState<Array<{ id: string; trace_id: string; duration_ms: number; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadTraces() {
      try {
        const data = await savannah.observability.traces();
        setTraces(data);
      } catch (error) {
        console.error("Failed to load traces:", error);
      } finally {
        setLoading(false);
      }
    }
    loadTraces();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Distributed traces"} description={"End-to-end request traces across services."} />
      <ResourceTable rows={traces} columns={[
    { header: "Trace ID", cell: (r: any) => (<span className='num font-medium text-foreground'>{r.trace_id}</span>) },
    { header: "Duration", align: "right", cell: (r: any) => (<span className='num font-medium'>{r.duration_ms}ms</span>) },
    { header: "When", cell: (r: any) => (<span className='text-xs text-muted-foreground'>{timeAgo(r.created_at)}</span>) }
  ]}/>
    </div>
  );
}
