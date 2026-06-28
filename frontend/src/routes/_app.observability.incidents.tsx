import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/observability/incidents")({ component: Incidents });

function Incidents() {
  const [incidents, setIncidents] = useState<Array<{ id: string; title: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadIncidents() {
      try {
        const data = await savannah.observability.incidents();
        setIncidents(data);
      } catch (error) {
        console.error("Failed to load incidents:", error);
      } finally {
        setLoading(false);
      }
    }
    loadIncidents();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Incidents"} description={"Open and recently-closed incident response timelines."} />
      <ResourceTable rows={incidents} columns={[
    { header: "Title", cell: (r: any) => (<span className='font-medium text-foreground'>{r.title}</span>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='resolved'?'success':'info'}/>) },
    { header: "Opened", cell: (r: any) => (<span className='text-xs text-muted-foreground'>{timeAgo(r.created_at)}</span>) }
  ]}/>
    </div>
  );
}
