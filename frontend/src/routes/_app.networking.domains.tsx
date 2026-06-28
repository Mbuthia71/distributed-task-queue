import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/networking/domains")({ component: Domains });

function Domains() {
  const [domains, setDomains] = useState<Array<{ id: string; domain: string; status: string; ssl: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDomains() {
      try {
        const data = await savannah.networking.domains();
        setDomains(data);
      } catch (error) {
        console.error("Failed to load domains:", error);
      } finally {
        setLoading(false);
      }
    }
    loadDomains();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Domains"} description={"Custom domains, DNS and SSL across your projects."} />
      <ResourceTable rows={domains} columns={[
    { header: "Domain", cell: (r: any) => (<span className='num font-medium text-foreground'>{r.domain}</span>) },
    { header: "SSL", cell: (r: any) => (<StatusPill status={r.ssl} tone={r.ssl==='active'?'success':'warning'}/>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='verified'?'success':r.status==='pending'?'warning':'danger'}/>) }
  ]}/>
    </div>
  );
}
