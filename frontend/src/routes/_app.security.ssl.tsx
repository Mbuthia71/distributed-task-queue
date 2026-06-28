import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/security/ssl")({ component: SSL });

function SSL() {
  const [ssl, setSsl] = useState<Array<{ id: string; domain: string; issuer: string; expires: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSsl() {
      try {
        const data = await savannah.security.ssl();
        setSsl(data);
      } catch (error) {
        console.error("Failed to load SSL certificates:", error);
      } finally {
        setLoading(false);
      }
    }
    loadSsl();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"SSL / TLS certificates"} description={"Managed certificates with auto-renewal."} />
      <ResourceTable rows={ssl} columns={[
    { header: "Domain", cell: (r: any) => (<span className='num font-medium text-foreground'>{r.domain}</span>) },
    { header: "Issuer", cell: (r: any) => (<span className='text-xs text-muted-foreground'>{r.issuer}</span>) },
    { header: "Expires", cell: (r: any) => (<span className='text-xs text-muted-foreground'>{formatDate(r.expires)}</span>) }
  ]}/>
    </div>
  );
}
