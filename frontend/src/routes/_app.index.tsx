import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  ArrowDownRight,
  Rocket,
  Activity,
  Globe,
  AlertTriangle,
  DollarSign,
  CheckCircle2,
  Check,
  X,
  Clock,
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { dashboard as mockDashboard, deploymentApprovals as mockApprovals, currentUser } from "@/lib/api";
import { getDashboard, listApprovals } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { useAuth } from "@/lib/auth";
import { USD, Num, Pct } from "@/lib/format";
import { TimeAgo } from "@/components/TimeAgo";

export const Route = createFileRoute("/_app/")({
  component: Dashboard,
});

const donutColors = [
  "oklch(0.265 0.045 162)",
  "oklch(0.4 0.07 160)",
  "oklch(0.55 0.07 160)",
  "oklch(0.7 0.05 160)",
  "oklch(0.82 0.04 150)",
  "oklch(0.88 0.03 150)",
];

function StatCard({
  label,
  value,
  delta,
  positive,
  icon: Icon,
  hint,
  delay = 0,
}: {
  label: string;
  value: string;
  delta?: string;
  positive?: boolean;
  icon: typeof Rocket;
  hint?: string;
  delay?: number;
}) {
  return (
    <SurfaceCard delay={delay} className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="label-eyebrow">{label}</div>
        <div className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="size-4" />
        </div>
      </div>
      <div>
        <div className="num display text-4xl font-bold tracking-tight text-foreground">{value}</div>
        <div className="mt-2 flex items-center gap-2">
          {delta && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                positive ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
              }`}
            >
              {positive ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
              {delta}
            </span>
          )}
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
      </div>
    </SurfaceCard>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const { data: dashboard } = useApiData(getDashboard, mockDashboard, []);
  const { data: deploymentApprovals } = useApiData(listApprovals, mockApprovals, []);
  const approvals = deploymentApprovals ?? [];
  const buildPct = dashboard?.buildMinutesIncluded && dashboard?.buildMinutesUsed
    ? (dashboard.buildMinutesUsed / dashboard.buildMinutesIncluded) * 100
    : 0;

  return (
    <div className="space-y-8">
      {/* Premium dark hero */}
      <motion.section
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="card-anchor relative overflow-hidden p-8 md:p-10"
      >
        <div className="absolute -right-24 -top-24 size-72 rounded-full bg-white/[0.04] blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 size-80 rounded-full bg-white/[0.03] blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-anchor-foreground/60">
              <span>Overview</span>
              <span className="text-anchor-foreground/30">/</span>
              <span className="text-anchor-foreground/90">Operations</span>
            </div>
            <h1 className="display mt-4 text-5xl font-bold tracking-tight md:text-6xl">
              Welcome back,{" "}
              <span className="text-anchor-foreground/60">{(user?.name ?? currentUser.name).split(" ")[0]}</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm text-anchor-foreground/60">
              Live snapshot of your deployments, pipeline runs, and account usage across every
              region — straight from the Savannah edge.
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-anchor-foreground/50">
              {new Date().toLocaleDateString("en-GB", { weekday: "long" })}
            </div>
            <div className="num mt-1 text-sm text-anchor-foreground/80">
              {new Date().toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </div>
          </div>
        </div>
      </motion.section>

      {/* Stat row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard delay={0.04} label="Total Deployments" value={Num(dashboard?.totalDeployments ?? 0)} delta={`+${dashboard?.monthOverMonth?.deployments ?? 0}%`} positive icon={Rocket} hint={`${dashboard?.liveDeployments ?? 0} live`} />
        <StatCard delay={0.06} label="Pipeline Runs" value={Num(dashboard?.totalRuns ?? 0)} delta={`+${dashboard?.monthOverMonth?.runs ?? 0}%`} positive icon={Activity} hint="this month" />
        <StatCard delay={0.08} label="Passing Rate" value={Pct(dashboard?.passingRate ?? 0)} delta={`+${dashboard?.monthOverMonth?.passing ?? 0} pp`} positive icon={CheckCircle2} />
        <StatCard delay={0.10} label="Active Domains" value={Num(dashboard?.activeDomains ?? 0)} delta={`+${dashboard?.monthOverMonth?.domains ?? 0}`} positive icon={Globe} />
        <StatCard delay={0.12} label="Monthly Usage" value={USD(dashboard?.monthlyUsageUsd ?? 0)} delta={`${dashboard?.monthOverMonth?.usage ?? 0}%`} positive={(dashboard?.monthOverMonth?.usage ?? 0) < 0} icon={DollarSign} />
        <StatCard delay={0.14} label="Alerts" value={Num(dashboard?.alerts ?? 0)} delta={`${dashboard?.monthOverMonth?.alerts ?? 0}`} positive={(dashboard?.monthOverMonth?.alerts ?? 0) < 0} icon={AlertTriangle} hint="need attention" />
      </div>

      {/* Anchor + charts row */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Anchor card */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2 }}
          className="relative overflow-hidden rounded-[var(--radius)] bg-anchor p-7 text-anchor-foreground"
        >
          <div className="absolute -right-12 -top-12 size-48 rounded-full bg-white/5 blur-2xl" />
          <div className="absolute -bottom-16 -left-10 size-56 rounded-full bg-white/5 blur-3xl" />
          <div className="relative">
            <div className="label-eyebrow text-anchor-foreground/60">Total Build Minutes Used</div>
            <div className="num mt-6 text-4xl font-semibold tracking-tight">
              {Num(dashboard?.buildMinutesUsed ?? 0)}
              <span className="ml-2 text-base font-normal text-anchor-foreground/50">
                / {Num(dashboard?.buildMinutesIncluded ?? 0)} min
              </span>
            </div>
            <div className="mt-2 text-xs text-anchor-foreground/60">
              Across all projects this billing cycle
            </div>

            <div className="mt-5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-anchor-foreground/80"
                  style={{ width: `${buildPct}%` }}
                />
              </div>
              <div className="mt-1.5 text-[10px] uppercase tracking-widest text-anchor-foreground/50">
                {buildPct.toFixed(1)}% used
              </div>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 border-t border-white/10 pt-5">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-anchor-foreground/50">Egress this month</div>
                <div className="num mt-1 text-lg font-semibold">{dashboard?.egressGb ?? 0} GB</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-anchor-foreground/50">Uptime</div>
                <div className="num mt-1 text-lg font-semibold">99.98%</div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Donut */}
        <SurfaceCard delay={0.24}>
          <div className="flex items-start justify-between">
            <div>
              <SectionLabel>Deployments by framework</SectionLabel>
              <div className="num text-2xl font-semibold">{Num(dashboard?.totalDeployments ?? 0)}</div>
            </div>
          </div>
          <div className="mt-2 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dashboard?.byFramework ?? []}
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="none"
                >
                  {(dashboard?.byFramework ?? []).map((_, i) => (
                    <Cell key={i} fill={donutColors[i % donutColors.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-2">
            {(dashboard?.byFramework ?? []).map((p, i) => (
              <div key={p.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{ background: donutColors[i % donutColors.length] }} />
                  <span className="text-muted-foreground">{p.name}</span>
                </div>
                <span className="num font-medium">{Num(p.value)}</span>
              </div>
            ))}
          </div>
        </SurfaceCard>

        {/* Bar chart */}
        <SurfaceCard delay={0.28}>
          <div className="flex items-start justify-between">
            <SectionLabel>Deployments vs failures · this week</SectionLabel>
          </div>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard?.weeklyFlow ?? []} barGap={6}>
                <CartesianGrid strokeDasharray="2 4" stroke="oklch(0 0 0 / 0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "oklch(0.48 0.012 150)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "oklch(0.48 0.012 150)" }} axisLine={false} tickLine={false} width={28} />
                <Tooltip
                  cursor={{ fill: "oklch(0 0 0 / 0.04)" }}
                  contentStyle={{ borderRadius: 12, border: "1px solid oklch(0 0 0 / 0.06)", fontSize: 12 }}
                />
                <Bar dataKey="deploys" fill="oklch(0.265 0.045 162)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="failed" fill="oklch(0.62 0.18 25)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SurfaceCard>
      </div>

      {/* Pending approvals */}
      <SurfaceCard delay={0.32} className="p-0">
        <div className="flex items-center justify-between px-6 py-5">
          <div>
            <SectionLabel>Pending deployment approvals</SectionLabel>
            <div className="text-base font-semibold">
              {approvals.length} deployments awaiting your sign-off
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-border bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-medium">Initiator</th>
                <th className="px-6 py-3 font-medium">Project · Branch</th>
                <th className="px-6 py-3 font-medium">Environment</th>
                <th className="px-6 py-3 font-medium">Requested</th>
                <th className="px-6 py-3 text-right font-medium">Decide</th>
              </tr>
            </thead>
            <tbody>
              {approvals.map((a) => (
                <tr key={a.id} className="border-b border-border last:border-0">
                  <td className="px-6 py-4 text-foreground">{a.initiator}</td>
                  <td className="px-6 py-4">
                    <span className="font-medium text-foreground">{a.project}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{a.branch}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        a.environment === "production"
                          ? "bg-danger-soft text-danger"
                          : "bg-accent text-accent-foreground"
                      }`}
                    >
                      {a.environment}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3" /> <TimeAgo iso={a.requestedAt} />
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-end gap-2">
                      <button className="inline-flex items-center gap-1 rounded-full bg-success-soft px-3 py-1 text-xs font-medium text-success hover:brightness-95">
                        <Check className="size-3" /> Approve
                      </button>
                      <button className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-3 py-1 text-xs font-medium text-danger hover:brightness-95">
                        <X className="size-3" /> Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfaceCard>
    </div>
  );
}
