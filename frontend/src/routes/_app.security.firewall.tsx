import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/security/firewall")({ component: FW });

function FW() {
  const [firewall, setFirewall] = useState<Array<{ id: string; name: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadFirewall() {
      try {
        const data = await savannah.security.firewall();
        setFirewall(data);
      } catch (error) {
        console.error("Failed to load firewall rules:", error);
      } finally {
        setLoading(false);
      }
    }
    loadFirewall();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Firewall rules"} description={"Custom WAF rules applied at the edge."} />
      <ResourceTable rows={firewall} columns={[
    { header: "Rule", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
