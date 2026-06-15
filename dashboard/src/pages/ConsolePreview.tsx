/**
 * /console-preview — Savannah Cloud operator console showcase.
 * Standalone page (no AppShell / auth required). Pure React Router.
 * All data is inline — no backend calls.
 */
import { useState } from 'react'
import {
  LayoutGrid, Rocket, Workflow, Network, Mail, Receipt,
  Settings, LifeBuoy, Users, KeyRound, Terminal, Activity,
  LogOut, Bell, Search, Plus, ArrowUpRight, RefreshCw,
  ChevronDown, Github, Wallet, Package, GitBranch,
  CheckCircle2, Clock, AlertTriangle, Globe, Shield,
  Inbox, Star, Send, FileText, Trash2, Folder, Reply,
  Forward, Paperclip, Copy, Check, TrendingUp, Zap, Database,
} from 'lucide-react'

/* ── Inline logo mark ─────────────────────────────────────── */
function LogoMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 3C7.03 3 3 7.03 3 12s4.03 9 9 9 9-4.03 9-9-4.03-9-9-9Z" fill="currentColor" opacity="0.12" />
      <path d="M8 12.5c0-1.1.45-2.1 1.17-2.83A4 4 0 0 1 12 8.5a4 4 0 0 1 2.83 1.17A4 4 0 0 1 16 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6 14.5c0-1.66.67-3.16 1.76-4.24A6 6 0 0 1 12 8.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
      <circle cx="12" cy="15" r="1.5" fill="currentColor" />
    </svg>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * PAGE
 * ═══════════════════════════════════════════════════════════════════════════ */
type RouteKey = 'dashboard' | 'deployments' | 'pipelines' | 'domains' | 'email' | 'billing'

export default function ConsolePreview() {
  const [route, setRoute] = useState<RouteKey>('dashboard')
  return (
    <div className="min-h-screen antialiased" style={{ background: 'var(--cream)', color: '#1a1a18' }}>
      <HeroBanner />
      <ConsoleShell route={route} onRouteChange={setRoute} />
      <FooterSplash />
      <div className="max-w-[1400px] mx-auto px-8 pb-16">
        <SourceReference />
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * HERO BANNER
 * ═══════════════════════════════════════════════════════════════════════════ */
function HeroBanner() {
  return (
    <section
      className="relative overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, oklch(0.88 0.06 75) 0%, oklch(0.93 0.04 85) 40%, oklch(0.97 0.02 70) 100%)',
      }}
    >
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,oklch(0.2_0.02_60/0.12)_100%)]" />
      <div className="relative max-w-[1400px] mx-auto px-6 sm:px-10 pt-16 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] items-stretch gap-6">

          {/* Frosted intro card */}
          <article className="relative rounded-3xl p-8 sm:p-10 border border-white/40 backdrop-blur-2xl bg-[oklch(0.98_0.012_85/0.55)] shadow-[0_30px_80px_-40px_oklch(0.3_0.06_40/0.35)]">
            <div className="flex items-center gap-3 mb-8">
              <div className="h-11 w-11 rounded-xl bg-white grid place-items-center border border-black/10 shadow-sm">
                <LogoMark className="h-6 w-6" />
              </div>
              <div>
                <div className="text-[18px] font-black tracking-tight leading-tight">Savannah Cloud</div>
                <div className="text-[12px] opacity-50 leading-tight">Operator console · preview</div>
              </div>
            </div>
            <h1 className="font-black tracking-[-0.045em] leading-[0.92] text-[clamp(40px,5.6vw,72px)] max-w-[14ch]">
              Run your stack with{' '}
              <em className="not-italic" style={{ fontStyle: 'italic', fontWeight: 400, fontFamily: 'Georgia, serif' }}>precision.</em>
            </h1>
            <p className="mt-5 max-w-md text-[14.5px] leading-relaxed opacity-60">
              Deploy from Git, point a domain, send a million emails, watch the
              graphs — all on infrastructure built in Nairobi for the rest of us.
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              {[
                { dot: 'var(--herb)', label: 'Real-time deploys' },
                { dot: 'var(--sun)',  label: 'Edge email' },
                { dot: 'oklch(0.55 0.12 250)', label: 'Smart analytics' },
              ].map((p) => (
                <span key={p.label} className="inline-flex items-center gap-2 h-9 px-4 rounded-full bg-white/80 border border-black/10 text-[13px] font-semibold">
                  <span className="h-2 w-2 rounded-full" style={{ background: p.dot }} />
                  {p.label}
                </span>
              ))}
            </div>
          </article>

          {/* Stat tiles */}
          <aside className="grid grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-3 lg:w-[360px] xl:w-[480px]">
            <HeroStat value="8,381"  label="Jobs run"      trend="up"   />
            <HeroStat value="6"      label="Live deploys"  trend="up"   />
            <HeroStat value="Free"   label="Current plan"  trend="flat" />
          </aside>
        </div>
        <div className="mt-10 pt-5 border-t border-black/15 text-[12px] opacity-50">
          © 2026 Savannah Cloud · Siohioma Group. All rights reserved.
        </div>
      </div>
    </section>
  )
}

