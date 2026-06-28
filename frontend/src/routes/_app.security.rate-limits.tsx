import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/security/rate-limits")({ component: RL });

function RL() {
  const [rateLimits, setRateLimits] = useState<Array<{ id: string; endpoint: string; limit: number; window: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRateLimits() {
      try {
        const data = await savannah.security.rateLimits();
        setRateLimits(data);
      } catch (error) {
        console.error("Failed to load rate limits:", error);
      } finally {
        setLoading(false);
      }
    }
    loadRateLimits();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Rate limits"} description={"Per-route throttling and abuse-prevention rules."} />
      <ResourceTable rows={rateLimits} columns={[
    { header: "Endpoint", cell: (r: any) => (<><div className='font-medium text-foreground'>{r.endpoint}</div></>) },
    { header: "Limit", cell: (r: any) => (<span className='text-xs text-muted-foreground'>{Num(r.limit)} / {r.window}</span>) }
  ]}/>
    </div>
  );
}
