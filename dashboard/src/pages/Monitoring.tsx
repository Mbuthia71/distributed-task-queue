import { useState, useEffect, useRef } from 'react'
import {
  Activity, CheckCircle2, XCircle, Mail, Zap, HardDrive, Radio, Loader2,
} from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts'
import { api } from '../lib/api'
import { useWebSocket } from '../hooks/useWebSocket'
import type { UsageData, Job } from '../types'

interface Sample { t: string; jobs: number; api: number }

const POLL_MS = 5000
const MAX_SAMPLES = 60

export default function Monitoring() {
  const { events, connected } = useWebSocket()
  const [usage, setUsage] = useState<UsageData | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [series, setSeries] = useState<Sample[]>([])
  const [loading, setLoading] = useState(true)
  const lastRef = useRef<{ jobs: number; api: number } | null>(null)

  useEffect(() => {
    let active = true
    async function tick() {
      try {
        const [u, j] = await Promise.all([api.usage(), api.listJobs()])
        if (!active) return
        setUsage(u)
        setJobs(Array.isArray(j) ? j : [])
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        const prev = lastRef.current
        const jobsDelta = prev ? Math.max(0, u.jobs_total - prev.jobs) : 0
        const apiDelta = prev ? Math.max(0, u.api_calls - prev.api) : 0
        lastRef.current = { jobs: u.jobs_total, api: u.api_calls }
        setSeries(s => [...s, { t: now, jobs: jobsDelta, api: apiDelta }].slice(-MAX_SAMPLES))
      } catch {
        /* keep previous values on transient error */
      } finally {
        if (active) setLoading(false)
      }
    }
    tick()
    const id = setInterval(tick, POLL_MS)
    return () => { active = false; clearInterval(id) }
  }, [])

  const completed = usage?.jobs_completed ?? 0
  const failed = usage?.jobs_failed ?? 0
  const total = usage?.jobs_total ?? 0
  const successRate = total > 0 ? Math.round((completed / total) * 100) : 100

  const statusCounts = jobs.reduce<Record<string, number>>((acc, j) => {
    acc[j.status] = (acc[j.status] || 0) + 1
    return acc
  }, {})

  return (
    <div className="max-w-6xl">
      <div className="flex items-start justify-between gap-3 mb-6 sm:mb-8">
        <div>
          <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Monitoring</h1>
          <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Real-time metrics & event stream for your account</p>
        </div>
        <span className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold flex-shrink-0 ${
          connected ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'
        }`}>
          <Radio className={`w-3.5 h-3.5 ${connected ? 'animate-pulse' : ''}`} />
          {connected ? 'Live' : 'Reconnecting…'}
        </span>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Metric icon={<Activity className="w-4 h-4" />} label="Total jobs" value={total} loading={loading} />
        <Metric icon={<CheckCircle2 className="w-4 h-4" />} label="Completed" value={completed} loading={loading} tone="ok" />
        <Metric icon={<XCircle className="w-4 h-4" />} label="Failed" value={failed} loading={loading} tone={failed > 0 ? 'bad' : undefined} />
        <Metric icon={<Zap className="w-4 h-4" />} label="API calls" value={usage?.api_calls ?? 0} loading={loading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
        {/* Throughput chart */}
        <div className="lg:col-span-2 bg-gradient-to-br from-surface-raised to-surface rounded-xl border border-border shadow-md p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-ink font-bold text-sm">Throughput (per {POLL_MS / 1000}s)</h2>
            <span className="text-ink-tertiary text-xs">Sampled live · last {MAX_SAMPLES} points</span>
          </div>
          {series.length < 2 ? (
            <div className="h-56 flex flex-col items-center justify-center text-ink-tertiary text-sm gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              Collecting live samples…
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gJobs" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gApi" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
                  <XAxis dataKey="t" tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={40} />
                  <YAxis tick={{ fontSize: 10 }} allowDecimals={false} width={32} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Area type="monotone" dataKey="api" name="API calls" stroke="#3b82f6" strokeWidth={2} fill="url(#gApi)" />
                  <Area type="monotone" dataKey="jobs" name="Jobs" stroke="#f97316" strokeWidth={2} fill="url(#gJobs)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Success + breakdown */}
        <div className="space-y-4">
          <div className="bg-gradient-to-br from-surface-raised to-surface rounded-xl border border-border shadow-md p-5">
            <h2 className="text-ink font-bold text-sm mb-3">Success rate</h2>
            <div className="flex items-end gap-2">
              <span className="text-ink text-4xl font-black tracking-tight">{successRate}%</span>
              <span className="text-ink-tertiary text-xs mb-1.5">{completed}/{total} jobs</span>
            </div>
            <div className="mt-3 h-2 rounded-full bg-border overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${successRate}%` }} />
            </div>
          </div>

          <div className="bg-gradient-to-br from-surface-raised to-surface rounded-xl border border-border shadow-md p-5">
            <h2 className="text-ink font-bold text-sm mb-3">Job status</h2>
            <div className="space-y-2 text-sm">
              {(['pending', 'processing', 'done', 'failed'] as const).map(s => (
                <div key={s} className="flex items-center justify-between">
                  <span className="capitalize text-ink-secondary">{s}</span>
                  <span className="text-ink font-semibold tabular-nums">{statusCounts[s] || 0}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Secondary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        <Metric icon={<Mail className="w-4 h-4" />} label="Emails sent" value={usage?.emails_sent ?? 0} loading={loading} />
        <Metric icon={<HardDrive className="w-4 h-4" />} label="Storage" value={formatBytes(usage?.storage_bytes ?? 0)} loading={loading} />
        <Metric icon={<Activity className="w-4 h-4" />} label="Recent events" value={events.length} loading={loading} />
      </div>

      {/* Live event stream */}
      <div className="flex items-center gap-2 mb-3">
        <Radio className="w-4 h-4 text-accent" />
        <h2 className="text-ink font-bold text-base">Live event stream</h2>
      </div>
      <div className="bg-[#0c0f14] rounded-xl border border-border shadow-md font-mono text-[12px] h-72 overflow-y-auto p-4">
        {events.length === 0 ? (
          <p className="text-slate-500">Waiting for events… trigger a deployment or job to see live activity.</p>
        ) : events.map((e, i) => (
          <div key={i} className="flex gap-3 py-0.5">
            <span className="text-slate-600 flex-shrink-0">{new Date(e._ts).toLocaleTimeString()}</span>
            <span className={`flex-shrink-0 ${e.status === 'failed' ? 'text-rose-400' : e.status === 'done' || e.status === 'live' ? 'text-emerald-400' : 'text-sky-400'}`}>
              {e.type}{e.status ? `:${e.status}` : ''}
            </span>
            <span className="text-slate-300 truncate">{e.message || e.job_id || ''}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Metric({ icon, label, value, loading, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; loading?: boolean; tone?: 'ok' | 'bad' }) {
  const valueColor = tone === 'ok' ? 'text-emerald-600' : tone === 'bad' ? 'text-rose-600' : 'text-ink'
  return (
    <div className="bg-gradient-to-br from-surface-raised to-surface rounded-xl border border-border shadow-md p-4">
      <div className="flex items-center gap-2 text-ink-tertiary mb-2">
        {icon}
        <span className="text-[11px] font-semibold uppercase tracking-wider">{label}</span>
      </div>
      {loading
        ? <div className="h-7 w-16 rounded bg-border animate-pulse" />
        : <p className={`text-2xl font-black tracking-tight ${valueColor}`}>{value}</p>}
    </div>
  )
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}
