import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/compute/workers")({ component: Workers });

function Workers() {
  const [workers, setWorkers] = useState<Array<{ id: string; name: string; region: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadWorkers() {
      try {
        const data = await savannah.compute.workers();
        setWorkers(data);
      } catch (error) {
        console.error("Failed to load workers:", error);
      } finally {
        setLoading(false);
      }
    }
    loadWorkers();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Workers"} description={"Globally-distributed edge runtime workers."} />
      <ResourceTable rows={workers} columns={[
    { header: "Worker", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Region", cell: (r: any) => (<span className='text-xs uppercase tracking-wider text-muted-foreground'>{r.region}</span>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
