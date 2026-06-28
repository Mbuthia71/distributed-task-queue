import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/compute/functions")({ component: Funcs });

function Funcs() {
  const [functions, setFunctions] = useState<Array<{ id: string; name: string; runtime: string; invocations: number; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadFunctions() {
      try {
        const data = await savannah.compute.functions();
        setFunctions(data);
      } catch (error) {
        console.error("Failed to load functions:", error);
      } finally {
        setLoading(false);
      }
    }
    loadFunctions();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Functions"} description={"Stateless serverless functions running at the edge."} />
      <ResourceTable rows={functions} columns={[
    { header: "Function", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Runtime", cell: (r: any) => (<span className='text-xs uppercase tracking-wider text-muted-foreground'>{r.runtime}</span>) },
    { header: "Invocations", align: "right", cell: (r: any) => (<span className='num'>{Num(r.invocations)}</span>) }
  ]}/>
    </div>
  );
}
