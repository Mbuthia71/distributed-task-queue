import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/security/bots")({ component: Bots });

function Bots() {
  const [bots, setBots] = useState<Array<{ id: string; ip: string; type: string; blocked: boolean; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadBots() {
      try {
        const data = await savannah.security.bots();
        setBots(data);
      } catch (error) {
        console.error("Failed to load bot signals:", error);
      } finally {
        setLoading(false);
      }
    }
    loadBots();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Bot protection"} description={"Categorize and act on automated traffic."} />
      <ResourceTable rows={bots} columns={[
    { header: "IP", cell: (r: any) => (<span className='num font-medium text-foreground'>{r.ip}</span>) },
    { header: "Type", cell: (r: any) => (<span className='text-xs text-muted-foreground'>{r.type}</span>) },
    { header: "Blocked", cell: (r: any) => (<StatusPill status={r.blocked?'Yes':'No'} tone={r.blocked?'danger':'success'}/>) }
  ]}/>
    </div>
  );
}
