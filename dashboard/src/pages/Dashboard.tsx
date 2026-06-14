import { useState, useEffect, useRef } from 'react'
import {
  Activity, Zap, Rocket, Globe, Mail, Key, ExternalLink,
  CheckCircle2, AlertTriangle, GitBranch, RefreshCw,
  Users, Server, ArrowUpRight, Clock, BarChart3, MessageSquare,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useWebSocket } from '../hooks/useWebSocket'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import type { Job, UsageData, Deployment, CustomDomain } from '../types'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { Skeleton } from '../components/ui/Skeleton'

type StatColor = 'emerald' | 'blue' | 'violet' | 'rose' | 'amber' | 'orange'

const STAT_COLORS: Record<StatColor, { ring: string; glow: string }> = {
  emerald: { ring: 'bg-emerald-500/10 text-emerald-600', glow: 'from-emerald-500/10' },
  blue:    { ring: 'bg-sky-500/10 text-sky-600',         glow: 'from-sky-500/10' },
  violet:  { ring: 'bg-violet-500/10 text-violet-600',   glow: 'from-violet-500/10' },
  rose:    { ring: 'bg-rose-500/10 text-rose-600',       glow: 'from-rose-500/10' },
  amber:   { ring: 'bg-amber-500/10 text-amber-600',     glow: 'from-amber-500/10' },
  orange:  { ring: 'bg-orange-500/10 text-orange-600',   glow: 'from-orange-500/10' },
}

function fmtAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const s = Math.floor(diff / 1000)
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

