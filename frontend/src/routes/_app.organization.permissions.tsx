import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/organization/permissions")({ component: Perms });

function Perms() {
  const [permissions, setPermissions] = useState<Array<{ id: string; name: string; permissions: string[] }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadPermissions() {
      try {
        const data = await savannah.organization.permissions();
        setPermissions(data);
      } catch (error) {
        console.error("Failed to load permissions:", error);
      } finally {
        setLoading(false);
      }
    }
    loadPermissions();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Permissions"} description={"Roles and their fine-grained permission grants."} />
      <ResourceTable rows={permissions} columns={[
    { header: "Role", cell: (r: any) => (<span className='font-medium text-foreground'>{r.name}</span>) },
    { header: "Permissions", align: "right", cell: (r: any) => (<span className='num'>{r.permissions.length}</span>) }
  ]}/>
    </div>
  );
}
