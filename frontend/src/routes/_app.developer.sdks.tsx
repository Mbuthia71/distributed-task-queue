import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/developer/sdks")({ component: SDKs });

function SDKs() {
  const [sdks, setSdks] = useState<Array<{ id: string; name: string; version: string; downloads: number; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSdks() {
      try {
        const data = await savannah.developer.sdks();
        setSdks(data);
      } catch (error) {
        console.error("Failed to load SDKs:", error);
      } finally {
        setLoading(false);
      }
    }
    loadSdks();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"SDKs"} description={"Official client libraries for every major runtime."} />
      <ResourceTable rows={sdks} columns={[
    { header: "Language", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Version", cell: (r: any) => (<span className='num text-xs text-muted-foreground'>v{r.version}</span>) },
    { header: "Downloads", align: "right", cell: (r: any) => (<span className='num'>{Num(r.downloads)}</span>) }
  ]}/>
    </div>
  );
}
