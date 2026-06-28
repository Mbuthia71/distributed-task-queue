import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/observability/logs")({ component: Logs });

function Logs() {
  const [logs, setLogs] = useState<Array<{ id: string; level: string; message: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLogs() {
      try {
        const data = await savannah.observability.logs();
        setLogs(data);
      } catch (error) {
        console.error("Failed to load logs:", error);
      } finally {
        setLoading(false);
      }
    }
    loadLogs();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Logs"} description={"Live structured logs from every service."} />
      <ResourceTable rows={logs} columns={[
    { header: "When", cell: (r: any) => (<span className='num text-xs text-muted-foreground'>{timeAgo(r.created_at)}</span>) },
    { header: "Level", cell: (r: any) => (<StatusPill status={r.level} tone={r.level==='error'?'danger':r.level==='warn'?'warning':'neutral'}/>) },
    { header: "Message", cell: (r: any) => (<span className='text-sm text-foreground'>{r.message}</span>) }
  ]}/>
    </div>
  );
}