function StatCard({ label, value, sub, trend, loading, icon, color = 'blue', to }: {
  label: string; value: string | number; sub?: string; trend?: string;
  loading?: boolean; icon?: React.ReactNode; color?: StatColor; to?: string
}) {
  if (loading) return (
    <div className="glass-clear rounded-card p-5">
      <Skeleton className="h-7 w-7 mb-4" rounded />
      <Skeleton className="h-8 w-16 mb-1.5" />
      <Skeleton className="h-3 w-20" />
    </div>
  )
  const c = STAT_COLORS[color]
  const inner = (
    <div className={`relative overflow-hidden glass-clear rounded-card p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-md group ${to ? 'cursor-pointer' : ''}`}>
      <div className={`absolute -top-6 -right-6 w-20 h-20 rounded-full bg-gradient-to-br ${c.glow} to-transparent blur-xl`} />
      <div className="relative flex items-start justify-between mb-3">
        {icon && <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${c.ring} flex-shrink-0`}>{icon}</span>}
        {trend && <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">{trend}</span>}
      </div>
      <p className="relative text-ink text-3xl font-black tracking-tight tabular-nums">{value}</p>
      <p className="relative text-ink-tertiary text-xs mt-1 font-medium">{label}</p>
      {sub && <p className="relative text-ink-disabled text-xs mt-0.5">{sub}</p>}
    </div>
  )
  return to ? <Link to={to}>{inner}</Link> : inner
}

function DeployRow({ d, refreshedAt }: { d: Deployment; refreshedAt: number }) {
  const isBuilding = d.status === 'building' || d.status === 'queued'
  const isLive = d.status === 'live'
  const isFailed = d.status === 'failed'
  const repo = d.repo?.split('/').pop() ?? d.name ?? d.slug
  const branch = (d as any).branch ?? 'main'
  const commit = (d as any).commit_sha?.slice(0, 7)
  const updatedAt = (d as any).updated_at || (d as any).created_at
  return (
    <div className="flex items-center gap-3 px-5 py-3.5 hover:bg-canvas/50 transition-colors group">
      <div className="relative flex-shrink-0">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
          isLive ? 'bg-emerald-500/10' : isBuilding ? 'bg-orange-500/10' : isFailed ? 'bg-rose-500/10' : 'bg-canvas'
        }`}>
          <Rocket className={`w-4 h-4 ${isLive ? 'text-emerald-500' : isBuilding ? 'text-orange-400' : isFailed ? 'text-rose-500' : 'text-ink-tertiary'}`} />
        </div>
        {isBuilding && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-orange-400 rounded-full animate-pulse border-2 border-surface" />}
        {isLive && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-surface" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-ink text-sm font-bold truncate">{repo}</p>
          {commit && <span className="text-ink-tertiary text-xs font-mono bg-canvas px-1.5 py-0.5 rounded hidden sm:block">{commit}</span>}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <GitBranch className="w-3 h-3 text-ink-disabled" />
          <span className="text-ink-tertiary text-xs font-mono">{branch}</span>
          {updatedAt && <><span className="text-ink-disabled text-xs">·</span><span className="text-ink-disabled text-xs">{fmtAgo(updatedAt)}</span></>}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <Badge variant={isLive ? 'active' : isBuilding ? 'building' : isFailed ? 'failed' : 'pending'} className="hidden sm:flex">
          {isBuilding ? 'deploying' : d.status}
        </Badge>
        {d.url && (
          <a href={`https://${d.url}`} target="_blank" rel="noopener noreferrer"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-ink-disabled hover:text-accent hover:bg-accent/10 transition-colors opacity-0 group-hover:opacity-100"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user, org } = useAuth()
  const { events, connected } = useWebSocket()
  const { toast } = useToast()
  const [jobs, setJobs] = useState<Job[]>([])
  const [deployments, setDeployments] = useState<Deployment[]>([])
  const [domains, setDomains] = useState<CustomDomain[]>([])
  const [usage, setUsage] = useState<UsageData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshedAt, setRefreshedAt] = useState(Date.now())
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchData = async (silent = false) => {
    if (silent) setRefreshing(true)
    try {
      const [j, u, d, doms] = await Promise.all([
        api.listJobs(), api.usage(), api.listDeployments(), api.listDomains(),
      ])
      setJobs(j ?? [])
      setUsage(u)
      setDeployments(d ?? [])
      setDomains(doms ?? [])
      setRefreshedAt(Date.now())
    } catch (err: any) {
      if (!silent) toast(err?.message || 'Failed to load dashboard', 'error')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchData()
    intervalRef.current = setInterval(() => fetchData(true), 10_000)
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [])

  const liveDeployments = deployments.filter(d => d.status === 'live')
  const buildingDeployments = deployments.filter(d => d.status === 'building' || d.status === 'queued')
  const failed = jobs.filter(j => j.status === 'failed').length
  const active = jobs.filter(j => j.status === 'processing' || j.status === 'pending').length
  const emailLimit = (usage as any)?.email_limit ?? 1000
  const emailUsedPct = Math.min(100, Math.round(((usage?.emails_sent ?? 0) / emailLimit) * 100))

  const sortedDeployments = [...deployments].sort((a, b) => {
    const ta = new Date((a as any).updated_at || (a as any).created_at || 0).getTime()
    const tb = new Date((b as any).updated_at || (b as any).created_at || 0).getTime()
    return tb - ta
  })

  return (
    <div className="max-w-6xl space-y-6 sm:space-y-8">
      {/* ── Header ── */}
      <div className="flex items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Dashboard</h1>
          <p className="text-ink-tertiary text-xs sm:text-sm mt-1">
            {org?.name} · Welcome back, <span className="font-semibold text-ink">{user?.email?.split('@')[0]}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-full border ${
            connected
              ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
              : 'bg-surface text-ink-tertiary border-border'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-500 animate-pulse' : 'bg-ink-disabled'}`} />
            {connected ? 'Live' : 'Offline'}
          </span>
          <Button
            variant="ghost" size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />}
            onClick={() => fetchData(true)}
          />
          <Link to="/deployments">
            <Button variant="primary" size="sm" icon={<Rocket className="w-3.5 h-3.5" />}>
              <span className="hidden sm:inline">New deployment</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* ── Stats grid ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="Live" value={liveDeployments.length} sub="deployments" loading={loading} color="emerald"
          icon={<Rocket className="w-4 h-4" />} to="/deployments" />
        <StatCard label="Deploying" value={buildingDeployments.length} sub="in progress" loading={loading} color="orange"
          icon={<Zap className="w-4 h-4" />} to="/deployments" />
        <StatCard label="DNS Zones" value={domains.length} sub="custom domains" loading={loading} color="blue"
          icon={<Globe className="w-4 h-4" />} to="/domains" />
        <StatCard label="Emails" value={usage?.emails_sent ?? 0} sub={`of ${emailLimit} this month`} loading={loading} color="violet"
          icon={<Mail className="w-4 h-4" />} to="/email" />
        <StatCard label="Queue" value={active} sub="active jobs" loading={loading} color="amber"
          icon={<Server className="w-4 h-4" />} />
        <StatCard label="Failed" value={failed} sub="needs attention" loading={loading} color="rose"
          icon={<AlertTriangle className="w-4 h-4" />} to="/deployments" />
      </div>

      {/* ── Main content ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left: Deployments activity feed */}
        <div className="lg:col-span-2 glass-clear rounded-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
            <div className="flex items-center gap-2">
              <h2 className="text-ink font-black text-base">Deployments</h2>
              {buildingDeployments.length > 0 && (
                <span className="text-xs bg-orange-500/10 text-orange-500 font-bold px-2 py-0.5 rounded-full animate-pulse">
                  {buildingDeployments.length} deploying
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-ink-disabled text-xs hidden sm:block">
                <Clock className="w-3 h-3 inline mr-1" />
                Updated {fmtAgo(new Date(refreshedAt).toISOString())}
              </span>
              <Link to="/deployments" className="text-xs text-accent hover:text-accent/80 font-bold flex items-center gap-1">
                View all <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="divide-y divide-border">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-5 py-4">
                  <Skeleton className="w-9 h-9 flex-shrink-0" rounded />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-1/3" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                  <Skeleton className="h-6 w-20" />
                </div>
              ))}
            </div>
          ) : sortedDeployments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center px-6">
              <div className="w-14 h-14 bg-canvas rounded-2xl flex items-center justify-center mb-4 border border-border">
                <Rocket className="w-6 h-6 text-ink-disabled" />
              </div>
              <p className="text-ink font-black text-base mb-1">No deployments yet</p>
              <p className="text-ink-tertiary text-sm mb-5">Connect a GitHub repo to deploy your first project.</p>
              <Link to="/deployments">
                <Button variant="primary" icon={<Rocket className="w-3.5 h-3.5" />}>Deploy from GitHub</Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {sortedDeployments.slice(0, 10).map(d => (
                <DeployRow key={d.id} d={d} refreshedAt={refreshedAt} />
              ))}
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-5">

          {/* Plan & Usage */}
          <div className="glass-clear rounded-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-ink font-black text-sm">Plan & Usage</h2>
              <Link to="/billing" className="text-xs text-accent font-bold hover:underline">Upgrade →</Link>
            </div>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-ink-secondary font-semibold">Emails</span>
                  <span className="text-ink-tertiary tabular-nums">{usage?.emails_sent ?? 0} / {emailLimit}</span>
                </div>
                <div className="h-1.5 bg-canvas rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${emailUsedPct > 80 ? 'bg-rose-500' : emailUsedPct > 60 ? 'bg-amber-500' : 'bg-accent'}`}
                    style={{ width: `${emailUsedPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-ink-secondary font-semibold">Deployments</span>
                  <span className="text-ink-tertiary tabular-nums">{deployments.length}</span>
                </div>
                <div className="h-1.5 bg-canvas rounded-full overflow-hidden">
                  <div className="h-full bg-accent rounded-full" style={{ width: `${Math.min(100, (deployments.length / 10) * 100)}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-ink-secondary font-semibold">DNS Zones</span>
                  <span className="text-ink-tertiary tabular-nums">{domains.length}</span>
                </div>
                <div className="h-1.5 bg-canvas rounded-full overflow-hidden">
                  <div className="h-full bg-violet-500 rounded-full" style={{ width: `${Math.min(100, (domains.length / 5) * 100)}%` }} />
                </div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-border/50 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-accent/10 flex items-center justify-center">
                  <CheckCircle2 className="w-3 h-3 text-accent" />
                </span>
                <span className="text-xs font-bold text-ink capitalize">{(usage as any)?.plan ?? 'Free'} plan</span>
              </div>
              <span className="text-xs text-ink-tertiary">Active</span>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="glass-clear rounded-card p-5">
            <h2 className="text-ink font-black text-sm mb-3">Quick Actions</h2>
            <div className="space-y-1.5">
              {[
                { to: '/deployments', icon: Rocket,       label: 'Deploy from GitHub',  sub: 'Connect a repo' },
                { to: '/domains',     icon: Globe,         label: 'Add a domain',         sub: 'DNS + SSL' },
                { to: '/email',       icon: Mail,          label: 'Send email campaign',  sub: 'Transactional' },
                { to: '/sms',         icon: MessageSquare, label: 'Send SMS',             sub: 'Africa\'s Talking' },
                { to: '/api-keys',    icon: Key,           label: 'Create API key',       sub: 'Full or scoped' },
                { to: '/team',        icon: Users,         label: 'Invite team member',   sub: 'Roles & access' },
                { to: '/monitoring',  icon: BarChart3,     label: 'View metrics',         sub: 'CPU, memory, RPS' },
              ].map(({ to, icon: Icon, label, sub }) => (
                <Link key={to} to={to}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-accent/8 transition-all duration-150 group"
                >
                  <div className="w-7 h-7 bg-canvas rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-accent/10 transition-colors">
                    <Icon className="w-3.5 h-3.5 text-ink-tertiary group-hover:text-accent transition-colors" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-ink group-hover:text-accent transition-colors leading-tight">{label}</p>
                    <p className="text-xs text-ink-disabled">{sub}</p>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-ink-disabled opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                </Link>
              ))}
            </div>
          </div>

          {/* Live Activity Feed */}
          {events.length > 0 && (
            <div className="relative glass-clear rounded-card p-5 overflow-hidden">
              <div className="absolute top-0 left-0 w-0.5 h-full bg-gradient-to-b from-accent via-accent/30 to-transparent" />
              <div className="flex items-center gap-2 mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                <h2 className="text-ink font-black text-sm">Live Activity</h2>
              </div>
              <div className="space-y-1 font-mono text-xs max-h-40 overflow-y-auto">
                {events.slice(0, 15).map((ev, i) => (
                  <div key={i} className="flex items-start gap-2 py-1">
                    <span className="text-ink-disabled flex-shrink-0 tabular-nums">{new Date(ev._ts).toLocaleTimeString()}</span>
                    <span className={`truncate ${
                      ev.status === 'failed' ? 'text-rose-500' :
                      ev.status === 'completed' ? 'text-emerald-500' : 'text-ink-secondary'
                    }`}>{ev.type}{ev.status ? ` → ${ev.status}` : ''}</span>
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
