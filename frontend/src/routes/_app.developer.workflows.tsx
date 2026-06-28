import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/developer/workflows")({ component: Wkf });

function Wkf() {
  const [workflows, setWorkflows] = useState<Array<{ id: string; name: string; trigger: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadWorkflows() {
      try {
        const data = await savannah.developer.workflows();
        setWorkflows(data);
      } catch (error) {
        console.error("Failed to load workflows:", error);
      } finally {
        setLoading(false);
      }
    }
    loadWorkflows();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Workflows"} description={"Automated workflows that respond to platform events."} />
      <ResourceTable rows={workflows} columns={[
    { header: "Workflow", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Trigger", cell: (r: any) => (<StatusPill status={r.trigger} tone='info'/>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':r.status==='paused'?'warning':'danger'}/>) }
  ]}/>
    </div>
  );
}
