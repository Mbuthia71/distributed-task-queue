import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah, type TeamMember, type AuditEvent } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/organization")({ component: OrgOverview });

import { Users, Briefcase, ShieldCheck, FileText, KeyRound } from "lucide-react";
function OrgOverview() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [auditLog, setAuditLog] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadOrgData() {
      try {
        const [membersData, auditData] = await Promise.all([
          savannah.team.list(),
          savannah.team.auditLog(),
        ]);
        setMembers(membersData);
        setAuditLog(auditData);
      } catch (error) {
        console.error("Failed to load organization data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadOrgData();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const stats: StatItem[] = [
    { label: "Members", value: Num(members.length), icon: Users },
    { label: "Teams", value: Num(1), icon: Briefcase },
    { label: "Roles", value: Num(3), icon: ShieldCheck },
    { label: "Audit events · 24h", value: Num(auditLog.length), icon: FileText },
  ];
  return (
    <div>
      <HeroBanner eyebrow="Organization" title="Govern the whole company." description="Members, teams, fine-grained roles, audit logs and SSO — everything you need to run Savannah Cloud at enterprise scale." metric={Num(members.length)} metricLabel="active seats" />
      <StatStrip stats={stats} />
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard className="p-0 overflow-hidden"><div className="px-6 py-5"><SectionLabel>Recent audit events</SectionLabel></div><table className="w-full text-sm"><tbody>{auditLog.slice(0, 5).map(a => (<tr key={a.id} className="border-b border-border last:border-0"><td className="px-6 py-3"><div className="text-sm text-foreground">{a.action}</div><div className="text-xs text-muted-foreground">{a.actor} · {timeAgo(a.created_at)}</div></td><td className="px-6 py-3 text-right text-xs uppercase tracking-wider text-muted-foreground">{a.target}</td></tr>))}</tbody></table></SurfaceCard>
        <SurfaceCard><SectionLabel>Team members</SectionLabel><div className="mt-4 space-y-3">{members.slice(0, 5).map(m => (<div key={m.id} className="flex items-center justify-between border-b border-border last:border-0 pb-3 last:pb-0"><div className="flex items-center gap-3"><div className="grid size-9 place-items-center rounded-lg bg-muted text-muted-foreground"><Users className="size-4"/></div><div><div className="text-sm font-medium text-foreground">{m.name}</div><div className="num text-xs text-muted-foreground">{m.email}</div></div></div><div className="text-right"><div className="text-sm">{m.role}</div><StatusPill status={m.status} tone={m.status==='active'?'success':'warning'}/></div></div>))}</div></SurfaceCard>
      </div>
    </div>
  );
}
