import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/developer/pipelines")({ component: Pipes });

function Pipes() {
  const [pipelines, setPipelines] = useState<Array<{ id: string; name: string; status: string; last_run: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadPipelines() {
      try {
        const data = await savannah.developer.pipelines();
        setPipelines(data);
      } catch (error) {
        console.error("Failed to load pipelines:", error);
      } finally {
        setLoading(false);
      }
    }
    loadPipelines();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Pipelines"} description={"CI / CD pipelines across your repositories."} />
      <ResourceTable rows={pipelines} columns={[
    { header: "Pipeline", cell: (r: any) => (<><div className='font-medium text-foreground'>{r.name}</div></>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='passing'?'success':r.status==='failing'?'danger':'info'}/>) },
    { header: "Last run", cell: (r: any) => (<span className='text-xs text-muted-foreground'>{timeAgo(r.last_run)}</span>) }
  ]}/>
    </div>
  );
}
