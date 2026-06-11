import { useState, useEffect } from 'react'
import { Activity, Zap, MoreHorizontal, Rocket, Globe, Mail, Key, ExternalLink, CheckCircle2, AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useWebSocket } from '../hooks/useWebSocket'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import type { Job, UsageData, Deployment } from '../types'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import DropdownMenu from '../components/ui/DropdownMenu'
import { Skeleton } from '../components/ui/Skeleton'

type StatColor = 'emerald' | 'blue' | 'violet' | 'rose' | 'amber'

const STAT_COLORS: Record<StatColor, { ring: string; icon: string; glow: string }> = {
  emerald: { ring: 'bg-emerald-500/10 text-emerald-600', icon: 'text-emerald-500', glow: 'from-emerald-500/10' },
  blue:    { ring: 'bg-sky-500/10 text-sky-600',         icon: 'text-sky-500',     glow: 'from-sky-500/10' },
  violet:  { ring: 'bg-violet-500/10 text-violet-600',   icon: 'text-violet-500',  glow: 'from-violet-500/10' },
  rose:    { ring: 'bg-rose-500/10 text-rose-600',       icon: 'text-rose-500',    glow: 'from-rose-500/10' },
  amber:   { ring: 'bg-amber-500/10 text-amber-600',     icon: 'text-amber-500',   glow: 'from-amber-500/10' },
}

function StatCard({ label, value, sub, loading, icon, color = 'blue' }: { label: string; value: string | number; sub?: string; loading?: boolean; icon?: React.ReactNode; color?: StatColor }) {
  if (loading) return (
    <div className="bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border p-6">
      <Skeleton className="h-8 w-8 mb-4" rounded />
      <Skeleton className="h-8 w-16 mb-2" />
      <Skeleton className="h-3 w-20" />
    </div>
  )
  const c = STAT_COLORS[color]
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border p-6 hover:shadow-xl hover:border-accent/30 transition-all duration-300 hover-lift`}>
      <div className={`absolute -top-8 -right-8 w-24 h-24 rounded-full bg-gradient-to-br ${c.glow} to-transparent blur-xl`} />
      <div className="relative flex items-center justify-between mb-3">
        <p className="text-ink-tertiary text-xs font-semibold uppercase tracking-wider">{label}</p>
        {icon && <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${c.ring}`}>{icon}</span>}
      </div>
      <p className="relative text-ink text-3xl font-black tracking-tight">{value}</p>
      {sub && <p className="relative text-ink-tertiary text-xs mt-1.5">{sub}</p>}
    </div>
  )
}

const statusVariant: Record<string, 'active' | 'failed' | 'pending' | 'building' | 'inactive'> = {
  done: 'active',
  failed: 'failed',
  processing: 'building',
  pending: 'pending',
}

