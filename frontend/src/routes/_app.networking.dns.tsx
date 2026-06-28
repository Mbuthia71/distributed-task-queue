import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah, type DnsRecord } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/networking/dns")({ component: Dns });

function Dns() {
  const [dnsRecords, setDnsRecords] = useState<DnsRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDnsRecords() {
      try {
        const data = await savannah.dns.list();
        setDnsRecords(data);
      } catch (error) {
        console.error("Failed to load DNS records:", error);
      } finally {
        setLoading(false);
      }
    }
    loadDnsRecords();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"DNS records"} description={"All DNS records across your zones."} />
      <ResourceTable rows={dnsRecords} columns={[
    { header: "Domain", cell: (r: DnsRecord) => (<span className='num font-medium text-foreground'>{r.name}</span>) },
    { header: "Type", cell: (r: DnsRecord) => (<span className='inline-flex rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium'>{r.type}</span>) },
    { header: "Value", cell: (r: DnsRecord) => (<span className='num text-xs text-muted-foreground'>{r.value}</span>) },
    { header: "TTL", align: "right", cell: (r: DnsRecord) => (<span className='num text-xs text-muted-foreground'>{r.ttl}s</span>) },
    { header: "Proxied", cell: (r: DnsRecord) => (<StatusPill status={r.proxied?'Proxied':'DNS only'} tone={r.proxied?'success':'neutral'}/>) }
  ]}/>
    </div>
  );
}
