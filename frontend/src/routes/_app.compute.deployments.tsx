import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah, type Deployment } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/compute/deployments")({ component: Deps });

function Deps() {
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDeployments() {
      try {
        const data = await savannah.deployments.list();
        setDeployments(data);
      } catch (error) {
        console.error("Failed to load deployments:", error);
      } finally {
        setLoading(false);
      }
    }
    loadDeployments();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Deployments"} description={"Every production and preview deploy across your projects."} />
      <ResourceTable rows={deployments} columns={[
    { header: "Project", cell: (r: Deployment) => (<><div className='font-medium text-foreground'>{r.name}</div><div className='text-xs text-muted-foreground'>{r.repo}</div></>) },
    { header: "Framework", cell: (r: Deployment) => (<span className='inline-flex rounded-full bg-muted px-2 py-0.5 text-xs'>{r.framework}</span>) },
    { header: "Branch", cell: (r: Deployment) => (<><div className='text-xs text-muted-foreground'>{r.branch}</div></>) },
    { header: "Status", cell: (r: Deployment) => (<StatusPill status={r.status} tone={r.status==='live'?'success':r.status==='failed'?'danger':r.status==='building'?'info':'warning'}/>) },
    { header: "URL", cell: (r: Deployment) => (<span className='text-xs text-muted-foreground'>{r.url}</span>) },
    { header: "Created", cell: (r: Deployment) => (<span className='text-xs text-muted-foreground'>{timeAgo(r.created_at)}</span>) }
  ]}/>
    </div>
  );
}
