import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/organization/sso")({ component: SSO });

function SSO() {
  const [sso, setSso] = useState<Array<{ id: string; provider: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSso() {
      try {
        const data = await savannah.organization.sso();
        setSso(data);
      } catch (error) {
        console.error("Failed to load SSO providers:", error);
      } finally {
        setLoading(false);
      }
    }
    loadSso();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Single sign-on"} description={"Identity providers federated into this workspace."} />
      <ResourceTable rows={sso} columns={[
    { header: "Provider", cell: (r: any) => (<span className='font-medium text-foreground'>{r.provider}</span>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
