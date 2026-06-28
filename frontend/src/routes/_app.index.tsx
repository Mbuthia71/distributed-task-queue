import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Calendar,
  Plus,
  ArrowRight,
  AlertCircle,
  Activity,
  Github,
  KeyRound,
  FileDown,
  Cpu,
  Network,
  ShieldCheck,
  Database,
  LineChart,
  Hexagon,
  Code2,
  Building2,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { useState, useEffect, type ComponentType } from "react";
import { PainterlyHero } from "@/components/PainterlyHero";
import { splitNumber, type KpiItem } from "@/components/GlassKpiStrip";
import { savannah, type Deployment } from "@/lib/savannah-client";

export const Route = createFileRoute("/_app/")({
  component: Dashboard,
});

const TABS = ["Main", "Production", "Preview", "Edge", "AI"] as const;

// ----- Project rows (from real deployments) -----
type ProjectRow = {
  id: string;
  name: string;
  branch: string;
  requests: number;
  delta: number;
  brand: { letter: string; bg: string; fg: string };
};

function getProjectBrand(name: string): { letter: string; bg: string; fg: string } {
  const colors = [
    { bg: "oklch(0.62 0.18 40)", fg: "white" },
    { bg: "oklch(0.95 0.005 80)", fg: "oklch(0.2 0.01 50)" },
    { bg: "oklch(0.45 0.1 220)", fg: "white" },
    { bg: "oklch(0.18 0.005 60)", fg: "white" },
  ];
  const index = name.charCodeAt(0) % colors.length;
  return { letter: name[0].toUpperCase(), ...colors[index] };
}

// ----- Department summaries -----
type Department = {
  key: string;
  label: string;
  to: string;
  icon: ComponentType<{ className?: string }>;
  status: "healthy" | "warning";
  metric: { int: string; dec?: string };
  metricLabel: string;
  hint: string;
};

const departments: Department[] = [
  { key: "compute",       label: "Compute",       to: "/compute",       icon: Cpu,         status: "healthy", metric: { int: "142" },           metricLabel: "Deployments",      hint: "All regions healthy" },
  { key: "networking",    label: "Networking",    to: "/networking",    icon: Network,     status: "healthy", metric: { int: "38" },            metricLabel: "Domains",          hint: "Latency normal · 38ms" },
  { key: "security",      label: "Security",      to: "/security",      icon: ShieldCheck, status: "warning", metric: { int: "2,140,000" },      metricLabel: "Filtered req.",    hint: "2 blocked attacks today" },
  { key: "storage",       label: "Storage",       to: "/storage",       icon: Database,    status: "healthy", metric: { int: "184", dec: "20" },metricLabel: "GB used",          hint: "of 500 GB plan" },
  { key: "observability", label: "Observability", to: "/observability", icon: LineChart,   status: "warning", metric: { int: "5" },             metricLabel: "Open alerts",      hint: "1 incident · ml-train" },
  { key: "ai",            label: "AI Platform",   to: "/ai",            icon: Hexagon,    status: "healthy", metric: { int: "1,400,000" },     metricLabel: "Inferences / mo",  hint: "Gateway p95 312ms" },
  { key: "developer",     label: "Developer",     to: "/developer",     icon: Code2,       status: "healthy", metric: { int: "2,847" },         metricLabel: "Pipeline runs",    hint: "Passing rate 96.4%" },
  { key: "organization",  label: "Organization",  to: "/organization",  icon: Building2,   status: "healthy", metric: { int: "12" },            metricLabel: "Members",          hint: "SSO enforced · 4 teams" },
];

