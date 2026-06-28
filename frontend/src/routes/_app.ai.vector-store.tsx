import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/ai/vector-store")({ component: VS });

function VS() {
  const [vectorStores, setVectorStores] = useState<Array<{ id: string; name: string; dimensions: number; vector_count: number; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadVectorStores() {
      try {
        const data = await savannah.ai.vectorStore();
        setVectorStores(data);
      } catch (error) {
        console.error("Failed to load vector stores:", error);
      } finally {
        setLoading(false);
      }
    }
    loadVectorStores();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Vector stores"} description={"Embeddings indexes for RAG and semantic search."} />
      <ResourceTable rows={vectorStores} columns={[
    { header: "Index", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Vectors", align: "right", cell: (r: any) => (<span className='num'>{Num(r.vector_count)}</span>) },
    { header: "Dim", align: "right", cell: (r: any) => (<span className='num text-muted-foreground'>{r.dimensions}</span>) }
  ]}/>
    </div>
  );
}
