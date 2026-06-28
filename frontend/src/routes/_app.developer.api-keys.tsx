import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah, type ApiKey } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/developer/api-keys")({ component: Keys });

function Keys() {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadApiKeys() {
      try {
        const data = await savannah.apiKeys.list();
        setApiKeys(data);
      } catch (error) {
        console.error("Failed to load API keys:", error);
      } finally {
        setLoading(false);
      }
    }
    loadApiKeys();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"API keys"} description={"Programmatic access tokens for the platform API."} />
      <ResourceTable rows={apiKeys} columns={[
    { header: "Name", cell: (r: ApiKey) => (<><div className='font-medium text-foreground'>{r.name}</div><div className='text-xs text-muted-foreground'>{r.prefix}</div></>) },
    { header: "Prefix", cell: (r: ApiKey) => (<span className='num text-xs text-muted-foreground'>{r.prefix}</span>) },
    { header: "Scopes", cell: (r: ApiKey) => (<span className='inline-flex rounded-full bg-muted px-2 py-0.5 text-xs'>{r.scopes.join(', ')}</span>) },
    { header: "Created", cell: (r: ApiKey) => (<span className='text-xs text-muted-foreground'>{formatDate(r.created_at)}</span>) },
    { header: "Last used", cell: (r: ApiKey) => (<span className='text-xs text-muted-foreground'>{r.last_used_at ? timeAgo(r.last_used_at) : 'Never'}</span>) }
  ]}/>
    </div>
  );
}
