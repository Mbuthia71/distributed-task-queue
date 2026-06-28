import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah, type AuditEvent } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/organization/audit")({ component: Audit });

function Audit() {
  const [auditLog, setAuditLog] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAuditLog() {
      try {
        const data = await savannah.team.auditLog();
        setAuditLog(data);
      } catch (error) {
        console.error("Failed to load audit log:", error);
      } finally {
        setLoading(false);
      }
    }
    loadAuditLog();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div>
      <PageHeader title={"Audit logs"} description={"Tamper-resistant record of every privileged action."} />
      <ResourceTable rows={auditLog} columns={[
    { header: "When", cell: (r: AuditEvent) => (<span className='num text-xs text-muted-foreground'>{timeAgo(r.created_at)}</span>) },
    { header: "Actor", cell: (r: AuditEvent) => (<span className='num text-xs text-foreground'>{r.actor}</span>) },
    { header: "Action", cell: (r: AuditEvent) => (<span className='text-sm text-foreground'>{r.action}</span>) },
    { header: "Target", cell: (r: AuditEvent) => (<span className='text-xs uppercase tracking-wider text-muted-foreground'>{r.target}</span>) }
  ]}/>
    </div>
  );
}
