import { useEffect, useMemo, useRef, useState } from 'react'
import { Bell, CheckCircle2, XCircle, Loader2, Rocket, X, Inbox } from 'lucide-react'
import { api } from '../lib/api'
import type { Deployment, Job } from '../types'

interface Notification {
  id: string
  title: string
  body: string
  time: string
  kind: 'success' | 'failed' | 'building' | 'info'
}

const READ_KEY = 'sc_notif_read'

function readSet(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? '[]')) } catch { return new Set() }
}

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

const kindIcon = {
  success:  { Icon: CheckCircle2, cls: 'text-emerald-600 bg-emerald-500/15' },
  failed:   { Icon: XCircle,      cls: 'text-red-600 bg-red-500/15' },
  building: { Icon: Loader2,      cls: 'text-blue-600 bg-blue-500/15' },
  info:     { Icon: Rocket,       cls: 'text-accent bg-accent-bg' },
}

export default function NotificationCenter() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notification[]>([])
  const [read, setRead] = useState<Set<string>>(readSet)
  const [selected, setSelected] = useState<Notification | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const [deps, jobs] = await Promise.all([
          api.listDeployments().catch(() => [] as Deployment[]),
          api.listJobs().catch(() => [] as Job[]),
        ])
        if (!alive) return
        const n: Notification[] = []
        for (const d of deps ?? []) {
          if (d.status === 'live')      n.push({ id: `dep-${d.id}-${d.updated_at}`, kind: 'success',  title: `Deployment successful`, body: `${d.name} is live at ${d.url}`, time: d.updated_at })
          else if (d.status === 'failed')   n.push({ id: `dep-${d.id}-${d.updated_at}`, kind: 'failed',   title: `Deployment failed`, body: `${d.name} (${d.repo}@${d.branch}) failed to build. Check the build logs.`, time: d.updated_at })
          else if (d.status === 'building') n.push({ id: `dep-${d.id}-${d.updated_at}`, kind: 'building', title: `Deployment building`, body: `${d.name} is building from ${d.branch}…`, time: d.updated_at })
        }
        for (const j of (jobs ?? []).slice(0, 20)) {
          if (j.status === 'failed') n.push({ id: `job-${j.id}`, kind: 'failed', title: `Job failed: ${j.type}`, body: `Job ${j.id.slice(0, 8)} failed after ${j.retries}/${j.max_retries} retries.`, time: j.updated_at })
        }
        n.sort((a, b) => +new Date(b.time) - +new Date(a.time))
        setItems(n.slice(0, 30))
      } catch { /* ignore */ }
    }
    load()
    const t = setInterval(load, 30000)
    return () => { alive = false; clearInterval(t) }
  }, [])

  const unread = useMemo(() => items.filter(i => !read.has(i.id)).length, [items, read])

  function markAll() {
    const next = new Set(items.map(i => i.id))
    setRead(next)
    try { localStorage.setItem(READ_KEY, JSON.stringify([...next])) } catch {}
  }

  function openItem(n: Notification) {
    setSelected(n)
    const next = new Set(read); next.add(n.id)
    setRead(next)
    try { localStorage.setItem(READ_KEY, JSON.stringify([...next])) } catch {}
  }

  return (
    <>
      {/* Bell */}
      <button
        onClick={() => setOpen(o => !o)}
        className="fixed top-3 right-4 md:top-4 md:right-6 z-50 w-10 h-10 rounded-full glass-frosted flex items-center justify-center text-ink-secondary hover:text-ink hover:-translate-y-0.5 transition-all"
        aria-label="Notifications"
      >
        <Bell className="w-4.5 h-4.5 w-[18px] h-[18px]" strokeWidth={2} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[10px] font-black flex items-center justify-center animate-pulse-dot">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => { setOpen(false); setSelected(null) }} />
          <div ref={panelRef} className="fixed top-16 right-4 md:right-6 z-50 w-[min(380px,calc(100vw-2rem))] max-h-[70vh] glass-frosted rounded-card overflow-hidden flex flex-col animate-scale-in">
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/60 flex items-center justify-between">
              <p className="text-ink font-bold text-sm flex items-center gap-2"><Inbox className="w-4 h-4" /> Notifications</p>
              <div className="flex items-center gap-2">
                {unread > 0 && (
                  <button onClick={markAll} className="text-[11px] font-semibold text-accent hover:text-accent-light">Mark all read</button>
                )}
                <button onClick={() => { setOpen(false); setSelected(null) }} className="text-ink-tertiary hover:text-ink"><X className="w-4 h-4" /></button>
              </div>
            </div>

            {/* Detail view */}
            {selected ? (
              <div className="p-4 overflow-y-auto">
                <button onClick={() => setSelected(null)} className="text-[11px] font-semibold text-ink-tertiary hover:text-ink mb-3">← Back</button>
                <div className="flex items-start gap-3">
                  {(() => { const { Icon, cls } = kindIcon[selected.kind]; return (
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${cls}`}><Icon className="w-4.5 h-4.5 w-[18px] h-[18px]" /></div>
                  )})()}
                  <div className="min-w-0">
                    <p className="text-ink font-bold text-sm">{selected.title}</p>
                    <p className="text-ink-tertiary text-[11px] mb-2">{timeAgo(selected.time)}</p>
                    <p className="text-ink-secondary text-sm leading-relaxed break-words">{selected.body}</p>
                  </div>
                </div>
              </div>
            ) : (
              /* List */
              <div className="overflow-y-auto divide-y divide-white/50">
                {items.length === 0 && (
                  <p className="p-6 text-center text-ink-tertiary text-sm">No notifications yet</p>
                )}
                {items.map(n => {
                  const { Icon, cls } = kindIcon[n.kind]
                  const isRead = read.has(n.id)
                  return (
                    <button key={n.id} onClick={() => openItem(n)}
                      className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-white/45 ${isRead ? 'opacity-65' : ''}`}>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${cls}`}>
                        <Icon className={`w-4 h-4 ${n.kind === 'building' ? 'animate-spin' : ''}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-ink text-[13px] font-semibold truncate">{n.title}</p>
                          <span className="text-ink-tertiary text-[10px] flex-shrink-0">{timeAgo(n.time)}</span>
                        </div>
                        <p className="text-ink-secondary text-xs truncate">{n.body}</p>
                      </div>
                      {!isRead && <span className="w-2 h-2 rounded-full bg-accent flex-shrink-0 mt-1.5" />}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </>
      )}
    </>
  )
}
