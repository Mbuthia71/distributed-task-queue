import type { ReactNode, ComponentType } from "react";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { Num } from "@/lib/format";
import { PainterlyHero } from "@/components/PainterlyHero";
import type { KpiItem } from "@/components/GlassKpiStrip";

export type StatItem = {
  label: string;
  value: string;
  hint?: string;
  icon: ComponentType<{ className?: string }>;
};

export type Column<T> = {
  header: string;
  align?: "left" | "right";
  width?: string;
  cell: (row: T) => ReactNode;
};

/**
 * Stat strip rendered BELOW the hero as soft white cards.
 * (Hero KPIs now live inside the glass strip on the hero itself.)
 */
export function StatStrip({ stats }: { stats: StatItem[] }) {
  return (
    <div className="mb-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {stats.map((s, i) => (
        <SurfaceCard key={s.label} delay={0.04 + i * 0.04} className="flex flex-col gap-4 p-6">
          <div className="flex items-center justify-between">
            <div className="label-caps text-muted-foreground">{s.label}</div>
            <div className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground">
              <s.icon className="size-4" />
            </div>
          </div>
          <div>
            <div className="num display text-3xl font-bold tracking-tight text-foreground">{s.value}</div>
            {s.hint && <div className="mt-1 text-xs text-muted-foreground">{s.hint}</div>}
          </div>
        </SurfaceCard>
      ))}
    </div>
  );
}

export function ResourceTable<T extends { id: string }>({
  title,
  rows,
  columns,
  emptyLabel = "No records",
  action,
}: {
  title?: string;
  rows: T[];
  columns: Column<T>[];
  emptyLabel?: string;
  action?: ReactNode;
}) {
  return (
    <SurfaceCard className="p-0 overflow-hidden">
      {(title || action) && (
        <div className="flex items-center justify-between px-7 py-5 border-b border-black/[0.04]">
          <div className="flex items-center gap-3">
            {title && (
              <div className="display text-base font-bold tracking-tight text-foreground">
                {title}
              </div>
            )}
            <span className="num-display text-xs text-muted-foreground">
              {Num(rows.length)}
            </span>
          </div>
          {action}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/[0.06] text-left">
              {columns.map((c) => (
                <th
                  key={c.header}
                  className={`label-caps px-7 py-3 font-semibold text-muted-foreground ${c.align === "right" ? "text-right" : ""}`}
                  style={c.width ? { width: c.width } : undefined}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-7 py-12 text-center text-sm text-muted-foreground">
                  {emptyLabel}
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-black/[0.04] last:border-0 transition-colors hover:bg-muted/40">
                {columns.map((c) => (
                  <td key={c.header} className={`px-7 py-4 ${c.align === "right" ? "text-right" : ""}`}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SurfaceCard>
  );
}

/**
 * Backwards-compatible hero banner — now painterly with optional KPI strip + tabs.
 */
export function HeroBanner({
  eyebrow,
  title,
  description,
  metric,
  metricLabel,
  kpis,
  tabs,
  activeTab,
  onTabChange,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  metric?: string;
  metricLabel?: string;
  kpis?: KpiItem[];
  tabs?: readonly string[];
  activeTab?: string;
  onTabChange?: (t: string) => void;
  action?: ReactNode;
}) {
  // Split title into "strong soft" — first half (~60% of words) strong, rest soft.
  const words = title.split(" ");
  const splitAt = Math.max(1, Math.ceil(words.length * 0.55));
  const strong = words.slice(0, splitAt).join(" ");
  const soft = words.slice(splitAt).join(" ") || undefined;

  // If no explicit KPI strip provided but a legacy metric is, synthesize one.
  const finalKpis = kpis ?? (metric && metricLabel
    ? [{ label: metricLabel, value: metric }]
    : undefined);

  return (
    <div className="mb-10">
      <PainterlyHero
        eyebrow={eyebrow}
        titleStrong={strong}
        titleSoft={soft}
        description={description}
        action={action}
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={onTabChange}
        kpis={finalKpis}
      />
    </div>
  );
}

export function SubNav({
  items,
  current,
}: {
  items: { to: string; label: string; count?: number | string }[];
  current: string;
}) {
  return (
    <div className="mb-6 flex flex-wrap gap-2">
      {items.map((it) => {
        const active = it.to === current;
        return (
          <a
            key={it.to}
            href={it.to}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
              active
                ? "border-transparent bg-foreground text-background"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {it.label}
            {it.count !== undefined && (
              <span className={`num rounded-full px-1.5 text-[10px] ${active ? "bg-white/15" : "bg-muted"}`}>
                {typeof it.count === "number" ? Num(it.count) : it.count}
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}

export { StatusPill, Num };
