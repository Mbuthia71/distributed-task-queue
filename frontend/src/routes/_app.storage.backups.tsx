import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/storage/backups")({ component: Backups });

function Backups() {
  const [backups, setBackups] = useState<Array<{ id: string; name: string; size: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadBackups() {
      try {
        const data = await savannah.storage.backups();
        setBackups(data);
      } catch (error) {
        console.error("Failed to load backups:", error);
      } finally {
        setLoading(false);
      }
    }
    loadBackups();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Backups"} description={"Continuous and scheduled snapshots across all data stores."} />
      <ResourceTable rows={backups} columns={[
    { header: "Source", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Size", align: "right", cell: (r: any) => (<span className='num'>{r.size}</span>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='completed'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
