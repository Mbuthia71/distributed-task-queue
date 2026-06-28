import { createFileRoute, Outlet, Link, useRouterState, useRouter } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { SiohiomaLoader } from "@/components/SiohiomaLoader";
import { CommandPalette } from "@/components/CommandPalette";
import {
  LayoutDashboard,
  Cpu,
  Network,
  ShieldCheck,
  Database,
  LineChart,
  Hexagon,
  Code2,
  Building2,
  CreditCard,
  Settings,
  Search,
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  X,
  Command as CmdIcon,
  Terminal as TerminalIcon,
} from "lucide-react";
import { useAuth, useUser } from "@clerk/clerk-react";
import { Terminal } from "@/components/Terminal";
import logoAsset from "/logo.png";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

type SubItem = { to: string; label: string };
type Category = {
  key: string;
  short: string;
  label: string;
  icon: typeof Cpu;
  to: string;
  badge?: string;
  items?: SubItem[];
};

const categories: Category[] = [
  { key: "overview", short: "Home", label: "Overview", icon: LayoutDashboard, to: "/" },
  {
    key: "compute",
    short: "Compute",
    label: "Compute",
    icon: Cpu,
    to: "/compute",
    items: [
      { to: "/compute/applications", label: "Applications" },
      { to: "/compute/functions", label: "Functions" },
      { to: "/compute/containers", label: "Containers" },
      { to: "/compute/workers", label: "Workers" },
      { to: "/compute/schedules", label: "Schedules" },
      { to: "/compute/deployments", label: "Deployments" },
    ],
  },
  {
    key: "networking",
    short: "Network",
    label: "Networking",
    icon: Network,
    to: "/networking",
    items: [
      { to: "/networking/domains", label: "Domains" },
      { to: "/networking/dns", label: "DNS" },
      { to: "/networking/load-balancers", label: "Load Balancers" },
      { to: "/networking/api-gateway", label: "API Gateway" },
      { to: "/networking/tunnels", label: "Tunnels" },
    ],
  },
  {
    key: "security",
    short: "Security",
    label: "Security",
    icon: ShieldCheck,
    to: "/security",
    badge: "5",
    items: [
      { to: "/security/firewall", label: "Firewall" },
      { to: "/security/ssl", label: "SSL / TLS" },
      { to: "/security/ddos", label: "DDoS" },
      { to: "/security/rate-limits", label: "Rate Limits" },
      { to: "/security/bots", label: "Bot Protection" },
      { to: "/security/threats", label: "Threat Center" },
    ],
  },
  {
    key: "storage",
    short: "Storage",
    label: "Storage",
    icon: Database,
    to: "/storage",
    items: [
      { to: "/storage/databases", label: "Databases" },
      { to: "/storage/buckets", label: "Object Storage" },
      { to: "/storage/kv", label: "KV Store" },
      { to: "/storage/backups", label: "Backups" },
    ],
  },
  {
    key: "observability",
    short: "Observe",
    label: "Observability",
    icon: LineChart,
    to: "/observability",
    items: [
      { to: "/observability/metrics", label: "Metrics" },
      { to: "/observability/logs", label: "Logs" },
      { to: "/observability/traces", label: "Traces" },
      { to: "/observability/alerts", label: "Alerts" },
      { to: "/observability/incidents", label: "Incidents" },
      { to: "/observability/status", label: "Status Pages" },
    ],
  },
  {
    key: "ai",
    short: "AI",
    label: "Intelligence",
    icon: Hexagon,
    to: "/ai",
    badge: "new",
    items: [
      { to: "/ai/models", label: "Models" },
      { to: "/ai/gateway", label: "Gateway" },
      { to: "/ai/agents", label: "Agents" },
      { to: "/ai/vector-store", label: "Vector Store" },
      { to: "/ai/inference-logs", label: "Inference Logs" },
    ],
  },
  {
    key: "developer",
    short: "Dev",
    label: "Developer",
    icon: Code2,
    to: "/developer",
    items: [
      { to: "/developer/pipelines", label: "Pipelines" },
      { to: "/developer/workflows", label: "Workflows" },
      { to: "/developer/api-keys", label: "API Keys" },
      { to: "/developer/webhooks", label: "Webhooks" },
      { to: "/developer/cli", label: "CLI" },
      { to: "/developer/sdks", label: "SDKs" },
      { to: "/developer/mcp", label: "MCP Servers" },
    ],
  },
  {
    key: "organization",
    short: "Org",
    label: "Organization",
    icon: Building2,
    to: "/organization",
    items: [
      { to: "/organization/members", label: "Members" },
      { to: "/organization/teams", label: "Teams" },
      { to: "/organization/permissions", label: "Permissions" },
      { to: "/organization/audit", label: "Audit Logs" },
      { to: "/organization/sso", label: "SSO" },
    ],
  },
];

