import { Link } from "@tanstack/react-router";
import {
  LayoutDashboard, Rocket, Globe, Mail, MessageSquare,
  Users, CreditCard, Key, Settings, LogOut
} from "lucide-react";

const navItems = [
  { to: '/',              icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/deployments',   icon: Rocket,          label: 'Deployments' },
  { to: '/domains',       icon: Globe,           label: 'Domains' },
  { to: '/billing',       icon: CreditCard,      label: 'Billing' },
  { to: '/team',          icon: Users,           label: 'Team' },
  { to: '/api-keys',      icon: Key,             label: 'API Keys' },
  { to: '/settings',      icon: Settings,        label: 'Settings' },
];

export default function Sidebar() {
  return (
    <aside className="hidden md:flex fixed top-0 left-0 h-screen w-56 bg-white/30 backdrop-blur-2xl border-r border-white/50 flex-col z-40">
      <div className="px-4 py-4 border-b border-border flex items-center gap-3">
        <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-lg flex items-center justify-center flex-shrink-0">
          <span className="text-white text-sm font-black">SC</span>
        </div>
        <div className="min-w-0">
          <p className="text-ink font-black text-[13px] leading-tight">Savannah Cloud</p>
        </div>
      </div>

      <nav className="flex-1 px-2.5 py-3 overflow-y-auto">
        <ul className="space-y-0.5">
          {navItems.map(({ to, icon: Icon, label }) => (
            <li key={to}>
              <Link
                to={to}
                className="relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition-all duration-150 text-ink-secondary hover:bg-white/45 hover:text-ink"
                activeProps={{ className: "bg-white/80 text-ink shadow-card" }}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-blue-500 rounded-r-full" />
                    )}
                    <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                    {label}
                  </>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="px-2.5 py-3 border-t border-border space-y-0.5">
        <button
          onClick={() => window.location.href = '/auth'}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-ink-secondary hover:bg-white/45 hover:text-ink text-sm font-semibold transition-colors"
        >
          <LogOut className="w-4 h-4" strokeWidth={1.8} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
