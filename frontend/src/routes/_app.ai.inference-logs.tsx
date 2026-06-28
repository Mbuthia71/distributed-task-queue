import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/ai/inference-logs")({ component: IL });

function IL() {
  const [logs, setLogs] = useState<Array<{ id: string; model: string; prompt_tokens: number; completion_tokens: number; latency_ms: number; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLogs() {
      try {
        const data = await savannah.ai.inferenceLogs();
        setLogs(data);
      } catch (error) {
        console.error("Failed to load inference logs:", error);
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
      <PageHeader title={"Inference logs"} description={"Per-request inference history with token usage."} />
      <ResourceTable rows={logs} columns={[
    { header: "When", cell: (r: any) => (<span className='num text-xs text-muted-foreground'>{timeAgo(r.created_at)}</span>) },
    { header: "Model", cell: (r: any) => (<span className='num text-xs text-foreground'>{r.model}</span>) },
    { header: "Tokens In", align: "right", cell: (r: any) => (<span className='num text-muted-foreground'>{Num(r.prompt_tokens)}</span>) },
    { header: "Tokens Out", align: "right", cell: (r: any) => (<span className='num text-muted-foreground'>{Num(r.completion_tokens)}</span>) },
    { header: "Duration", align: "right", cell: (r: any) => (<span className='num'>{r.latency_ms}ms</span>) }
  ]}/>
    </div>
  );
}