export default function Dashboard() {
  const { user, org } = useAuth()
  const { events, connected } = useWebSocket()
  const { toast } = useToast()
  const [jobs, setJobs] = useState<Job[]>([])
  const [deployments, setDeployments] = useState<Deployment[]>([])
  const [usage, setUsage] = useState<UsageData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.listJobs(), api.usage(), api.listDeployments()])
      .then(([j, u, d]) => { setJobs(j ?? []); setUsage(u); setDeployments(d ?? []) })
      .catch((err: any) => {
        const msg = typeof err === 'string' ? err : err?.message || 'Failed to load dashboard data'
        toast(msg, 'error')
      })
      .finally(() => setLoading(false))
  }, [])

  const completed = jobs.filter(j => j.status === 'done').length
  const failed = jobs.filter(j => j.status === 'failed').length
  const active = jobs.filter(j => j.status === 'processing' || j.status === 'pending').length

  return (
    <div className="max-w-5xl">
      {/* Header */}
      <div className="mb-6 sm:mb-8">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Dashboard</h1>
            <p className="text-ink-tertiary text-xs sm:text-sm mt-1">
              {org?.name} · Welcome back, {user?.email?.split('@')[0]}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-full ${
              connected ? 'bg-accent-bg text-accent' : 'bg-surface text-ink-tertiary border border-border'
            }`}>
              <Activity className="w-3 h-3" />
              <span className="hidden sm:inline">{connected ? 'Live' : 'Offline'}</span>
            </span>
            <Button variant="primary" size="sm" icon={<Rocket className="w-3.5 h-3.5" />} onClick={() => {}}>
              <span className="hidden sm:inline">New deployment</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <StatCard label="Live Deployments" value={deployments.filter(d => d.status === 'live').length} sub="running now" loading={loading} color="emerald" icon={<Rocket className="w-4 h-4" />} />
        <StatCard label="Active Jobs" value={active} sub="in queue" loading={loading} color="blue" icon={<Zap className="w-4 h-4" />} />
        <StatCard label="Completed" value={completed} sub="all time" loading={loading} color="violet" icon={<CheckCircle2 className="w-4 h-4" />} />
        <StatCard label="Failed" value={failed} sub="needs attention" loading={loading} color="rose" icon={<AlertTriangle className="w-4 h-4" />} />
        <StatCard label="Emails sent" value={usage?.emails_sent ?? 0} sub="this month" loading={loading} color="amber" icon={<Mail className="w-4 h-4" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent jobs */}
        <div className="lg:col-span-2 bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border overflow-hidden">
          <div className="flex items-center justify-between px-6 py-5 border-b border-border/50 bg-gradient-to-r from-transparent to-accent/5">
            <h2 className="text-ink font-bold text-base">Recent Jobs</h2>
            <Link to="/deployments" className="text-xs text-accent hover:text-accent/80 font-semibold transition-colors">View all →</Link>
          </div>

          {loading ? (
            <div className="divide-y divide-border">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-5 py-4">
                  <Skeleton className="w-8 h-8 flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-1/3" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                  <Skeleton className="h-6 w-16" />
                </div>
              ))}
            </div>
          ) : jobs.length === 0 && deployments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-12 h-12 bg-canvas rounded-xl flex items-center justify-center mb-3">
                <Rocket className="w-5 h-5 text-ink-disabled" />
              </div>
              <p className="text-ink-secondary font-semibold text-sm">Nothing yet</p>
              <p className="text-ink-tertiary text-xs mt-1">Deploy a project to get started</p>
            </div>
          ) : jobs.length === 0 ? (
            <div className="divide-y divide-border">
              {deployments.slice(0, 8).map(d => (
                <div key={d.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-canvas/50 transition-colors">
                  <div className="w-8 h-8 bg-canvas rounded-lg flex items-center justify-center flex-shrink-0">
                    <Rocket className="w-3.5 h-3.5 text-ink-tertiary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-ink text-sm font-semibold truncate">{d.name || d.repo}</p>
                    <p className="text-ink-tertiary text-xs font-mono">{d.url || d.slug}</p>
                  </div>
                  <Badge variant={d.status === 'live' ? 'active' : d.status === 'failed' ? 'failed' : d.status === 'building' ? 'building' : 'pending'}>
                    {d.status}
                  </Badge>
                  {d.url && (
                    <a href={d.url} target="_blank" rel="noopener" className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary hover:text-ink transition-colors">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {jobs.slice(0, 8).map(j => (
                <div key={j.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-canvas/50 transition-colors">
                  <div className="w-8 h-8 bg-canvas rounded-lg flex items-center justify-center flex-shrink-0">
                    <Zap className="w-3.5 h-3.5 text-ink-tertiary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-ink text-sm font-semibold truncate">{j.type}</p>
                    <p className="text-ink-tertiary text-xs">{new Date(j.created_at).toLocaleString()}</p>
                  </div>
                  <Badge variant={statusVariant[j.status] ?? 'neutral'}>{j.status}</Badge>
                  <DropdownMenu
                    trigger={<button className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary hover:text-ink transition-colors"><MoreHorizontal className="w-4 h-4" /></button>}
                    items={[
                      { label: 'View logs', onClick: () => {} },
                      { label: 'Retry', onClick: () => {} },
                      { separator: true },
                      { label: 'Delete', variant: 'danger', onClick: () => {} },
                    ]}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Quick actions */}
          <div className="bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border p-6 overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-accent/5 rounded-full -mr-16 -mt-16" />
            <h2 className="text-ink font-bold text-base mb-4 relative z-10">Quick Actions</h2>
            <div className="space-y-2 relative z-10">
              {[
                { to: '/deployments', icon: Rocket, label: 'Deploy from GitHub' },
                { to: '/domains',     icon: Globe,  label: 'Add a domain' },
                { to: '/email',       icon: Mail,   label: 'Send an email' },
                { to: '/api-keys',    icon: Key,    label: 'Create API key' },
              ].map(({ to, icon: Icon, label }) => (
                <Link key={to} to={to}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-accent/10 hover:border hover:border-accent/30 transition-all duration-200 group"
                >
                  <div className="w-8 h-8 bg-gradient-to-br from-accent/20 to-accent/10 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:from-accent/30 group-hover:to-accent/20 transition-all">
                    <Icon className="w-4 h-4 text-accent" />
                  </div>
                  <span className="text-sm font-semibold text-ink group-hover:text-accent transition-colors">{label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Live feed */}
          {events.length > 0 && (
            <div className="bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border p-6 overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-accent to-transparent" />
              <div className="flex items-center gap-2 mb-4">
                <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                <h2 className="text-ink font-bold text-base">Live Activity</h2>
              </div>
              <div className="space-y-2 font-mono text-xs max-h-48 overflow-y-auto">
                {events.slice(0, 20).map((ev, i) => (
                  <div key={i} className="flex items-start gap-2 px-3 py-2 rounded hover:bg-accent/5 transition-colors">
                    <span className="text-ink-tertiary flex-shrink-0">{new Date(ev._ts).toLocaleTimeString()}</span>
                    <span className={`${
                      ev.status === 'failed' ? 'text-danger' :
                      ev.status === 'completed' ? 'text-accent' : 'text-ink-secondary'
                    }`}>[{ev.type}]{ev.status ? ` → ${ev.status}` : ''}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
