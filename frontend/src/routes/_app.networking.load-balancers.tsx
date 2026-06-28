import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/networking/load-balancers")({ component: LBs });

function LBs() {
  const [loadBalancers, setLoadBalancers] = useState<Array<{ id: string; name: string; type: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLoadBalancers() {
      try {
        const data = await savannah.networking.loadBalancers();
        setLoadBalancers(data);
      } catch (error) {
        console.error("Failed to load load balancers:", error);
      } finally {
        setLoading(false);
      }
    }
    loadLoadBalancers();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Load balancers"} description={"Traffic distribution across origins."} />
      <ResourceTable rows={loadBalancers} columns={[
    { header: "Name", cell: (r: any) => (<><div className='font-medium text-foreground'>{r.name}</div><div className='text-xs text-muted-foreground'>{r.type}</div></>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
