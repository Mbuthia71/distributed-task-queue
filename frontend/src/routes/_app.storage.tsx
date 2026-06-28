import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { ResourceTable, StatStrip, HeroBanner, type StatItem } from "@/components/ResourcePage";
import { Num, Pct, USD, timeAgo, duration, formatDate } from "@/lib/format";
import { savannah } from "@/lib/savannah-client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/storage")({ component: StorageOverview });

import { Database, Cloud, KeyRound, History } from "lucide-react";
function StorageOverview() {
  const [storageData, setStorageData] = useState<{ databases: number; buckets: number; kv_namespaces: number } | null>(null);
  const [databases, setDatabases] = useState<Array<{ id: string; name: string; type: string; size: string; status: string; created_at: string }>>([]);
  const [backups, setBackups] = useState<Array<{ id: string; name: string; size: string; status: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStorage() {
      try {
        const [overviewData, dbData, backupsData] = await Promise.all([
          savannah.storage.overview(),
          savannah.storage.databases(),
          savannah.storage.backups(),
        ]);
        setStorageData(overviewData);
        setDatabases(dbData);
        setBackups(backupsData);
      } catch (error) {
        console.error("Failed to load storage data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadStorage();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  const stats: StatItem[] = [
    { label: "Databases", value: Num(storageData?.databases || 0), icon: Database },
    { label: "Buckets", value: Num(storageData?.buckets || 0), icon: Cloud },
    { label: "KV Namespaces", value: Num(storageData?.kv_namespaces || 0), icon: KeyRound },
  ];
  return (
    <div>
      <HeroBanner eyebrow="Storage" title="Persist anything, anywhere." description="Managed databases, object buckets, KV stores and continuous backups — replicated across regions with point-in-time recovery." metric={Num(storageData?.databases || 0)} metricLabel="databases" />
      <StatStrip stats={stats} />
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard className="p-0 overflow-hidden"><div className="px-6 py-5"><SectionLabel>Databases</SectionLabel></div><table className="w-full text-sm"><thead><tr className="bg-foreground text-[11px] uppercase tracking-wider text-background"><th className="px-6 py-3 text-left font-medium">Name</th><th className="px-6 py-3 text-left font-medium">Type</th><th className="px-6 py-3 text-right font-medium">Size</th></tr></thead><tbody>{databases.slice(0,5).map(d => (<tr key={d.id} className="border-b border-border last:border-0"><td className="px-6 py-3 text-foreground">{d.name}</td><td className="px-6 py-3 text-xs text-muted-foreground">{d.type}</td><td className="num px-6 py-3 text-right">{d.size}</td></tr>))}</tbody></table></SurfaceCard>
        <SurfaceCard className="p-0 overflow-hidden"><div className="px-6 py-5"><SectionLabel>Recent backups</SectionLabel></div><table className="w-full text-sm"><thead><tr className="bg-foreground text-[11px] uppercase tracking-wider text-background"><th className="px-6 py-3 text-left font-medium">Source</th><th className="px-6 py-3 text-left font-medium">Size</th><th className="px-6 py-3 text-left font-medium">Status</th></tr></thead><tbody>{backups.slice(0,5).map(b => (<tr key={b.id} className="border-b border-border last:border-0"><td className="px-6 py-3 text-foreground">{b.name}</td><td className="num px-6 py-3 text-right">{b.size}</td><td className="px-6 py-3"><StatusPill status={b.status} tone={b.status==='completed'?'success':'warning'}/></td></tr>))}</tbody></table></SurfaceCard>
      </div>
    </div>
  );
}
