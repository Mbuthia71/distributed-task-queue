import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/storage/buckets")({ component: Buckets });

function Buckets() {
  const [buckets, setBuckets] = useState<Array<{ id: string; name: string; region: string; size: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadBuckets() {
      try {
        const data = await savannah.storage.buckets();
        setBuckets(data);
      } catch (error) {
        console.error("Failed to load buckets:", error);
      } finally {
        setLoading(false);
      }
    }
    loadBuckets();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Object storage"} description={"S3-compatible buckets for media and backups."} />
      <ResourceTable rows={buckets} columns={[
    { header: "Bucket", cell: (r: any) => (<span className='num font-medium text-foreground'>{r.name}</span>) },
    { header: "Region", cell: (r: any) => (<span className='text-xs uppercase tracking-wider text-muted-foreground'>{r.region}</span>) },
    { header: "Size", align: "right", cell: (r: any) => (<span className='num'>{r.size}</span>) }
  ]}/>
    </div>
  );
}
