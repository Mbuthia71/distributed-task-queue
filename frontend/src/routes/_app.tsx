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
  Menu,
} from "lucide-react";
import logoUrl from "@/assets/savannah-cloud-logo.png";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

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
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={false} tooltip={label}>
        <Link to={to} activeOptions={{ exact: !!exact }}>
          <Icon className="size-4" />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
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
    <SidebarProvider defaultOpen={true}>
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
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <Link to="/" className="flex items-center gap-2.5">
              <img src={logoUrl} alt="Savannah Cloud" className="h-7 w-auto" />
            </Link>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Main Menu</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {mainMenu.map((m) => (
                    <NavItem key={m.to} {...m} />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Others</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {otherMenu.map((m) => (
                    <NavItem key={m.to} {...m} />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter>
            <div className="rounded-xl bg-muted/60 p-3 text-xs">
              <div className="font-medium text-foreground">Edge network</div>
              <div className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                <span className="size-1.5 rounded-full bg-success" />
                Healthy · 99.98% uptime
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main */}
        <SidebarInset>
          <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 bg-background/80 px-4 md:px-8 py-5 backdrop-blur">
            <div className="flex items-center gap-4">
              <SidebarTrigger className="md:hidden" />
              <div className="min-w-0">
                <div className="text-base font-bold text-foreground">
                  Welcome back, {user.name.split(" ")[0]}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {user.org} · Ship faster on global edge infrastructure
                </div>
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

          <div className="px-4 md:hidden">
            <GlobalSearch className="w-full" placeholder="Search…" />
          </div>

          <main className="flex-1 px-4 md:px-8 py-8">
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
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
