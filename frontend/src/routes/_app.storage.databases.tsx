import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/storage/databases")({ component: DBs });

function DBs() {
  const [databases, setDatabases] = useState<Array<{ id: string; name: string; type: string; size: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDatabases() {
      try {
        const data = await savannah.storage.databases();
        setDatabases(data);
      } catch (error) {
        console.error("Failed to load databases:", error);
      } finally {
        setLoading(false);
      }
    }
    loadDatabases();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Databases"} description={"Managed Postgres, MySQL, Redis and ClickHouse instances."} />
      <ResourceTable rows={databases} columns={[
    { header: "Name", cell: (r: any) => (<><div className='font-medium text-foreground'>{r.name}</div><div className='text-xs text-muted-foreground'>{r.type}</div></>) },
    { header: "Size", align: "right", cell: (r: any) => (<span className='num'>{r.size}</span>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
