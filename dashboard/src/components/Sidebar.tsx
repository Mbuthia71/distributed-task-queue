import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Rocket, GitBranch, Globe, Mail, MessageSquare,
  Users, CreditCard, Key, Settings, LogOut
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import SCLogo from './SCLogo'

const navItems = [
  { to: '/dashboard',   icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/deployments', icon: Rocket,           label: 'Deployments' },
  { to: '/pipelines',   icon: GitBranch,        label: 'Pipelines' },
  { to: '/domains',     icon: Globe,            label: 'Domains' },
  { to: '/email',       icon: Mail,             label: 'Email' },
  { to: '/sms',         icon: MessageSquare,    label: 'SMS' },
  { to: '/team',        icon: Users,            label: 'Team' },
  { to: '/billing',     icon: CreditCard,       label: 'Billing' },
  { to: '/api-keys',    icon: Key,              label: 'API Keys' },
  { to: '/settings',    icon: Settings,         label: 'Settings' },
]

export default function Sidebar() {
  const { user, org, logout } = useAuth()

  function handleLogout() {
    logout()
  }

  return (
    <aside className="fixed top-0 left-0 h-screen w-56 bg-canvas border-r border-border flex flex-col z-40">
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
                      ? 'bg-surface text-ink shadow-card'
                      : 'text-ink-tertiary hover:bg-surface/70 hover:text-ink'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-ink rounded-r-full" />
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
          <div className="w-7 h-7 bg-ink rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-surface text-[11px] font-black">{user?.email?.[0]?.toUpperCase()}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-ink text-xs font-semibold truncate">{user?.email}</p>
            <p className="text-ink-tertiary text-[11px] capitalize">{user?.role}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-ink-tertiary hover:bg-surface/70 hover:text-ink text-sm font-semibold transition-colors"
        >
          <LogOut className="w-4 h-4" strokeWidth={1.8} />
          Sign out
        </button>
      </div>
    </aside>
  )
}