const footerMenu = [
  { to: "/billing", label: "Billing", short: "Billing", icon: CreditCard },
  { to: "/settings", label: "Settings", short: "Settings", icon: Settings },
];

function RailItem({
  cat,
  active,
  onHover,
}: {
  cat: { to: string; short: string; icon: typeof Cpu; badge?: string };
  active: boolean;
  onHover?: () => void;
}) {
  return (
    <Link
      to={cat.to}
      activeOptions={{ exact: cat.to === "/" }}
      onMouseEnter={onHover}
      className="relative block"
    >
      <div
        className={`nav-rail-item ${
          active ? "bg-sidebar-accent text-sidebar-accent-foreground" : ""
        }`}
      >
        <cat.icon className="size-[22px]" strokeWidth={1.5} />
        <span className="label-caps text-[9px] leading-none">{cat.short}</span>
      </div>
      {cat.badge && (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-primary px-1.5 text-[8px] font-bold uppercase tracking-wider text-primary-foreground">
          {cat.badge}
        </span>
      )}
      {active && (
        <span className="absolute -left-3 top-1/2 h-7 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
      )}
    </Link>
  );
}

function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const router = useRouter();
  const { isLoaded, isSignedIn, signOut } = useAuth();
  const { user } = useUser();
  const [booting, setBooting] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);

  const currentUser = useMemo(() => ({
    name: user?.fullName || "User",
    initials: user?.firstName?.[0] + (user?.lastName?.[0] || "") || "U",
    org: "Savannah Cloud",
    role: "Admin",
  }), [user]);

  const activeCat = useMemo(() => {
    for (const c of categories) {
      if (c.to === "/" && pathname === "/") return c;
      if (c.to !== "/" && (pathname === c.to || pathname.startsWith(c.to + "/"))) return c;
    }
    return null;
  }, [pathname]);

  const flyoutCat = useMemo(() => {
    if (hoveredCat) return categories.find((c) => c.key === hoveredCat);
    if (activeCat?.items) return activeCat;
    return null;
  }, [hoveredCat, activeCat]);

  useEffect(() => {
    const t = setTimeout(() => setBooting(false), 1100);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((p) => !p);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    router.navigate({ to: "/auth" });
  };

  if (!isLoaded) {
    return <div className="flex min-h-screen items-center justify-center">Loading...</div>;
  }

  if (!isSignedIn) {
    router.navigate({ to: "/auth" });
    return null;
  }

  return (
    <div className="flex min-h-screen bg-background">
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <AnimatePresence>
        {booting && (
          <motion.div
            key="boot"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[100]"
          >
            <SiohiomaLoader surface="cream" label="Savannah Cloud · Internet Infrastructure" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Icon rail */}
      <aside
        className="sticky top-0 z-30 hidden h-screen w-[96px] shrink-0 flex-col items-stretch bg-sidebar lg:flex"
        onMouseLeave={() => setHoveredCat(null)}
      >
        <div className="flex flex-col items-center gap-3 px-3 py-5">
          <Link
            to="/"
            className="grid size-11 place-items-center rounded-xl bg-white/5 ring-1 ring-white/10 transition-colors hover:bg-white/10"
            aria-label="Savannah Cloud home"
          >
            <img src={logoAsset.url} alt="" className="size-7 object-contain" />
          </Link>
          <div className="h-px w-9 bg-sidebar-border" />
        </div>

        <nav className="flex flex-1 flex-col items-stretch gap-1.5 px-3 pb-3">
          {categories.map((c) => (
            <RailItem
              key={c.key}
              cat={c}
              active={activeCat?.key === c.key}
              onHover={() => c.items && setHoveredCat(c.key)}
            />
          ))}

          <div className="mt-auto flex flex-col gap-1.5 border-t border-sidebar-border pt-3">
            {footerMenu.map((m) => (
              <RailItem
                key={m.to}
                cat={{ to: m.to, short: m.short, icon: m.icon }}
                active={pathname === m.to}
              />
            ))}
          </div>
        </nav>

        <div className="flex items-center justify-center px-3 pb-4 pt-2">
          <div
            className="grid size-10 place-items-center rounded-full bg-sidebar-accent text-[11px] font-bold text-sidebar-accent-foreground"
            title={currentUser.name}
          >
            {currentUser.initials}
          </div>
        </div>
      </aside>

      {/* Flyout panel — submenu for the hovered or active category */}
      <AnimatePresence>
        {flyoutCat?.items && (
          <motion.aside
            key={flyoutCat.key}
            initial={{ x: -8, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -8, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onMouseEnter={() => setHoveredCat(flyoutCat.key)}
            onMouseLeave={() => setHoveredCat(null)}
            className="sticky top-0 z-20 hidden h-screen w-[228px] shrink-0 flex-col border-r border-border bg-card/95 backdrop-blur lg:flex"
          >
            <div className="px-6 py-6">
              <div className="label-caps text-muted-foreground">{flyoutCat.short}</div>
              <div className="display mt-1 text-xl font-bold tracking-tight text-foreground">
                {flyoutCat.label}
              </div>
            </div>
            <div className="border-t border-border" />
            <nav className="flex-1 overflow-y-auto px-3 py-4">
              <Link
                to={flyoutCat.to}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-foreground data-[status=active]:text-background"
                activeOptions={{ exact: true }}
              >
                Overview
                <ChevronRight className="size-3.5 opacity-60" />
              </Link>
              <div className="my-2 h-px bg-border" />
              {flyoutCat.items.map((i) => (
                <Link
                  key={i.to}
                  to={i.to}
                  className="block rounded-lg px-3 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-foreground data-[status=active]:text-background"
                >
                  {i.label}
                </Link>
              ))}
            </nav>
            <div className="border-t border-border px-6 py-4">
              <div className="label-caps text-muted-foreground">Workspace</div>
              <div className="mt-1 text-sm font-semibold text-foreground">
                {currentUser.org}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-background/85 px-4 py-4 backdrop-blur md:px-8 lg:px-12 lg:py-5">
          {/* Mobile logo + breadcrumb */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              className="grid size-9 shrink-0 place-items-center rounded-lg bg-anchor lg:hidden"
              aria-label="Savannah Cloud home"
            >
              <img src={logoAsset.url} alt="" className="size-5 object-contain" />
            </Link>
            <div className="hidden min-w-0 items-center gap-3 text-xs text-muted-foreground md:flex">
              <span className="label-caps truncate">{currentUser.org}</span>
              <ChevronRight className="size-3 shrink-0" />
              <span className="display truncate text-sm font-semibold text-foreground">
                {labelForPath(pathname)}
              </span>
            </div>
            <div className="display truncate text-base font-semibold text-foreground md:hidden">
              {labelForPath(pathname)}
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden h-11 items-center gap-3 rounded-full border border-border bg-card px-4 text-sm text-muted-foreground transition-colors hover:bg-muted md:flex md:w-[380px] lg:w-[420px]"
            >
              <Search className="size-4" />
              <span className="flex-1 text-left">Jump to DNS, Threat Center, API Keys…</span>
              <kbd className="inline-flex items-center gap-1 rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                <CmdIcon className="size-3" />K
              </kbd>
            </button>
            <button
              onClick={() => setPaletteOpen(true)}
              className="grid size-10 place-items-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground md:hidden"
              aria-label="Search"
            >
              <Search className="size-4" />
            </button>
            <button
              className="relative hidden size-10 place-items-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground md:grid lg:size-11"
              aria-label="Notifications"
            >
              <Bell className="size-4" />
              <span className="absolute right-2.5 top-2.5 size-1.5 rounded-full bg-danger" />
            </button>
            <button
              onClick={() => setTerminalOpen(!terminalOpen)}
              className="hidden size-10 place-items-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground md:grid lg:size-11"
              aria-label="Terminal"
            >
              <TerminalIcon className="size-4" />
            </button>
            <button
              onClick={handleSignOut}
              className="hidden size-10 place-items-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground md:grid lg:size-11"
              title="Sign out"
            >
              <LogOut className="size-4" />
            </button>
            <button
              onClick={() => setMobileNavOpen(true)}
              className="grid size-10 place-items-center rounded-full border border-border bg-card text-foreground lg:hidden"
              aria-label="Menu"
            >
              <Menu className="size-4" />
            </button>
            <div className="hidden items-center gap-3 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-4 md:flex">
              <div className="grid size-8 place-items-center rounded-full bg-anchor font-[var(--font-ui)] text-[11px] font-bold text-anchor-foreground">
                {currentUser.initials}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-semibold text-foreground">{currentUser.name}</div>
                <div className="label-caps text-muted-foreground">
                  {currentUser.role}
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10 md:pt-8 lg:px-12 lg:py-12">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile drawer nav */}
      <AnimatePresence>
        {mobileNavOpen && (
          <>
            <motion.div
              key="m-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
              onClick={() => setMobileNavOpen(false)}
            />
            <motion.aside
              key="m-drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 right-0 z-50 flex w-[86vw] max-w-[360px] flex-col bg-sidebar text-sidebar-foreground lg:hidden"
            >
              <div className="flex items-center justify-between px-5 py-5">
                <div className="flex items-center gap-3">
                  <img src={logoAsset} alt="" className="size-6" />
                  <span className="display text-base font-semibold">Savannah Cloud</span>
                </div>
                <button
                  onClick={() => setMobileNavOpen(false)}
                  className="grid size-9 place-items-center rounded-full bg-white/10"
                  aria-label="Close"
                >
                  <X className="size-4" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 pb-6">
                {categories.map((c) => (
                  <Link
                    key={c.key}
                    to={c.to}
                    onClick={() => setMobileNavOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-sidebar-foreground/80 hover:bg-white/5 hover:text-sidebar-foreground"
                  >
                    <c.icon className="size-4" strokeWidth={1.5} />
                    {c.label}
                  </Link>
                ))}
                <div className="my-3 h-px bg-white/10" />
                {footerMenu.map((m) => (
                  <Link
                    key={m.to}
                    to={m.to}
                    onClick={() => setMobileNavOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-sidebar-foreground/80 hover:bg-white/5 hover:text-sidebar-foreground"
                  >
                    <m.icon className="size-4" strokeWidth={1.5} />
                    {m.label}
                  </Link>
                ))}
                <button
                  onClick={() => {
                    handleSignOut();
                    setMobileNavOpen(false);
                  }}
                  className="mt-2 flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-sidebar-foreground/80 hover:bg-white/5 hover:text-sidebar-foreground"
                >
                  <LogOut className="size-4" strokeWidth={1.5} />
                  Sign out
                </button>
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Terminal */}
      <Terminal isOpen={terminalOpen} onClose={() => setTerminalOpen(false)} />
    </div>
  );
}

function labelForPath(p: string): string {
  if (p === "/") return "Overview";
  const parts = p.split("/").filter(Boolean);
  return parts.map((s) => s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())).join(" · ");
}
