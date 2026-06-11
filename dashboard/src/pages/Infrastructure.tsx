import { useState, useEffect } from 'react'
import {
  Server, Globe, Rocket, Database, Shield, Cpu, Network, Activity,
  CheckCircle2, AlertTriangle, Copy, MapPin,
} from 'lucide-react'
import { api } from '../lib/api'
import { useToast } from '../components/ui/Toast'
import { Skeleton } from '../components/ui/Skeleton'
import type { StatusComponent, Nameserver, Deployment, CustomDomain } from '../types'

const STATUS_META: Record<string, { label: string; color: string; dot: string }> = {
  operational:           { label: 'Operational',        color: 'text-emerald-600', dot: 'bg-emerald-500' },
  degraded_performance:  { label: 'Degraded',           color: 'text-amber-600',   dot: 'bg-amber-500' },
  partial_outage:        { label: 'Partial outage',     color: 'text-orange-600',  dot: 'bg-orange-500' },
  major_outage:          { label: 'Major outage',       color: 'text-rose-600',    dot: 'bg-rose-500' },
}

export default function Infrastructure() {
  const { toast } = useToast()
  const [components, setComponents] = useState<StatusComponent[]>([])
  const [nameservers, setNameservers] = useState<Nameserver[]>([])
  const [appIP, setAppIP] = useState('')
  const [deployments, setDeployments] = useState<Deployment[]>([])
  const [domains, setDomains] = useState<CustomDomain[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      const [status, ns, deps, doms] = await Promise.allSettled([
        api.status(),
        api.getNameservers(),
        api.listDeployments(),
        api.listDomains(),
      ])
      if (!active) return
      if (status.status === 'fulfilled') setComponents(status.value.components)
      if (ns.status === 'fulfilled') { setNameservers(ns.value.nameservers); setAppIP(ns.value.app_ip) }
      if (deps.status === 'fulfilled') setDeployments(deps.value)
      if (doms.status === 'fulfilled') setDomains(doms.value)
      setLoading(false)
    }
    load()
    const t = setInterval(() => { api.status().then(s => active && setComponents(s.components)).catch(() => {}) }, 15000)
    return () => { active = false; clearInterval(t) }
  }, [])

  function copy(text: string) {
    navigator.clipboard.writeText(text)
    toast('Copied to clipboard', 'success')
  }

  const allOperational = components.length > 0 && components.every(c => c.status === 'operational')
  const liveDeploys = deployments.filter(d => d.status === 'live').length
  const verifiedDomains = domains.filter(d => d.verified).length

  return (
    <div className="max-w-6xl">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Infrastructure</h1>
        <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Live health of the platform powering your apps</p>
      </div>

      {/* Overall banner */}
      <div className={`rounded-xl border p-5 mb-8 flex items-center gap-4 ${
        allOperational
          ? 'bg-emerald-500/5 border-emerald-500/20'
          : 'bg-amber-500/5 border-amber-500/20'
      }`}>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${allOperational ? 'bg-emerald-500/15' : 'bg-amber-500/15'}`}>
          {allOperational
            ? <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            : <AlertTriangle className="w-6 h-6 text-amber-500" />}
        </div>
        <div>
          <p className="text-ink font-bold">
            {loading ? 'Checking systems…' : allOperational ? 'All systems operational' : 'Some systems degraded'}
          </p>
          <p className="text-ink-tertiary text-sm">Auto-refreshes every 15 seconds</p>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatTile icon={<Rocket className="w-4 h-4" />} label="Deployments" value={deployments.length} sub={`${liveDeploys} live`} loading={loading} />
        <StatTile icon={<Globe className="w-4 h-4" />} label="Custom domains" value={domains.length} sub={`${verifiedDomains} verified`} loading={loading} />
        <StatTile icon={<Network className="w-4 h-4" />} label="Nameservers" value={nameservers.length} sub="Anycast DNS" loading={loading} />
        <StatTile icon={<Server className="w-4 h-4" />} label="Edge IP" value={appIP || '—'} sub="Primary ingress" loading={loading} mono />
      </div>

      {/* Component health */}
      <SectionTitle icon={<Activity className="w-4 h-4" />} title="Platform components" />
      <div className="bg-gradient-to-br from-surface-raised to-surface rounded-xl border border-border shadow-md divide-y divide-border mb-8">
        {loading ? (
          <div className="p-5 space-y-3">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-5 w-2/5" />
          </div>
        ) : components.length === 0 ? (
          <div className="p-6 text-center text-ink-tertiary text-sm">Status unavailable</div>
        ) : components.map(c => {
          const meta = STATUS_META[c.status] ?? STATUS_META.operational
          return (
            <div key={c.id} className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                  <span className="text-ink font-semibold text-sm">{c.name}</span>
                </div>
                <span className={`text-xs font-semibold ${meta.color}`}>{meta.label}</span>
              </div>
              <div className="flex gap-[2px] h-7 items-end">
                {c.history.slice(-60).map((h, i) => (
                  <div
                    key={i}
                    title={h === 'up' ? 'Operational' : 'Outage'}
                    className={`flex-1 rounded-sm ${h === 'up' ? 'bg-emerald-500/60' : 'bg-rose-500/70'} hover:opacity-100 opacity-80`}
                    style={{ height: '100%' }}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[11px] text-ink-tertiary mt-1.5">
                <span>60 days ago</span>
                <span>Today</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Network / DNS */}
      <SectionTitle icon={<Network className="w-4 h-4" />} title="Network & DNS" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
        <div className="bg-gradient-to-br from-surface-raised to-surface rounded-xl border border-border shadow-md p-5">
          <div className="flex items-center gap-2 mb-4">
            <Database className="w-4 h-4 text-accent" />
            <h3 className="text-ink font-bold text-sm">Authoritative nameservers</h3>
          </div>
          {loading ? <Skeleton className="h-12 w-full" /> : nameservers.length === 0 ? (
            <p className="text-ink-tertiary text-sm">No nameservers configured</p>
          ) : (
            <div className="space-y-2">
              {nameservers.map(ns => (
                <div key={ns.host} className="flex items-center justify-between bg-canvas rounded-lg px-3 py-2.5 border border-border">
                  <div className="min-w-0">
                    <p className="text-ink font-mono text-xs truncate">{ns.host}</p>
                    <p className="text-ink-tertiary text-[11px]">{ns.label} · {ns.ip}</p>
                  </div>
                  <button onClick={() => copy(ns.host)} className="text-ink-tertiary hover:text-accent flex-shrink-0">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-gradient-to-br from-surface-raised to-surface rounded-xl border border-border shadow-md p-5">
          <div className="flex items-center gap-2 mb-4">
            <MapPin className="w-4 h-4 text-accent" />
            <h3 className="text-ink font-bold text-sm">Region & capacity</h3>
          </div>
          <div className="space-y-3 text-sm">
            <Row icon={<Globe className="w-3.5 h-3.5" />} label="Primary region" value="eu-central-1" />
            <Row icon={<Cpu className="w-3.5 h-3.5" />} label="Runtime" value="Savannah Container Runtime" />
            <Row icon={<Shield className="w-3.5 h-3.5" />} label="TLS" value="Auto · Savannah Cloud TLS" />
            <Row icon={<Server className="w-3.5 h-3.5" />} label="Ingress" value={appIP || '—'} mono />
          </div>
        </div>
      </div>

      {/* Deployments summary */}
      <SectionTitle icon={<Rocket className="w-4 h-4" />} title="Running deployments" />
      <div className="bg-gradient-to-br from-surface-raised to-surface rounded-xl border border-border shadow-md overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/2" /></div>
        ) : deployments.length === 0 ? (
          <div className="p-6 text-center text-ink-tertiary text-sm">No deployments running</div>
        ) : (
          <div className="divide-y divide-border">
            {deployments.slice(0, 8).map(d => (
              <div key={d.id} className="flex items-center justify-between px-5 py-3.5">
                <div className="min-w-0">
                  <p className="text-ink font-semibold text-sm truncate">{d.name || d.repo}</p>
                  <p className="text-ink-tertiary text-xs truncate">{d.url || d.repo}</p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${
                  d.status === 'live' ? 'bg-emerald-500/10 text-emerald-600'
                  : d.status === 'failed' ? 'bg-rose-500/10 text-rose-600'
                  : 'bg-amber-500/10 text-amber-600'
                }`}>{d.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function StatTile({ icon, label, value, sub, loading, mono }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub: string; loading?: boolean; mono?: boolean }) {
  return (
    <div className="bg-gradient-to-br from-surface-raised to-surface rounded-xl border border-border shadow-md p-4">
      <div className="flex items-center gap-2 text-ink-tertiary mb-2">
        {icon}
        <span className="text-[11px] font-semibold uppercase tracking-wider">{label}</span>
      </div>
      {loading ? <Skeleton className="h-7 w-16" /> : (
        <p className={`text-ink font-black tracking-tight ${mono ? 'text-base font-mono' : 'text-2xl'}`}>{value}</p>
      )}
      <p className="text-ink-tertiary text-[11px] mt-0.5">{sub}</p>
    </div>
  )
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-accent">{icon}</span>
      <h2 className="text-ink font-bold text-base">{title}</h2>
    </div>
  )
}

function Row({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-ink-tertiary">{icon}{label}</span>
      <span className={`text-ink font-semibold ${mono ? 'font-mono text-xs' : ''}`}>{value}</span>
    </div>
  )
}
