import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/developer/mcp")({ component: MCP });

function MCP() {
  const [mcp, setMcp] = useState<Array<{ id: string; name: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMcp() {
      try {
        const data = await savannah.developer.mcp();
        setMcp(data);
      } catch (error) {
        console.error("Failed to load MCP servers:", error);
      } finally {
        setLoading(false);
      }
    }
    loadMcp();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"MCP servers"} description={"Model Context Protocol servers exposing platform tools to AI agents."} />
      <ResourceTable rows={mcp} columns={[
    { header: "Server", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Status", cell: (r: any) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'warning'}/>) }
  ]}/>
    </div>
  );
}
