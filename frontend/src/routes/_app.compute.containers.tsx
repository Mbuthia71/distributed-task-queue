import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/compute/containers")({ component: Containers });

function Containers() {
  const [containers, setContainers] = useState<Array<{ id: string; name: string; image: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadContainers() {
      try {
        const data = await savannah.compute.containers();
        setContainers(data);
      } catch (error) {
        console.error("Failed to load containers:", error);
      } finally {
        setLoading(false);
      }
    }
    loadContainers();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Containers"} description={"Long-running container workloads."} />
      <ResourceTable rows={containers} columns={[
    { header: "Name", cell: (r: any) => (<><div className='font-medium text-foreground'>{r.name}</div><div className='num text-xs text-muted-foreground'>{r.image}</div></>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='running'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
