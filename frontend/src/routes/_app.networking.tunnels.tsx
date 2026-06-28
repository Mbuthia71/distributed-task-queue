import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/networking/tunnels")({ component: Tunnels });

function Tunnels() {
  const [tunnels, setTunnels] = useState<Array<{ id: string; name: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadTunnels() {
      try {
        const data = await savannah.networking.tunnels();
        setTunnels(data);
      } catch (error) {
        console.error("Failed to load tunnels:", error);
      } finally {
        setLoading(false);
      }
    }
    loadTunnels();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Tunnels"} description={"Zero-Trust tunnels into your private networks."} />
      <ResourceTable rows={tunnels} columns={[
    { header: "Name", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
