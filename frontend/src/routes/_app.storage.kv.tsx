import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/storage/kv")({ component: KV });

function KV() {
  const [kv, setKv] = useState<Array<{ id: string; name: string; keys: number; size: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadKv() {
      try {
        const data = await savannah.storage.kv();
        setKv(data);
      } catch (error) {
        console.error("Failed to load KV namespaces:", error);
      } finally {
        setLoading(false);
      }
    }
    loadKv();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"KV store"} description={"Globally-replicated key-value namespaces."} />
      <ResourceTable rows={kv} columns={[
    { header: "Namespace", cell: (r: any) => (<span className='num font-medium text-foreground'>{r.name}</span>) },
    { header: "Keys", align: "right", cell: (r: any) => (<span className='num'>{Num(r.keys)}</span>) },
    { header: "Size", align: "right", cell: (r: any) => (<span className='num'>{r.size}</span>) }
  ]}/>
    </div>
  );
}
