import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Rocket, GitBranch, Globe, Mail, MessageSquare,
  Users, CreditCard, Key, Settings, LogOut, MoreHorizontal, Server, Terminal, Headset, Activity, Zap
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import SCLogo from './SCLogo'

const navItems = [
  { to: '/dashboard',      icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/deployments',    icon: Rocket,           label: 'Deployments' },
  { to: '/pipelines',      icon: GitBranch,        label: 'Pipelines' },
  { to: '/workflows',      icon: Zap,              label: 'Workflows' },
  { to: '/domains',        icon: Globe,            label: 'Domains' },
  { to: '/infrastructure', icon: Server,           label: 'Infrastructure' },
  { to: '/monitoring',     icon: Activity,         label: 'Monitoring' },
  { to: '/console',        icon: Terminal,         label: 'Console' },
  { to: '/email',          icon: Mail,             label: 'Email' },
  { to: '/sms',            icon: MessageSquare,    label: 'SMS' },
  { to: '/support',        icon: Headset,          label: 'Support' },
  { to: '/team',           icon: Users,            label: 'Team' },
  { to: '/billing',        icon: CreditCard,       label: 'Billing' },
  { to: '/api-keys',       icon: Key,              label: 'API Keys' },
  { to: '/settings',       icon: Settings,         label: 'Settings' },
]

// First 4 items always visible in bottom nav, rest behind "More"
const bottomPrimary = navItems.slice(0, 4)

export default function Sidebar() {
  const { user, org, logout } = useAuth()

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside className="hidden md:flex fixed top-0 left-0 h-screen w-56 bg-white/30 backdrop-blur-2xl border-r border-white/50 flex-col z-40">
        {/* Logo */}
        <div className="px-4 py-4 border-b border-border flex items-center gap-3">
          <SCLogo size={36} className="flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-ink font-black text-[13px] leading-tight truncate">{org?.name ?? 'Savannah Cloud'}</p>
            {org?.slug && <p className="text-ink-tertiary text-[11px] font-medium truncate">{org.slug}</p>}
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2.5 py-3 overflow-y-auto">
          <ul className="space-y-0.5">
            {navItems.map(({ to, icon: Icon, label }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    `relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition-all duration-150 ${
                      isActive
                        ? 'bg-white/80 text-ink shadow-card'
                        : 'text-ink-secondary hover:bg-white/45 hover:text-ink'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-accent rounded-r-full" />
                      )}
                      <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                      {label}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* User */}
        <div className="px-2.5 py-3 border-t border-border space-y-0.5">
          <div className="flex items-center gap-2.5 px-3 py-2">
            <div className="w-7 h-7 bg-gradient-to-br from-accent to-orange-500 rounded-full flex items-center justify-center flex-shrink-0 shadow-card">
              <span className="text-white text-[11px] font-black">{user?.email?.[0]?.toUpperCase()}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-ink text-xs font-semibold truncate">{user?.email}</p>
              <p className="text-ink-tertiary text-[11px] capitalize">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-ink-secondary hover:bg-white/45 hover:text-ink text-sm font-semibold transition-colors"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.8} />
            Sign out
          </button>
        </div>
      </aside>

      {/* ── Mobile top bar ── */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-white/40 backdrop-blur-2xl border-b border-white/50 flex items-center justify-between px-4 z-40">
        <div className="flex items-center gap-2.5">
          <SCLogo size={28} className="flex-shrink-0" />
          <p className="text-ink font-black text-sm truncate">{org?.name ?? 'Savannah Cloud'}</p>
        </div>
        <div className="w-7 h-7 bg-gradient-to-br from-accent to-orange-500 rounded-full flex items-center justify-center">
          <span className="text-white text-[10px] font-black">{user?.email?.[0]?.toUpperCase()}</span>
        </div>
      </header>

      {/* ── Mobile top-bar spacer ── */}
      <div className="md:hidden h-14" />

      {/* ── Mobile bottom nav ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/40 backdrop-blur-2xl border-t border-white/50 z-40 flex">
        {bottomPrimary.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition-colors ${
                isActive ? 'text-ink' : 'text-ink-disabled'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.6} />
                <span className="text-[10px] font-semibold">{label}</span>
              </>
            )}
          </NavLink>
        ))}
        {/* More menu */}
        <MobileMoreMenu items={navItems.slice(4)} onLogout={logout} />
      </nav>
    </>
  )
}

function MobileMoreMenu({ items, onLogout }: { items: typeof navItems; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex-1 flex flex-col items-center justify-center py-2 gap-0.5 text-ink-disabled"
      >
        <MoreHorizontal className="w-5 h-5" strokeWidth={1.6} />
        <span className="text-[10px] font-semibold">More</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed bottom-16 right-2 z-50 w-52 glass-frosted rounded-card py-1 animate-scale-in">
            {items.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 text-sm font-semibold transition-colors ${
                    isActive ? 'text-ink bg-white/60' : 'text-ink-secondary hover:bg-white/40 hover:text-ink'
                  }`
                }
              >
                <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={1.8} />
                {label}
              </NavLink>
            ))}
            <div className="my-1 h-px bg-border mx-2" />
            <button
              onClick={() => { setOpen(false); onLogout() }}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-danger hover:bg-[#FEE2E2] transition-colors"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.8} />
              Sign out
            </button>
          </div>
        </>
      )}
    </>
  )
}
