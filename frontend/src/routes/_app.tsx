import { createFileRoute, Outlet, Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { SiohiomaLoader } from "@/components/SiohiomaLoader";
import { GlobalSearch } from "@/components/GlobalSearch";
import { useAuth } from "@/lib/auth";
import {
  LayoutDashboard,
  Rocket,
  GitBranch,
  Workflow as WorkflowIcon,
  Globe,
  Server,
  Activity,
  KeyRound,
  CreditCard,
  Settings,
  Bell,
  LogOut,
  ChevronDown,
  Terminal,
} from "lucide-react";
import logoUrl from "@/assets/savannah-cloud-logo.png";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

const mainMenu = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/deployments", label: "Deployments", icon: Rocket },
  { to: "/pipelines", label: "Pipelines", icon: GitBranch },
  { to: "/workflows", label: "Workflows", icon: WorkflowIcon },
  { to: "/domains", label: "Domains", icon: Globe },
  { to: "/infrastructure", label: "Infrastructure", icon: Server },
  { to: "/monitoring", label: "Monitoring", icon: Activity },
] as const;

const otherMenu = [
  { to: "/console", label: "Console", icon: Terminal },
  { to: "/api-keys", label: "API Keys", icon: KeyRound },
  { to: "/billing", label: "Billing", icon: CreditCard },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function NavItem({
  to,
  label,
  icon: Icon,
  exact,
}: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: !!exact }}
      className="group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-all hover:text-sidebar-accent-foreground hover:shadow-[-4px_-4px_10px_var(--neu-light),4px_4px_10px_var(--neu-dark)] data-[status=active]:bg-primary data-[status=active]:text-primary-foreground data-[status=active]:shadow-[-5px_-5px_12px_var(--neu-light),6px_6px_14px_var(--neu-dark)]"
    >
      <Icon className="size-4" />
      <span>{label}</span>
    </Link>
  );
}


function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { user, ready, signOut } = useAuth();
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setBooting(false), 1200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (ready && !user) navigate({ to: "/auth", replace: true });
  }, [ready, user, navigate]);

  if (!ready || !user) {
    return (
      <div className="fixed inset-0">
        <SiohiomaLoader surface="cream" label="Savannah Cloud · Developer Platform" />
      </div>
    );
  }


  return (
    <div className="flex min-h-screen bg-background">
      <AnimatePresence>
        {booting && (
          <motion.div
            key="boot"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[100]"
          >
            <SiohiomaLoader surface="cream" label="Savannah Cloud · Developer Platform" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col gap-1 bg-sidebar p-5 shadow-[8px_0_24px_-16px_var(--neu-dark)] lg:flex">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <img src={logoUrl} alt="Savannah Cloud" className="h-7 w-auto" />
          </Link>
          <button className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-sidebar-accent">
            <ChevronDown className="size-3.5" />
          </button>
        </div>

        <div className="label-eyebrow mb-2 px-3">Main Menu</div>
        <nav className="flex flex-col gap-0.5">
          {mainMenu.map((m) => (
            <NavItem key={m.to} {...m} />
          ))}
        </nav>

        <div className="my-5 h-px bg-border" />

        <div className="label-eyebrow mb-2 px-3">Others</div>
        <nav className="flex flex-col gap-0.5">
          {otherMenu.map((m) => (
            <NavItem key={m.to} {...m} />
          ))}
        </nav>

        <div className="mt-auto rounded-xl bg-muted/60 p-3 text-xs">
          <div className="font-medium text-foreground">Edge network</div>
          <div className="mt-1 flex items-center gap-1.5 text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" />
            Healthy · 99.98% uptime
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 bg-background/80 px-8 py-5 backdrop-blur">
          <div className="min-w-0">
            <div className="text-base font-bold text-foreground">
              Welcome back, {user.name.split(" ")[0]}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {user.org} · Ship faster on global edge infrastructure
            </div>
          </div>
          <div className="flex items-center gap-3">
            <GlobalSearch className="hidden w-80 md:block" />
            <button className="neu-soft neu-pressable relative grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground">
              <Bell className="size-4" />
              <span className="absolute right-3 top-3 size-1.5 rounded-full bg-danger" />
            </button>
            <div className="neu-soft flex items-center gap-3 rounded-full py-1.5 pl-1.5 pr-4">
              <div className="grid size-8 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                {user.initials}
              </div>
              <div className="hidden leading-tight sm:block">
                <div className="text-xs font-medium text-foreground">{user.name}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {user.role}
                </div>
              </div>
            </div>
            <button
              onClick={async () => {
                await signOut();
                navigate({ to: "/auth", replace: true });
              }}
              className="neu-soft neu-pressable inline-flex h-11 items-center gap-2 rounded-full px-4 text-xs font-medium text-foreground"
            >
              <LogOut className="size-4" /> <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </header>

        <div className="px-8 md:hidden">
          <GlobalSearch className="w-full" placeholder="Search…" />
        </div>


        <main className="flex-1 px-8 py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
