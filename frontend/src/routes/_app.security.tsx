import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/security")({ component: SecurityOverview });

import { Shield, ShieldAlert, Zap, Bot, Lock } from "lucide-react";
function SecurityOverview() {
  const [secData, setSecData] = useState<{ firewall_rules: number; rate_limits: number; blocked_bots: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSecurity() {
      try {
        const overviewData = await savannah.security.overview();
        setSecData(overviewData);
      } catch (error) {
        console.error("Failed to load security data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadSecurity();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const stats: StatItem[] = [
    { label: "Firewall Rules", value: Num(secData?.firewall_rules || 0), icon: ShieldAlert, hint: "active rules" },
    { label: "Rate Limits", value: Num(secData?.rate_limits || 0), icon: Zap, hint: "active limits" },
    { label: "Bots Blocked", value: Num(secData?.blocked_bots || 0), icon: Bot },
    { label: "SSL Certs Active", value: Num(0), icon: Lock, hint: "auto-renewed" },
  ];
  return (
    <div>
      <HeroBanner eyebrow="Security" title="Stop attacks at the edge." description="Web application firewall, DDoS mitigation, rate limiting, bot detection and SSL — applied before traffic reaches your origin." metric={Num(secData?.firewall_rules || 0)} metricLabel="firewall rules active" />
      <StatStrip stats={stats} />
      <div className="grid gap-5 lg:grid-cols-3">
        <SurfaceCard className="lg:col-span-2 p-0 overflow-hidden">
          <div className="px-6 py-5"><SectionLabel>Security Posture</SectionLabel></div>
          <table className="w-full text-sm">
            <thead><tr className="bg-foreground text-[11px] uppercase tracking-wider text-background"><th className="px-6 py-3 text-left font-medium">Feature</th><th className="px-6 py-3 text-left font-medium">Status</th></tr></thead>
            <tbody>
              <tr className="border-b border-border last:border-0"><td className="px-6 py-3 text-foreground">WAF Rules</td><td className="px-6 py-3"><StatusPill status="Active" tone="success"/></td></tr>
              <tr className="border-b border-border last:border-0"><td className="px-6 py-3 text-foreground">Rate Limits</td><td className="px-6 py-3"><StatusPill status="Active" tone="success"/></td></tr>
              <tr className="border-b border-border last:border-0"><td className="px-6 py-3 text-foreground">Bot Protection</td><td className="px-6 py-3"><StatusPill status="Active" tone="success"/></td></tr>
              <tr className="border-b border-border last:border-0"><td className="px-6 py-3 text-foreground">SSL/TLS</td><td className="px-6 py-3"><StatusPill status="Active" tone="success"/></td></tr>
            </tbody>
          </table>
        </SurfaceCard>
        <SurfaceCard><SectionLabel>Summary</SectionLabel><div className="mt-4 space-y-4">
          <div className="flex items-center justify-between border-b border-border last:border-0 pb-3 last:pb-0"><div className="text-xs text-muted-foreground">Firewall Rules</div><div className="text-right"><div className="num text-sm font-medium text-foreground">{secData?.firewall_rules || 0}</div></div></div>
          <div className="flex items-center justify-between border-b border-border last:border-0 pb-3 last:pb-0"><div className="text-xs text-muted-foreground">Rate Limits</div><div className="text-right"><div className="num text-sm font-medium text-foreground">{secData?.rate_limits || 0}</div></div></div>
          <div className="flex items-center justify-between border-b border-border last:border-0 pb-3 last:pb-0"><div className="text-xs text-muted-foreground">Bots Blocked</div><div className="text-right"><div className="num text-sm font-medium text-foreground">{secData?.blocked_bots || 0}</div></div></div>
        </div></SurfaceCard>
      </div>
    </div>
  );
}
