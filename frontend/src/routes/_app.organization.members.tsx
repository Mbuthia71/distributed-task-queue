import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah, type TeamMember } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/organization/members")({ component: Members });

function Members() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMembers() {
      try {
        const data = await savannah.team.list();
        setMembers(data);
      } catch (error) {
        console.error("Failed to load members:", error);
      } finally {
        setLoading(false);
      }
    }
    loadMembers();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Members"} description={"Everyone with access to this workspace."} />
      <ResourceTable rows={members} columns={[
    { header: "Member", cell: (r: TeamMember) => (<><div className='font-medium text-foreground'>{r.name}</div><div className='num text-xs text-muted-foreground'>{r.email}</div></>) },
    { header: "Role", cell: (r: TeamMember) => (<StatusPill status={r.role} tone={r.role==='owner'?'danger':r.role==='admin'?'warning':'info'}/>) },
    { header: "Status", cell: (r: TeamMember) => (<StatusPill status={r.status} tone={r.status==='active'?'success':'warning'}/>) },
    { header: "Joined", cell: (r: TeamMember) => (<span className='text-xs text-muted-foreground'>{timeAgo(r.created_at)}</span>) }
  ]}/>
    </div>
  );
}
