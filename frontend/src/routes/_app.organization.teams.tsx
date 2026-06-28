import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/organization/teams")({ component: Teams });

function Teams() {
  const [teams, setTeams] = useState<Array<{ id: string; name: string; members: number; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadTeams() {
      try {
        const data = await savannah.organization.teams();
        setTeams(data);
      } catch (error) {
        console.error("Failed to load teams:", error);
      } finally {
        setLoading(false);
      }
    }
    loadTeams();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Teams"} description={"Organize members into teams with project scopes."} />
      <ResourceTable rows={teams} columns={[
    { header: "Team", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Members", align: "right", cell: (r: any) => (<span className='num'>{r.members}</span>) }
  ]}/>
    </div>
  );
}
