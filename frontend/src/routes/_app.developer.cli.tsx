import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/developer/cli")({ component: CLI });

function CLI() {
  const [cli, setCli] = useState<Array<{ id: string; command: string; usage: number; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCli() {
      try {
        const data = await savannah.developer.cli();
        setCli(data);
      } catch (error) {
        console.error("Failed to load CLI data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadCli();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"CLI"} description={"Usage analytics for the savannah CLI."} />
      <ResourceTable rows={cli} columns={[
    { header: "Command", cell: (r: any) => (<span className='num font-medium text-foreground'>{r.command}</span>) },
    { header: "Calls · 24h", align: "right", cell: (r: any) => (<span className='num'>{Num(r.usage)}</span>) }
  ]}/>
    </div>
  );
}