function Dashboard() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Main");
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<{ name: string; handle: string } | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [depsData, userData] = await Promise.all([
          savannah.deployments.list(),
          savannah.auth.me(),
        ]);
        setDeployments(depsData);
        setCurrentUser({
          name: (userData.user as any)?.name || "User",
          handle: (userData.user as any)?.email?.split("@")[0] || "user",
        });
      } catch (error) {
        console.error("Failed to load dashboard data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const totalRequests = splitNumber(1_230_340.69, 2);
  const ebitda = splitNumber(253_110.25, 2);
  const passing = splitNumber(96.40, 2);
  const monthlySpend = splitNumber(412.55, 2);

  const kpis: KpiItem[] = [
    { label: "Edge Requests",  value: totalRequests.value,  decimal: totalRequests.decimal,  deltaPct: 7.3 },
    { label: "Build Minutes",  value: ebitda.value,         decimal: ebitda.decimal,         deltaPct: -5.3, invertDelta: true },
    { label: "Bandwidth GB",   value: "455,770",            decimal: "88",                    deltaPct: 11.2 },
    { label: "Spend",          value: `$${monthlySpend.value}`, decimal: monthlySpend.decimal, deltaPct: -6.0, invertDelta: true },
    { label: "Passing Rate",   value: passing.value,        decimal: passing.decimal,         deltaPct: 1.4 },
  ];

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div className="space-y-8">
      <PainterlyHero
        titleStrong="Overview for"
        titleSoft="this month"
        titleIcon={<Calendar className="size-7" />}
        description={`Welcome back, ${currentUser?.name?.split(" ")[0] || "User"}. Every layer of your Savannah Cloud workspace — live from the edge.`}
        tabs={TABS}
        activeTab={tab}
        onTabChange={(t) => setTab(t as (typeof TABS)[number])}
        meta="JUN 2026"
        action={
          <button className="btn-pill-frost">
            <Plus className="size-4" /> Manage workspace
          </button>
        }
        kpis={kpis}
      />

      {/* Three-column reference layout */}
      <div className="stagger grid gap-6 lg:grid-cols-3">
        <ProjectsCard deployments={deployments} />
        <TrafficCard />
        <QuickActionsStack />
      </div>

      {/* Department roll-up */}
      <div>
        <div className="mb-5 flex items-end justify-between">
          <div>
            <div className="label-caps text-muted-foreground">Departments</div>
            <h2 className="display mt-1 text-2xl font-bold tracking-tight text-foreground">
              Every layer of your infrastructure
            </h2>
          </div>
          <Link to="/compute" className="label-caps inline-flex items-center gap-1 text-foreground hover:opacity-70">
            View all <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {departments.map((d) => (
            <DepartmentCard key={d.key} d={d} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ============== Cards ==============

function ProjectsCard({ deployments }: { deployments: Deployment[] }) {
  const projects: ProjectRow[] = deployments.slice(0, 4).map((dep: Deployment) => ({
    id: dep.id,
    name: dep.name,
    branch: dep.branch,
    requests: Math.random() * 1000000,
    delta: (Math.random() - 0.5) * 20,
    brand: getProjectBrand(dep.name),
  }));

  return (
    <section className="card-soft p-7">
      <div className="flex items-center justify-between">
        <div className="flex items-baseline gap-2">
          <h3 className="display text-xl font-bold text-foreground">Projects</h3>
          <span className="num text-sm text-muted-foreground">{deployments.length}</span>
        </div>
        <button className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/70">
          <Activity className="size-3.5" /> Manage
        </button>
      </div>

      <div className="mt-5 flex flex-col">
        {projects.map((p, i) => {
          const num = splitNumber(p.requests, 2);
          const positive = p.delta >= 0;
          return (
            <div
              key={p.id}
              className={`flex items-center justify-between py-3.5 ${
                i < projects.length - 1 ? "border-b border-black/[0.04]" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className="brand-tile"
                  style={{ background: p.brand.bg, color: p.brand.fg }}
                >
                  {p.brand.letter}
                </div>
                <div>
                  <div className="text-[14px] font-semibold text-foreground">{p.name}</div>
                  <div className="text-[11px] text-muted-foreground">*{p.id.slice(-4)}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="num-display text-[15px] font-bold text-foreground">
                  ${num.value}
                  <span className="num-decimal">.{num.decimal}</span>
                </div>
                <div
                  className={`flex items-center justify-end gap-1 text-[11px] font-semibold ${
                    positive ? "text-emerald-700" : "text-orange-700"
                  }`}
                >
                  {positive ? (
                    <ArrowUpRight className="size-3" />
                  ) : (
                    <ArrowDownRight className="size-3" />
                  )}
                  {Math.abs(p.delta).toFixed(1)}%
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TrafficCard() {
  return (
    <section className="card-soft flex flex-col gap-5 p-7">
      <h3 className="display text-xl font-bold text-foreground">Edge Traffic</h3>

      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          Requests
          <span className="rounded-md bg-muted px-1.5 text-[10px] font-semibold text-foreground">2</span>
        </div>
        <div className="num-display text-[15px] font-bold text-foreground">$552,230</div>
      </div>
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          Errors
          <span className="rounded-md bg-muted px-1.5 text-[10px] font-semibold text-foreground">11</span>
        </div>
        <div className="num-display text-[15px] font-bold text-foreground">- $200,340</div>
      </div>

      <div className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-[12px] font-semibold text-destructive">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        Latency spike risk on EU-West Jun 25th
      </div>

      <div className="rounded-2xl bg-muted/60 p-5">
        <div className="label-caps text-muted-foreground">Total expected bandwidth</div>
        <div className="num-display mt-1 text-2xl font-bold text-foreground">
          1,426,230<span className="num-decimal">.54</span>
        </div>
        <button className="mt-4 inline-flex items-center gap-3 rounded-xl bg-anchor px-4 py-2.5 text-sm font-semibold text-anchor-foreground hover:opacity-90">
          See all
          <span className="rounded-md bg-white/15 px-1.5 text-[10px] font-bold">13</span>
        </button>
      </div>

      <div className="flex items-center gap-4 pt-2">
        <div className="num-display text-4xl font-bold text-foreground leading-none">9</div>
        <div className="flex-1">
          <div className="label-caps text-foreground">Months of compute budget</div>
          <div className="mt-1 text-[11px] text-muted-foreground">Ideal runway is 12–18 months</div>
        </div>
        <div className="chip-highlighter">
          <LineChart className="size-3.5" />
          Renewal Apr 2027
        </div>
      </div>
    </section>
  );
}

function QuickActionsStack() {
  return (
    <div className="flex flex-col gap-4">
      <section className="card-soft flex items-center gap-3 p-5">
        <div className="btn-icon-black">
          <ArrowRight className="size-4" />
        </div>
        <div>
          <div className="display text-base font-bold text-foreground">Deploy now</div>
          <div className="text-[11px] text-muted-foreground">Push directly to production</div>
        </div>
      </section>

      <ShortcutCard
        eyebrow="Shortcut"
        title="Deploy from GitHub repo"
        placeholder="github.com/org/repo"
        icon={<Github className="size-4" />}
      />

      <ShortcutCard
        eyebrow="Shortcut"
        title="Create API key for a service"
        placeholder="key-name"
        icon={<KeyRound className="size-4" />}
      />

      <section className="card-soft flex items-center gap-3 p-5">
        <div className="grid size-10 place-items-center rounded-lg bg-muted text-muted-foreground">
          <FileDown className="size-4" />
        </div>
        <div className="flex-1">
          <div className="label-caps text-muted-foreground">Workflow</div>
          <div className="mt-0.5 text-sm font-semibold text-foreground">
            Generate uptime report PDF
          </div>
        </div>
        <button className="btn-icon-black size-9">
          <ArrowRight className="size-3.5" />
        </button>
      </section>
    </div>
  );
}

function ShortcutCard({
  eyebrow,
  title,
  placeholder,
  icon,
}: {
  eyebrow: string;
  title: string;
  placeholder: string;
  icon: React.ReactNode;
}) {
  return (
    <section className="card-soft p-5">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="label-caps">{eyebrow}</span>
      </div>
      <div className="mt-1 text-[15px] font-semibold text-foreground">{title}</div>
      <div className="mt-3 flex items-center gap-2">
        <input
          type="text"
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button className="btn-icon-black size-10">
          <ArrowRight className="size-4" />
        </button>
      </div>
    </section>
  );
}

function DepartmentCard({ d }: { d: Department }) {
  return (
    <Link
      to={d.to}
      className="card-soft group flex flex-col gap-4 p-5 transition-transform hover:-translate-y-0.5"
    >
      <div className="flex items-start justify-between">
        <div className="grid size-10 place-items-center rounded-lg bg-muted text-foreground">
          <d.icon className="size-4" />
        </div>
        <span
          className={`size-2 rounded-full ${
            d.status === "healthy" ? "bg-success" : "bg-warning"
          }`}
        />
      </div>
      <div>
        <div className="num-display text-2xl font-bold text-foreground">
          {d.metric.int}
          {d.metric.dec && <span className="num-decimal">.{d.metric.dec}</span>}
        </div>
        <div className="label-caps mt-0.5 text-muted-foreground">{d.metricLabel}</div>
      </div>
      <div>
        <div className="display text-sm font-bold text-foreground">{d.label}</div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">{d.hint}</div>
      </div>
      <div className="flex items-center gap-1 text-[11px] font-semibold text-foreground opacity-0 transition-opacity group-hover:opacity-100">
        Open <ArrowRight className="size-3" />
      </div>
    </Link>
  );
}