function HeroStat({ value, label, trend }: { value: string; label: string; trend: 'up' | 'flat' }) {
  const stroke = trend === 'up' ? 'var(--herb)' : 'var(--sun)'
  return (
    <div className="rounded-2xl bg-white/90 border border-black/10 backdrop-blur-xl px-5 py-6 flex flex-col items-center text-center">
      <div className="text-[34px] font-black tracking-[-0.03em] leading-none">{value}</div>
      <div className="mt-2 text-[12px] opacity-50 font-medium">{label}</div>
      <svg viewBox="0 0 80 14" className="mt-4 h-3.5 w-20" aria-hidden>
        <path d={trend === 'up' ? 'M2 11 L20 8 L40 9 L60 4 L78 6' : 'M2 7 L78 7'} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="78" cy={trend === 'up' ? '6' : '7'} r="1.6" fill={stroke} />
      </svg>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * CONSOLE SHELL
 * ═══════════════════════════════════════════════════════════════════════════ */
const NAV_GROUPS = [
  { label: 'Build', items: [
    { key: 'dashboard'   as RouteKey, label: 'Dashboard',   icon: LayoutGrid },
    { key: 'deployments' as RouteKey, label: 'Deployments', icon: Rocket     },
    { key: 'pipelines'   as RouteKey, label: 'Pipelines',   icon: Workflow   },
  ]},
  { label: 'Run', items: [
    { key: 'domains' as RouteKey, label: 'Domains', icon: Network },
    { key: 'email'   as RouteKey, label: 'Email',   icon: Mail    },
  ]},
  { label: 'Account', items: [
    { key: 'billing' as RouteKey, label: 'Billing', icon: Receipt },
  ]},
]

function ConsoleShell({ route, onRouteChange }: { route: RouteKey; onRouteChange: (r: RouteKey) => void }) {
  return (
    <div className="max-w-[1400px] mx-auto px-6 sm:px-8 mt-12">
      <div className="rounded-3xl border border-black/10 bg-white overflow-hidden shadow-[0_30px_80px_-50px_oklch(0.3_0.05_60/0.3)]">
        <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] min-h-[820px]">
          <Sidebar route={route} onRouteChange={onRouteChange} />
          <main className="min-w-0 flex flex-col">
            <TopBar route={route} />
            <div className="flex-1 p-6 sm:p-8" style={{ background: 'var(--cream)' }}>
              {route === 'dashboard'   && <DashboardRoute />}
              {route === 'deployments' && <DeploymentsRoute />}
              {route === 'pipelines'   && <PipelinesRoute />}
              {route === 'domains'     && <DomainsRoute />}
              {route === 'email'       && <EmailRoute />}
              {route === 'billing'     && <BillingRoute />}
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}

function Sidebar({ route, onRouteChange }: { route: RouteKey; onRouteChange: (r: RouteKey) => void }) {
  return (
    <aside className="border-r border-black/8 flex flex-col" style={{ background: 'var(--cream)' }}>
      <div className="px-5 pt-5 pb-6 flex items-center gap-2.5">
        <LogoMark className="h-7 w-7" />
        <div>
          <div className="text-[13px] font-black tracking-tight leading-tight">Savannah Cloud</div>
          <div className="text-[11px] opacity-40 leading-tight">savannah-cloud</div>
        </div>
      </div>

      <nav className="flex-1 px-2.5 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-1.5 text-[10px] uppercase tracking-[0.22em] opacity-35 font-bold">{group.label}</div>
            <ul className="space-y-0.5">
              {group.items.map((it) => {
                const active = it.key === route
                return (
                  <li key={it.key}>
                    <button
                      type="button"
                      onClick={() => onRouteChange(it.key)}
                      className={`group relative w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] transition text-left ${
                        active ? 'bg-black/[0.05] font-semibold' : 'opacity-60 hover:opacity-100 hover:bg-black/[0.025]'
                      }`}
                    >
                      {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full" style={{ background: 'var(--sun)' }} />}
                      <it.icon className="h-[15px] w-[15px]" strokeWidth={1.6} />
                      <span>{it.label}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}

        <div>
          <div className="px-2.5 mb-1.5 text-[10px] uppercase tracking-[0.22em] opacity-35 font-bold">More</div>
          <ul className="space-y-0.5 opacity-55">
            {[
              { icon: Terminal, label: 'Console' },
              { icon: Activity, label: 'Monitoring' },
              { icon: Users,    label: 'Team' },
              { icon: KeyRound, label: 'API keys' },
              { icon: LifeBuoy, label: 'Support' },
              { icon: Settings, label: 'Settings' },
            ].map((it) => (
              <li key={it.label}>
                <a href="#" className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[12.5px] hover:opacity-100 hover:bg-black/[0.025] transition">
                  <it.icon className="h-[14px] w-[14px]" strokeWidth={1.6} /> {it.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="px-3 pb-4 pt-3 border-t border-black/8 mt-3">
        <div className="flex items-center gap-2.5 px-1.5 py-1.5">
          <div className="h-7 w-7 rounded-full bg-black text-white grid place-items-center text-[11px] font-black">A</div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold truncate">allan.mbuthia</div>
            <div className="text-[10px] opacity-40 uppercase tracking-[0.15em]">Owner</div>
          </div>
          <button className="opacity-40 hover:opacity-100 transition" aria-label="Sign out">
            <LogOut className="h-[14px] w-[14px]" strokeWidth={1.7} />
          </button>
        </div>
      </div>
    </aside>
  )
}

function TopBar({ route }: { route: RouteKey }) {
  const labels: Record<RouteKey, string> = {
    dashboard: 'Dashboard', deployments: 'Deployments', pipelines: 'Pipelines',
    domains: 'Domains', email: 'Email', billing: 'Billing',
  }
  return (
    <div className="h-14 border-b border-black/8 flex items-center justify-between px-6 bg-white">
      <div className="flex items-center gap-2 text-[12px] opacity-55 min-w-0">
        <span className="truncate">savannah-cloud</span>
        <span className="opacity-50">/</span>
        <span className="opacity-100 font-semibold truncate" style={{ color: '#1a1a18' }}>{labels[route]}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="relative hidden sm:block">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 opacity-35" />
          <input
            placeholder="Search projects, deploys, domains…"
            className="h-8 w-72 rounded-md bg-black/[0.04] pl-8 pr-3 text-[12px] outline-none placeholder:opacity-40 focus:bg-black/[0.06] transition"
          />
        </div>
        <a href="#" className="text-[12px] opacity-55 hover:opacity-100 inline-flex items-center gap-1.5 px-2 py-1 rounded transition">
          <Github className="h-3.5 w-3.5" /> Docs
        </a>
        <button className="relative h-8 w-8 grid place-items-center rounded-full hover:bg-black/[0.04] transition" aria-label="Notifications">
          <Bell className="h-4 w-4 opacity-70" strokeWidth={1.7} />
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full" style={{ background: 'var(--sun)' }} />
        </button>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * ROUTE: /dashboard — Job Analytics (Savannah Cloud edition)
 * ═══════════════════════════════════════════════════════════════════════════ */
function DashboardRoute() {
  return (
    <div className="space-y-6">
      <header className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] items-end gap-6">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.28em] opacity-40 font-bold mb-3">01 — Overview</div>
          <h2 className="font-black tracking-[-0.045em] leading-[0.92] text-[clamp(36px,4.5vw,56px)]">
            Job Analytics.
          </h2>
          <p className="mt-2 text-[14px] opacity-55">
            Background jobs & deployments —{' '}
            <em style={{ fontStyle: 'italic', fontFamily: 'Georgia, serif', fontSize: '17px', color: '#1a1a18', opacity: 1 }}>last 30 days</em>.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2.5 lg:min-w-[520px]">
          <KpiTile icon={Zap}      label="Jobs completed"  value="8,381"  delta="+12%" />
          <KpiTile icon={Rocket}   label="Active deploys"  value="6"      delta="+2"   />
          <KpiTile icon={Mail}     label="Emails sent"     value="1,293"  delta="+8%"  />
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-5">
        <StatisticsCard />
        <TopJobTypesCard />
      </div>
      <RecentJobsCard />
    </div>
  )
}

function KpiTile({ icon: Icon, label, value, delta }: { icon: typeof Zap; label: string; value: string; delta: string }) {
  return (
    <div className="rounded-xl border border-black/8 bg-white px-4 py-3.5">
      <div className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.18em] opacity-50 font-bold">
        <Icon className="h-3 w-3" strokeWidth={1.8} /> {label}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-[22px] font-black tabular-nums tracking-[-0.02em] leading-none">{value}</span>
        <span className="text-[10px] font-bold tabular-nums rounded px-1.5 py-0.5" style={{ background: 'oklch(0.82 0.15 75 / 0.3)' }}>{delta}</span>
      </div>
    </div>
  )
}

function StatisticsCard() {
  const months = [
    { m: 'Jan', v: 18 }, { m: 'Feb', v: 30 }, { m: 'Mar', v: 22 },
    { m: 'Apr', v: 42 }, { m: 'May', v: 78, callout: true },
    { m: 'Jun', v: 35 }, { m: 'Jul', v: 56 }, { m: 'Aug', v: 28 },
    { m: 'Sep', v: 47 },
  ]
  const max = 80
  return (
    <section className="rounded-2xl border border-black/8 bg-white p-5">
      <header className="flex items-start justify-between mb-5">
        <div className="grid grid-cols-[auto_1fr] items-start gap-5">
          <div className="hidden md:flex flex-col gap-2.5 pr-5 border-r border-black/8">
            <div className="text-[10px] uppercase tracking-[0.18em] opacity-50 font-bold">Platform breakdown</div>
            <div className="text-[11px] opacity-40 max-w-[150px]">Jobs & deploys in last 30 days.</div>
            <MiniTile label="Background jobs" value="8,381"  delta="+12%" />
            <MiniTile label="Deployments"     value="147"    delta="+3%"  />
          </div>
          <div className="min-w-0">
            <h3 className="font-black tracking-[-0.03em] text-[24px] leading-none">Statistics</h3>
            <div className="mt-2 flex items-center gap-3 text-[11.5px] opacity-55">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--sun)' }} /> Jobs</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-black/20" /> Deploys</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <ChipSelect label="This year" />
          <ChipSelect label="Summary" />
        </div>
      </header>

      <div className="relative h-[260px]">
        <div className="absolute inset-y-0 left-0 w-10 flex flex-col justify-between text-[10px] opacity-35 tabular-nums">
          <span>400</span><span>200</span><span>0</span><span>200</span><span>400</span>
        </div>
        <div className="absolute inset-y-0 left-10 right-0 flex items-end gap-3">
          {months.map((mo) => (
            <div key={mo.m} className="relative flex-1 flex flex-col items-center justify-end h-full">
              {mo.callout && (
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-md bg-black text-white px-2 py-1 text-[10px] font-bold leading-tight text-center">
                  8,381<span className="block text-[8.5px] font-medium opacity-70">Jobs</span>
                </div>
              )}
              <div
                className="w-full rounded-t-md"
                style={{ height: `${(mo.v / max) * 100}%`, background: mo.callout ? 'var(--sun)' : 'oklch(0.82 0.15 75 / 0.55)' }}
              />
              <div className="mt-1.5 text-[10px] opacity-45">{mo.m}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function MiniTile({ label, value, delta }: { label: string; value: string; delta: string }) {
  return (
    <div className="rounded-lg border px-3 py-2 w-[150px]" style={{ background: 'oklch(0.82 0.15 75 / 0.12)', borderColor: 'oklch(0.82 0.15 75 / 0.25)' }}>
      <div className="text-[10px] opacity-55 font-semibold">{label}</div>
      <div className="text-[15px] font-black tabular-nums tracking-tight mt-0.5">{value}</div>
      <div className="text-[9.5px] opacity-50 mt-0.5"><span className="font-bold opacity-100">{delta}</span> · vs last month</div>
    </div>
  )
}

function ChipSelect({ label }: { label: string }) {
  return (
    <button className="inline-flex items-center gap-1 h-7 px-3 rounded-full border border-black/10 bg-white text-[11.5px] font-semibold opacity-70 hover:opacity-100 transition">
      {label} <ChevronDown className="h-3 w-3" />
    </button>
  )
}

function TopJobTypesCard() {
  const segments = [
    { label: 'send_email', pct: 45, color: 'var(--sun)'                 },
    { label: 'git_deploy', pct: 30, color: 'var(--herb)'                },
    { label: 'send_sms',   pct: 15, color: 'oklch(0.65 0.15 25)'        },
    { label: 'webhook',    pct: 10, color: 'oklch(0.65 0.15 280)'       },
  ]
  return (
    <section className="rounded-2xl border border-black/8 bg-white p-5 flex flex-col">
      <header className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-black tracking-[-0.03em] text-[18px] leading-none">Top Job Types</h3>
          <div className="text-[11px] opacity-40 mt-1">Last 30 days</div>
        </div>
        <div className="text-right">
          <div className="text-[20px] font-black tabular-nums tracking-tight">8,381</div>
          <div className="text-[10px] opacity-40">total jobs</div>
        </div>
      </header>

      <div className="relative h-[150px] my-2">
        <svg viewBox="0 0 200 110" className="w-full h-full">
          <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="oklch(0.92 0.01 80)" strokeWidth="22" strokeLinecap="round" />
          {(() => {
            const total = segments.reduce((s, x) => s + x.pct, 0)
            const arcLen = 251
            let acc = 0
            return segments.map((s) => {
              const len = (s.pct / total) * arcLen
              const dash = `${len} ${arcLen}`
              const offset = -acc
              acc += len
              return (
                <path key={s.label} d="M20 100 A80 80 0 0 1 180 100" fill="none"
                  stroke={s.color} strokeWidth="22" strokeLinecap="butt"
                  strokeDasharray={dash} strokeDashoffset={offset} />
              )
            })
          })()}
          <text x="100" y="78" textAnchor="middle" fontSize="24" fontWeight="900" fill="#1a1a18">45%</text>
          <text x="100" y="98" textAnchor="middle" fontSize="10" fill="#1a1a18" opacity="0.45">email leads</text>
        </svg>
      </div>

      <ul className="grid grid-cols-2 gap-2 mt-auto">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between text-[12px] rounded-md bg-black/[0.025] px-2.5 py-2">
            <span className="inline-flex items-center gap-2 font-semibold">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              <span className="font-mono text-[11px]">{s.label}</span>
            </span>
            <span className="tabular-nums font-bold">{s.pct}%</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function RecentJobsCard() {
  const rows = [
    { type: 'send_email', jobID: 'job_7fa3c1', org: 'org_acme',  source: 'API',     duration: '820ms',   date: '2026-06-14', ok: true  },
    { type: 'git_deploy', jobID: 'job_7fa3c2', org: 'org_acme',  source: 'webhook', duration: '4m 12s',  date: '2026-06-14', ok: true  },
    { type: 'send_sms',   jobID: 'job_7fa3c3', org: 'org_bloom', source: 'API',     duration: '320ms',   date: '2026-06-13', ok: true  },
    { type: 'git_deploy', jobID: 'job_7fa3c4', org: 'org_neon',  source: 'webhook', duration: '—',       date: '2026-06-13', ok: false },
    { type: 'webhook',    jobID: 'job_7fa3c5', org: 'org_acme',  source: 'API',     duration: '240ms',   date: '2026-06-12', ok: true  },
  ]
  const typeColor: Record<string, string> = {
    send_email: 'var(--sun)',  git_deploy: 'var(--herb)',
    send_sms: 'oklch(0.65 0.15 25)', webhook: 'oklch(0.65 0.15 280)',
  }
  return (
    <section className="rounded-2xl border border-black/8 bg-white">
      <div className="p-4 border-b border-black/8 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 opacity-35" />
          <input placeholder="Filter jobs…" className="w-full h-9 rounded-full bg-black/[0.04] pl-9 pr-3 text-[12.5px] outline-none placeholder:opacity-40" />
        </div>
        <ChipSelect label="Type" />
        <ChipSelect label="Org" />
        <ChipSelect label="Status" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="bg-black/[0.02] text-[10.5px] uppercase tracking-[0.16em] font-bold opacity-50">
            <tr>
              {['#', 'Type', 'Job ID', 'Org', 'Source', 'Duration', 'Date', 'Status'].map((h) => (
                <th key={h} className="text-left px-4 py-3 font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.05]">
            {rows.map((r, i) => (
              <tr key={r.jobID} className="hover:bg-black/[0.015] transition">
                <td className="px-4 py-3 opacity-40 tabular-nums">{i + 1}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: typeColor[r.type] }} />
                    <span className="font-mono">{r.type}</span>
                  </span>
                </td>
                <td className="px-4 py-3 font-mono opacity-60">{r.jobID}</td>
                <td className="px-4 py-3 font-mono opacity-60">{r.org}</td>
                <td className="px-4 py-3 opacity-60">{r.source}</td>
                <td className="px-4 py-3 tabular-nums font-semibold opacity-70">{r.duration}</td>
                <td className="px-4 py-3 opacity-50 tabular-nums">{r.date}</td>
                <td className="px-4 py-3">
                  {r.ok
                    ? <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold" style={{ background: 'oklch(0.55 0.08 145 / 0.15)', color: 'oklch(0.35 0.08 145)' }}><CheckCircle2 className="h-3 w-3" /> Success</span>
                    : <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold" style={{ background: 'oklch(0.82 0.15 75 / 0.2)', color: 'oklch(0.45 0.1 75)' }}><Clock className="h-3 w-3" /> Running</span>
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * ROUTE: /deployments
 * ═══════════════════════════════════════════════════════════════════════════ */
function DeploymentsRoute() {
  const deploys = [
    { name: 'esatuk',          sha: '16fa59e', branch: 'main',         time: '2h ago',  status: 'live'   as const },
    { name: 'ndutasbirthday',  sha: 'f1630d7', branch: 'main',         time: '6h ago',  status: 'live'   as const },
    { name: 'ndutasbirthday',  sha: '4e8c290', branch: 'main',         time: '7h ago',  status: 'live'   as const },
    { name: 'neon-racer-90',   sha: 'e94ce2d', branch: 'main',         time: '20d ago', status: 'live'   as const },
    { name: 'chic-luxe-bloom', sha: '0f7b394', branch: 'main',         time: '24d ago', status: 'live'   as const },
    { name: 'res',             sha: 'f645739', branch: 'feat/payments', time: '1d ago',  status: 'failed' as const },
  ]
  return (
    <div className="space-y-6">
      <RouteHeader eyebrow="02 — Build" title="Deployments." sub="Six live · zero building · one failed in last 24h" />
      <section className="rounded-2xl border border-black/8 bg-white">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/8">
          <h3 className="text-[14px] font-black tracking-tight">Recent</h3>
          <button className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-black text-white text-[12px] font-semibold">
            <Plus className="h-3.5 w-3.5" strokeWidth={2.4} /> New deployment
          </button>
        </div>
        <ul className="divide-y divide-black/[0.05]">
          {deploys.map((d, i) => (
            <li key={i} className="group flex items-center justify-between px-5 py-3.5 hover:bg-black/[0.015] transition">
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: d.status === 'live' ? 'var(--herb)' : 'oklch(0.6 0.15 25)' }} />
                <span className="text-[13.5px] font-semibold truncate">{d.name}</span>
                <span className="text-[11px] font-mono opacity-40">{d.sha}</span>
                {d.status === 'failed' && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: 'oklch(0.88 0.08 25 / 0.5)', color: 'oklch(0.4 0.13 25)' }}>
                    <AlertTriangle className="h-2.5 w-2.5" /> Build failed
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4 text-[11.5px] opacity-50 shrink-0">
                <span className="inline-flex items-center gap-1"><GitBranch className="h-3 w-3" strokeWidth={1.8} /> {d.branch}</span>
                <span className="tabular-nums">{d.time}</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-30 group-hover:opacity-70 transition" />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * ROUTE: /pipelines
 * ═══════════════════════════════════════════════════════════════════════════ */
function PipelinesRoute() {
  const pipes = [
    { name: 'build & test',      run: '#412', duration: '1m 12s', status: 'passed'  as const },
    { name: 'type-check',        run: '#411', duration: '32s',    status: 'passed'  as const },
    { name: 'lighthouse',        run: '#410', duration: '2m 04s', status: 'passed'  as const },
    { name: 'e2e smoke',         run: '#409', duration: '4m 51s', status: 'running' as const },
    { name: 'preview deploy',    run: '#408', duration: '—',      status: 'queued'  as const },
    { name: 'production deploy', run: '#407', duration: '—',      status: 'queued'  as const },
  ]
  const dot: Record<string, string> = { passed: 'var(--herb)', running: 'var(--sun)', queued: 'oklch(0.7 0.01 80)' }
  return (
    <div className="space-y-6">
      <RouteHeader eyebrow="02 — Build" title="Pipelines." sub="Latest workflow runs across savannah-cloud" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {pipes.map((p) => (
          <div key={p.run} className="rounded-2xl border border-black/8 bg-white p-5 hover:border-black/20 transition">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[10px] uppercase tracking-[0.22em] opacity-40 font-bold">{p.run}</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: dot[p.status] }} /> {p.status}
              </span>
            </div>
            <div className="text-[18px] font-black tracking-tight">{p.name}</div>
            <div className="mt-1 text-[11.5px] opacity-50">duration · <span className="tabular-nums">{p.duration}</span></div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * ROUTE: /domains
 * ═══════════════════════════════════════════════════════════════════════════ */
function DomainsRoute() {
  const zones = [
    { domain: 'savannahcloud.com',  records: 12, ssl: 'active',  proxied: true  },
    { domain: 'esatuk.co.ke',       records: 6,  ssl: 'active',  proxied: true  },
    { domain: 'ndutasbirthday.com', records: 4,  ssl: 'active',  proxied: false },
    { domain: 'neon-racer-90.dev',  records: 3,  ssl: 'pending', proxied: false },
  ]
  return (
    <div className="space-y-6">
      <RouteHeader eyebrow="03 — Run" title="Domains." sub="Bring your own — point an A record, we'll handle the rest" />
      <section className="rounded-2xl border border-black/8 bg-white">
        <ul className="divide-y divide-black/[0.05]">
          {zones.map((z) => (
            <li key={z.domain} className="flex items-center justify-between px-5 py-4 hover:bg-black/[0.015] transition">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-black/[0.04] grid place-items-center">
                  <Globe className="h-4 w-4 opacity-65" strokeWidth={1.7} />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-black tracking-tight">{z.domain}</div>
                  <div className="text-[11px] opacity-50 mt-0.5">{z.records} DNS records · {z.proxied ? 'proxied' : 'DNS-only'}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold"
                  style={z.ssl === 'active'
                    ? { background: 'oklch(0.55 0.08 145 / 0.15)', color: 'oklch(0.35 0.08 145)' }
                    : { background: 'oklch(0.82 0.15 75 / 0.2)', color: 'oklch(0.45 0.1 75)' }}>
                  <Shield className="h-3 w-3" /> SSL {z.ssl}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-25" />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * ROUTE: /email
 * ═══════════════════════════════════════════════════════════════════════════ */
const EMAIL_FOLDERS = [
  { icon: Inbox,    label: 'Inbox',  count: 4, active: true },
  { icon: Star,     label: 'Important' },
  { icon: Send,     label: 'Sent' },
  { icon: FileText, label: 'Drafts' },
  { icon: Trash2,   label: 'Deleted' },
]

const EMAIL_LIST = [
  { name: 'Hannah Morgan',    time: '1:24 PM',   subject: 'Deploy completed ✓',          preview: 'Your esatuk deployment finished in 2m 14s — all checks passed.',        unread: true  },
  { name: 'Megan Clark',      time: '12:32 PM',  subject: 'Webhook triggered',            preview: 'Push to main on ndutasbirthday triggered a new build…',                unread: true  },
  { name: 'Brandon Williams', time: 'Yesterday', subject: 'Savannah Cloud is incredible', preview: 'James! We migrated off three platforms onto your stack last week and the deploys…', selected: true },
  { name: 'Reid Smith',       time: 'Yesterday', subject: 'DNS propagation complete',     preview: 'neon-racer-90.dev is now resolving correctly on all nameservers…' },
  { name: 'Russ Miller',      time: '2 / 5 / 25', subject: 'API key rate limit warning', preview: 'org_neon hit 80% of their daily API quota at 3:14 PM…' },
]

function EmailRoute() {
  return (
    <div className="space-y-6">
      <RouteHeader eyebrow="03 — Run" title="Email." sub="Transactional, marketing, and replies — one inbox" />
      <div className="rounded-2xl border border-black/8 bg-white overflow-hidden">
        <div className="grid grid-cols-[64px_220px_280px_1fr] min-h-[520px]">
          {/* Icon rail */}
          <div className="bg-black text-white flex flex-col items-center py-4 gap-3">
            <div className="h-8 w-8 rounded-full bg-white/10 grid place-items-center font-black text-[12px]">sc</div>
            <div className="h-px w-6 bg-white/15 my-2" />
            {[Inbox, Mail, Folder, Send, FileText, Users, Settings].map((Ic, i) => (
              <button key={i} className={`h-9 w-9 grid place-items-center rounded-lg transition ${i === 0 ? 'bg-white/15' : 'opacity-50 hover:opacity-100 hover:bg-white/10'}`}>
                <Ic className="h-4 w-4" strokeWidth={1.7} />
              </button>
            ))}
          </div>

          {/* Folders */}
          <div className="border-r border-black/8 p-5">
            <h3 className="font-black tracking-[-0.03em] text-[22px] mb-4">Email</h3>
            <ul className="space-y-0.5">
              {EMAIL_FOLDERS.map((f) => (
                <li key={f.label}>
                  <a href="#" className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] transition ${'active' in f && f.active ? 'bg-black/[0.05] font-semibold' : 'opacity-60 hover:bg-black/[0.03] hover:opacity-100'}`}>
                    <f.icon className="h-[15px] w-[15px]" strokeWidth={1.7} />
                    <span className="flex-1">{f.label}</span>
                    {'count' in f && f.count ? (
                      <span className="text-[10px] tabular-nums bg-black text-white rounded px-1.5 py-0.5 font-bold">{f.count}</span>
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* List */}
          <div className="border-r border-black/8 flex flex-col">
            <div className="p-4 border-b border-black/8">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-black text-[16px] tracking-tight">Inbox</h3>
                <button className="h-7 w-7 grid place-items-center rounded-full bg-black text-white"><Plus className="h-3.5 w-3.5" strokeWidth={2.4} /></button>
              </div>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 opacity-35" />
                <input placeholder="Search" className="w-full h-8 rounded-md bg-black/[0.04] pl-8 pr-2 text-[12px] outline-none placeholder:opacity-40" />
              </div>
            </div>
            <ul className="flex-1 overflow-auto divide-y divide-black/[0.05]">
              {EMAIL_LIST.map((e, i) => (
                <li key={i} className={`px-4 py-3 cursor-pointer transition ${e.selected ? 'border-l-2 border-l-[var(--sun)]' : 'hover:bg-black/[0.02]'}`} style={e.selected ? { background: 'oklch(0.82 0.15 75 / 0.1)' } : {}}>
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      {e.unread && <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: 'var(--herb)' }} />}
                      <span className="text-[12.5px] font-bold truncate">{e.name}</span>
                    </span>
                    <span className="text-[10.5px] opacity-40 shrink-0 tabular-nums">{e.time}</span>
                  </div>
                  <div className="text-[12px] opacity-75 font-semibold truncate">{e.subject}</div>
                  <div className="text-[11.5px] opacity-40 truncate mt-0.5">{e.preview}</div>
                </li>
              ))}
            </ul>
          </div>

          {/* Reader */}
          <div className="p-6 flex flex-col">
            <div className="flex items-center justify-end gap-1 mb-4 opacity-50">
              {[Reply, Forward, Star, Trash2].map((Ic, i) => (
                <button key={i} className="h-8 w-8 grid place-items-center rounded-md hover:bg-black/[0.04] hover:opacity-100 transition">
                  <Ic className="h-3.5 w-3.5" strokeWidth={1.7} />
                </button>
              ))}
            </div>
            <header className="flex items-start gap-3 pb-4 border-b border-black/8">
              <div className="h-10 w-10 rounded-full grid place-items-center font-black text-[14px] shrink-0" style={{ background: 'var(--sun)' }}>BW</div>
              <div className="min-w-0 flex-1">
                <h4 className="font-black tracking-[-0.02em] text-[17px] truncate">Savannah Cloud is incredible</h4>
                <div className="text-[11.5px] opacity-50 mt-0.5">
                  <span className="font-semibold opacity-70">Brandon Williams</span> to <span className="opacity-70">james@savannahcloud.com</span>, <span className="opacity-70">+3</span>
                </div>
              </div>
              <span className="text-[11px] opacity-40 shrink-0">Yesterday · 4:18 PM</span>
            </header>
            <div className="pt-5 text-[13.5px] leading-[1.65] opacity-75 space-y-3 max-w-prose">
              <p>Hey James,</p>
              <p>We migrated off three different platforms onto Savannah Cloud last week. The team can't stop talking about how fast deploys are — push to main and it's live in under three minutes.</p>
              <p>The auto-webhook registration is a killer feature. Zero config, just works.</p>
              <p className="opacity-60">— Brandon</p>
            </div>
            <div className="mt-5 inline-flex items-center gap-2 text-[11.5px] opacity-50">
              <Paperclip className="h-3.5 w-3.5" /> 2 attachments · metrics.pdf, screenshot.png
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * ROUTE: /billing
 * ═══════════════════════════════════════════════════════════════════════════ */
function BillingRoute() {
  const usage = [
    { label: 'Emails',      value: 1293, max: 10000, suffix: '1,293 / 10,000' },
    { label: 'Deployments', value: 147,  max: 500,   suffix: '147 / 500'      },
    { label: 'DNS zones',   value: 4,    max: 10,    suffix: '4 / 10'         },
    { label: 'Bandwidth',   value: 41,   max: 100,   suffix: '41 / 100 GB'    },
  ]
  const invoices = [
    { id: 'INV-0042', date: 'Jun 01, 2026', amount: 'KES 0',  status: 'Free' },
    { id: 'INV-0041', date: 'May 01, 2026', amount: 'KES 0',  status: 'Free' },
    { id: 'INV-0040', date: 'Apr 01, 2026', amount: 'KES 0',  status: 'Free' },
  ]
  return (
    <div className="space-y-6">
      <RouteHeader eyebrow="04 — Account" title="Billing." sub="On the Free plan — upgrade when you need more runway" />
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-5">
        <section className="rounded-2xl border border-black/8 bg-white">
          <div className="px-5 py-3.5 border-b border-black/8 flex items-center justify-between">
            <h3 className="text-[14px] font-black tracking-tight">Invoices</h3>
            <a href="#" className="text-[12px] font-semibold opacity-60 hover:opacity-100 inline-flex items-center gap-1">Download all <ArrowUpRight className="h-3 w-3" /></a>
          </div>
          <ul className="divide-y divide-black/[0.05]">
            {invoices.map((inv) => (
              <li key={inv.id} className="flex items-center justify-between px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <Package className="h-4 w-4 opacity-50" />
                  <div>
                    <div className="text-[13px] font-semibold">{inv.id}</div>
                    <div className="text-[11px] opacity-45">{inv.date}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[13px] font-bold tabular-nums">{inv.amount}</span>
                  <span className="rounded-full px-2.5 py-0.5 text-[10.5px] font-bold" style={{ background: 'oklch(0.55 0.08 145 / 0.15)', color: 'oklch(0.35 0.08 145)' }}>{inv.status}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-black/8 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[14px] font-black tracking-tight">Plan & usage</h3>
            <a href="#" className="text-[12px] font-bold inline-flex items-center gap-0.5">Upgrade <ArrowUpRight className="h-3 w-3" /></a>
          </div>
          <div className="space-y-3.5">
            {usage.map((u) => (
              <div key={u.label}>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-[12px] opacity-60 font-semibold">{u.label}</span>
                  <span className="text-[11px] opacity-45 tabular-nums">{u.suffix}</span>
                </div>
                <div className="h-1 rounded-full bg-black/[0.08] overflow-hidden">
                  <div className="h-full rounded-full bg-black" style={{ width: `${Math.max(2, (u.value / u.max) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 pt-4 border-t border-black/8 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--sun)' }} />
              <span className="text-[12.5px] font-bold">Free plan</span>
            </div>
            <span className="text-[11px] opacity-40 uppercase tracking-[0.15em]">Active</span>
          </div>
        </section>
      </div>
    </div>
  )
}

/* ── Shared route header ───────────────────────────────────── */
function RouteHeader({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return (
    <header className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-[0.28em] opacity-40 font-bold mb-3">{eyebrow}</div>
        <h2 className="font-black tracking-[-0.045em] leading-[0.92] text-[clamp(36px,4.5vw,56px)]">{title}</h2>
        <p className="mt-2 text-[14px] opacity-55">{sub}</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button className="h-8 w-8 grid place-items-center rounded-md border border-black/10 opacity-55 hover:opacity-100 transition" aria-label="Refresh">
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.8} />
        </button>
        <button className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-black text-white text-[12.5px] font-semibold hover:opacity-90">
          <Plus className="h-3.5 w-3.5" strokeWidth={2.4} /> New
        </button>
      </div>
    </header>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * FOOTER SPLASH
 * ═══════════════════════════════════════════════════════════════════════════ */
function FooterSplash() {
  return (
    <section className="relative mt-20 overflow-hidden">
      <div
        className="relative h-[460px]"
        style={{ background: 'linear-gradient(160deg, oklch(0.22 0.04 145) 0%, oklch(0.18 0.03 60) 50%, oklch(0.14 0.02 30) 100%)' }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_80%,oklch(0.55_0.08_145/0.15)_0%,transparent_60%)]" aria-hidden />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_20%,oklch(0.82_0.15_75/0.08)_0%,transparent_50%)]" aria-hidden />
        <div className="relative max-w-[1400px] mx-auto px-8 h-full flex flex-col justify-end pb-14">
          <div className="text-[10px] uppercase tracking-[0.32em] text-white/60 font-bold mb-4">
            Built in Nairobi · for the rest of us
          </div>
          <h2 className="font-black tracking-[-0.05em] leading-[0.88] text-white text-[clamp(56px,9vw,140px)] max-w-[14ch]">
            The first{' '}
            <em style={{ fontStyle: 'italic', fontFamily: 'Georgia, serif', fontWeight: 400 }}>Cloudflare</em>
            <br /> of Kenya.
          </h2>
        </div>
      </div>

      <div className="bg-black text-white">
        <div className="max-w-[1400px] mx-auto px-8 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-[12.5px]">
          {[
            { h: 'Build',   items: ['Dashboard', 'Deployments', 'Pipelines', 'Console'] },
            { h: 'Run',     items: ['Domains', 'Email', 'Monitoring', 'Workflows'] },
            { h: 'Account', items: ['Team', 'Billing', 'API Keys', 'Settings'] },
            { h: 'More',    items: ['Docs', 'Status', 'Changelog', 'Support'] },
          ].map((col) => (
            <div key={col.h}>
              <div className="text-[10px] uppercase tracking-[0.22em] text-white/40 font-bold mb-3">{col.h}</div>
              <ul className="space-y-1.5">
                {col.items.map((item) => (
                  <li key={item}><a href="#" className="text-white/70 hover:text-white transition">{item}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * SOURCE REFERENCE
 * ═══════════════════════════════════════════════════════════════════════════ */
const SOURCE_NOTE = `# Savannah Cloud console — design contract

## Tokens
bg        var(--cream)   oklch(0.975 0.012 85)
accent    var(--sun)     oklch(0.82 0.15 75)    ← ONE accent per surface
positive  var(--herb)    oklch(0.55 0.08 145)   ← live / success only
border    black/8        (rgba(0,0,0,0.08))
font      system-ui / Inter  700–900 for display

## Rules
- Monochrome first. --sun (amber) and --herb (sage) are the ONLY colours.
- Cards: rounded-2xl, border border-black/8, bg-white, no shadows.
- Display: font-black tracking-[-0.045em] leading-[0.92].
- Labels: 10–11px UPPERCASE tracking-[0.22em] font-bold opacity-40.
- Active nav: bg-black/[0.05] + 2px --sun left rail + font-semibold.
- Numbers: tabular-nums always. No raw hex colours outside token system.

## Routes
/dashboard    KPI tiles · bar chart · job-type donut · recent jobs table
/deployments  recent deploys (name, sha, branch, age, status)
/pipelines    CI workflow grid (status, duration, run #)
/domains      DNS zone list (records, SSL state, proxied flag)
/email        3-pane inbox (icon rail · folders · list · reader)
/billing      invoice list + plan/usage bars
`

function SourceReference() {
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(true)
  const copy = async () => {
    await navigator.clipboard.writeText(SOURCE_NOTE)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  return (
    <section className="mt-12 rounded-2xl border border-black/10 bg-black text-white overflow-hidden">
      <header className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[10px] uppercase tracking-[0.22em] text-white/50 font-bold">design-contract.md</span>
          <span className="text-[11px] text-white/35 hidden sm:inline">paste into Claude before touching the console</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={copy} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-bold text-white/75 hover:bg-white/10 transition">
            {copied ? <Check className="h-3.5 w-3.5" style={{ color: 'var(--sun)' }} /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button onClick={() => setOpen((o) => !o)} className="h-7 w-7 grid place-items-center rounded-md text-white/55 hover:bg-white/10 transition" aria-label="Toggle">
            <ChevronDown className={`h-3.5 w-3.5 transition ${open ? '' : '-rotate-90'}`} />
          </button>
        </div>
      </header>
      {open && (
        <pre className="px-5 py-5 text-[12px] leading-[1.7] font-mono text-white/80 overflow-auto whitespace-pre">
{SOURCE_NOTE}
        </pre>
      )}
      <footer className="border-t border-white/10 px-5 py-3 text-[11px] text-white/40 inline-flex items-center gap-1.5">
        <TrendingUp className="h-3 w-3" /> Source: <span className="font-mono text-white/65">src/pages/ConsolePreview.tsx</span>
      </footer>
    </section>
  )
}
