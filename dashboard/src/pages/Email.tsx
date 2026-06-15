import { useState, useEffect, FormEvent } from 'react'
import {
  Mail, Send, FileText, Trash2, Plus, Search, Reply,
  Forward, Trash, Settings, Star, X, Inbox as InboxIcon,
} from 'lucide-react'
import { api } from '../lib/api'
import { useToast } from '../components/ui/Toast'

type Folder = 'inbox' | 'sent' | 'drafts' | 'deleted'
type EmailFilter = 'all' | 'read' | 'unread'

interface EmailItem {
  id: string
  from: string
  to: string
  subject: string
  preview: string
  body: string
  date: Date
  read: boolean
  folder: Folder
}

const AV_COLORS = ['#6366f1','#8b5cf6','#ec4899','#f59e0b','#10b981','#3b82f6','#ef4444','#14b8a6']
const avatarBg = (s: string) => { let h = 0; for (const c of s) h = c.charCodeAt(0) + ((h << 5) - h); return AV_COLORS[Math.abs(h) % AV_COLORS.length] }
const initials = (s: string) => (s.split('@')[0] || s).slice(0, 2).toUpperCase()
const timeAgo = (d: Date) => {
  const ms = Date.now() - d.getTime()
  if (ms < 3600000) return `${Math.max(1, Math.floor(ms / 60000))}m`
  if (ms < 86400000) return `${Math.floor(ms / 3600000)}h`
  return d.toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

type MobileView = 'folders' | 'list' | 'detail'

// Persist the sent-mail cache per organization in localStorage so it survives
// page refreshes AND logout/login (sessionStorage was wiped on both).
function emailCacheKey(): string {
  try {
    const o = JSON.parse(localStorage.getItem('sc_org') || 'null')
    return o?.id ? `sc_sent_emails_${o.id}` : 'sc_sent_emails'
  } catch {
    return 'sc_sent_emails'
  }
}

export default function Email() {
  const { toast } = useToast()
  const [folder, setFolder] = useState<Folder>('inbox')
  const [filter, setFilter] = useState<EmailFilter>('all')
  const [mobileView, setMobileView] = useState<MobileView>('list')
  const [emails, setEmails] = useState<EmailItem[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(emailCacheKey()) ?? '[]')
      return raw.map((e: any) => ({ ...e, date: new Date(e.date) }))
    } catch { return [] }
  })
  const [selected, setSelected] = useState<EmailItem | null>(null)
  const [search, setSearch] = useState('')
  const [composing, setComposing] = useState(false)
  const [form, setForm] = useState({ to: '', from: 'Savannah Cloud <noreply@savannahcloud.com>', subject: '', body: '' })
  const [senderOptions, setSenderOptions] = useState<string[]>(['Savannah Cloud <noreply@savannahcloud.com>'])
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    api.listDomains()
      .then(domains => {
        const verified = domains.filter(d => d.verified)
        if (verified.length > 0) {
          const extras = verified.map(d => `Savannah Cloud <noreply@${d.hostname}>`)
          setSenderOptions(['Savannah Cloud <noreply@savannahcloud.com>', ...extras])
        }
      })
      .catch((err: any) => {
        const msg = typeof err === 'string' ? err : err?.message || 'Failed to load domains'
        console.error(msg)
      })
  }, [])

  useEffect(() => {
    setLoading(true)
    // Source of truth is the backend: fetch every send_email job regardless of
    // status so the list reliably repopulates after a refresh or re-login.
    api.listJobs()
      .then(jobs => {
        const sent: EmailItem[] = (jobs ?? [])
          .filter(j => j.type === 'send_email')
          .map(j => {
            let p: Record<string, string> = {}
            try { p = typeof j.payload === 'string' ? JSON.parse(j.payload) : (j.payload as any) ?? {} } catch {}
            return {
              id: j.id,
              from: p.from ?? 'noreply@savannahcloud.com',
              to: p.to ?? '—',
              subject: p.subject ?? '(no subject)',
              preview: (p.body ?? '').slice(0, 90),
              body: p.body ?? p.html ?? '',
              date: new Date(j.created_at ?? Date.now()),
              read: true,
              folder: 'sent' as Folder,
            }
          })
        setEmails(prev => {
          // merge fetched with any optimistic entries, dedupe by id
          const ids = new Set(sent.map(e => e.id))
          const optimistic = prev.filter(e => !ids.has(e.id))
          const merged = [...sent, ...optimistic]
          try { localStorage.setItem(emailCacheKey(), JSON.stringify(merged)) } catch {}
          return merged
        })
      })
      .catch((err: any) => {
        const msg = typeof err === 'string' ? err : err?.message || 'Failed to load emails'
        console.error(msg)
      })
      .finally(() => setLoading(false))
  }, [])

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    setSending(true)
    try {
      await api.pushJob({ type: 'send_email', payload: { to: form.to, from: form.from, subject: form.subject, body: form.body } })
      toast(`Email queued to ${form.to}`, 'success')
      const sent: EmailItem = {
        id: `opt-${Date.now()}`, from: form.from,
        to: form.to, subject: form.subject,
        preview: form.body.slice(0, 90), body: form.body,
        date: new Date(), read: true, folder: 'sent',
      }
      setEmails(prev => {
        const next = [sent, ...prev]
        try { localStorage.setItem(emailCacheKey(), JSON.stringify(next)) } catch {}
        return next
      })
      setForm(f => ({ ...f, to: '', subject: '', body: '' }))
      setComposing(false)
      setFolder('sent')
      setSelected(sent)
      setMobileView('detail')
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setSending(false)
    }
  }

  const navFolders = [
    { key: 'inbox' as Folder, icon: InboxIcon, label: 'Inbox',   count: emails.filter(e => e.folder === 'inbox' && !e.read).length },
    { key: 'sent'  as Folder, icon: Send,      label: 'Sent',    count: 0 },
    { key: 'drafts' as Folder, icon: FileText, label: 'Drafts',  count: 0 },
    { key: 'deleted' as Folder, icon: Trash2,  label: 'Deleted', count: 0 },
  ]

  const listEmails = emails
    .filter(e => e.folder === folder)
    .filter(e => filter === 'read' ? e.read : filter === 'unread' ? !e.read : true)
    .filter(e => !search || [e.subject, e.to, e.from].some(f => f.toLowerCase().includes(search.toLowerCase())))

  const orgInitials = (form.from.split('<')[0].trim().slice(0, 2) || 'SC').toUpperCase()

  return (
    <div
      className="flex overflow-hidden rounded-2xl border border-black/10 bg-white shadow-card"
      style={{ height: 'calc(100vh - 140px)' }}
    >
      {/* ── 1. DARK ICON RAIL (64px) ──────────────────────── */}
      <div className="hidden md:flex flex-shrink-0 w-16 bg-black text-white flex-col items-center py-4 gap-3">
        <div className="h-8 w-8 rounded-full bg-white/10 grid place-items-center font-black text-[12px] select-none">
          {orgInitials}
        </div>
        <div className="h-px w-6 bg-white/15 my-1" />
        {([
          { icon: InboxIcon, key: 'inbox'   as Folder },
          { icon: Send,      key: 'sent'    as Folder },
          { icon: FileText,  key: 'drafts'  as Folder },
          { icon: Trash2,    key: 'deleted' as Folder },
          { icon: Star,      key: null },
          { icon: Settings,  key: null },
        ] as const).map(({ icon: Ic, key }, i) => (
          <button
            key={i}
            onClick={() => key && (setFolder(key), setSelected(null))}
            className={`h-9 w-9 grid place-items-center rounded-lg transition ${
              key && folder === key ? 'bg-white/15 text-white' : 'text-white/45 hover:text-white hover:bg-white/10'
            }`}
          >
            <Ic className="h-4 w-4" strokeWidth={1.7} />
          </button>
        ))}
        <div className="flex-1" />
        <button
          onClick={() => { setComposing(true); setSelected(null) }}
          className="h-9 w-9 grid place-items-center rounded-lg bg-white/15 hover:bg-white/25 transition"
          title="Compose"
        >
          <Plus className="h-4 w-4" strokeWidth={2.2} />
        </button>
      </div>

      {/* ── 2. FOLDERS PANE (220px) ──────────────────────── */}
      <div className={`flex-shrink-0 border-r border-black/8 flex flex-col
        ${mobileView === 'folders' ? 'flex w-full md:w-[220px]' : 'hidden md:flex md:w-[220px]'}`}>
        <div className="px-5 pt-5 pb-4">
          <h3 className="font-black tracking-[-0.03em] text-[22px] leading-none">Email</h3>
        </div>
        <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
          {navFolders.map(f => (
            <button
              key={f.key}
              onClick={() => { setFolder(f.key); setSelected(null); setMobileView('list') }}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] transition text-left ${
                folder === f.key
                  ? 'bg-black/[0.05] text-ink font-semibold'
                  : 'text-ink-tertiary hover:bg-black/[0.03] hover:text-ink'
              }`}
            >
              <f.icon className="h-[15px] w-[15px] flex-shrink-0" strokeWidth={1.7} />
              <span className="flex-1">{f.label}</span>
              {f.count > 0 && (
                <span className="text-[10px] tabular-nums bg-black text-white rounded px-1.5 py-0.5 font-bold">{f.count}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="px-3 pb-4 pt-3 border-t border-black/8">
          <button
            onClick={() => { setComposing(true); setSelected(null); setMobileView('detail') }}
            className="w-full flex items-center justify-center gap-2 h-9 rounded-md bg-black text-white text-[12.5px] font-semibold hover:opacity-90 transition"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.2} /> Compose
          </button>
        </div>
      </div>

      {/* ── 3. EMAIL LIST (280px) ─────────────────────────── */}
      <div className={`flex-shrink-0 border-r border-black/8 flex flex-col
        ${mobileView === 'list' ? 'flex w-full md:w-[280px]' : 'hidden md:flex md:w-[280px]'}`}>
        <div className="px-4 pt-4 pb-3 border-b border-black/8">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-black text-[16px] tracking-tight">
              {navFolders.find(f => f.key === folder)?.label}
            </h3>
            <button
              onClick={() => { setComposing(true); setSelected(null); setMobileView('detail') }}
              className="h-7 w-7 grid place-items-center rounded-full bg-black text-white"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-disabled" />
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search"
              className="w-full h-8 rounded-md bg-black/[0.04] pl-8 pr-2 text-[12px] outline-none placeholder:text-ink-disabled"
            />
          </div>
        </div>
        <ul className="flex-1 overflow-y-auto divide-y divide-black/[0.05]">
          {loading ? (
            <li className="flex items-center justify-center h-32 text-ink-tertiary text-sm">Loading…</li>
          ) : listEmails.length === 0 ? (
            <li className="flex flex-col items-center justify-center h-40 text-center px-4 gap-2">
              <InboxIcon className="w-8 h-8 text-ink-disabled" />
              <p className="text-ink-tertiary text-sm">
                {folder === 'inbox' ? 'No incoming emails yet' : `Nothing in ${navFolders.find(f => f.key === folder)?.label.toLowerCase()}`}
              </p>
            </li>
          ) : listEmails.map(email => (
            <li key={email.id}>
              <button
                onClick={() => { setSelected(email); setComposing(false); setMobileView('detail'); setEmails(prev => prev.map(e => e.id === email.id ? { ...e, read: true } : e)) }}
                className={`w-full text-left px-4 py-3 transition ${
                  selected?.id === email.id
                    ? 'border-l-2 border-l-[var(--sun)] bg-[oklch(0.82_0.15_75/0.08)]'
                    : 'hover:bg-black/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    {!email.read && <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--herb)' }} />}
                    <span className={`text-[12.5px] truncate ${!email.read ? 'font-bold text-ink' : 'font-medium text-ink-secondary'}`}>
                      {folder === 'sent' ? email.to : email.from}
                    </span>
                  </span>
                  <span className="text-[10.5px] text-ink-disabled shrink-0 tabular-nums">{timeAgo(email.date)}</span>
                </div>
                <p className={`text-[12px] truncate ${!email.read ? 'font-semibold text-ink' : 'text-ink-secondary'}`}>{email.subject}</p>
                <p className="text-[11.5px] text-ink-tertiary truncate mt-0.5">{email.preview || '(empty)'}</p>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* ── 4. READER / COMPOSE (flex-1) ─────────────────── */}
      <div className={`flex-col flex-1 overflow-hidden bg-white
        ${mobileView === 'detail' || composing ? 'flex' : 'hidden md:flex'}`}>
        {composing ? (
          <>
            <div className="flex items-center justify-between px-5 py-3 border-b border-black/8">
              <span className="text-[13px] font-semibold text-ink">New Message</span>
              <button onClick={() => { setComposing(false); setMobileView('list') }} className="text-ink-tertiary hover:text-ink transition">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSend} className="flex flex-col flex-1 overflow-hidden">
              <select value={form.from} onChange={e => setForm(f => ({ ...f, from: e.target.value }))}
                className="px-5 py-3 text-[13px] border-b border-black/8 bg-transparent text-ink outline-none cursor-pointer">
                {senderOptions.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
              <input value={form.to} onChange={e => setForm(f => ({ ...f, to: e.target.value }))}
                required type="email" placeholder="To"
                className="px-5 py-3 text-[13px] border-b border-black/8 bg-transparent text-ink placeholder:text-ink-disabled outline-none" />
              <input value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                required placeholder="Subject"
                className="px-5 py-3 text-[13px] border-b border-black/8 bg-transparent text-ink placeholder:text-ink-disabled outline-none" />
              <textarea value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
                required placeholder="Write your message here…"
                className="flex-1 px-5 py-4 text-[13px] bg-transparent text-ink placeholder:text-ink-disabled outline-none resize-none" />
              <div className="flex items-center justify-between px-5 py-3 border-t border-black/8">
                <button type="submit" disabled={sending}
                  className="flex items-center gap-2 bg-black text-white px-5 py-2 rounded-md text-[12.5px] font-semibold hover:opacity-90 transition disabled:opacity-50">
                  {sending ? 'Sending…' : <><Send className="w-3.5 h-3.5" /> Send</>}
                </button>
                <button type="button" onClick={() => setComposing(false)} className="text-ink-tertiary hover:text-red-400 transition p-2">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </form>
          </>
        ) : !selected ? (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3 text-ink-tertiary">
            <Mail className="w-8 h-8 text-ink-disabled" />
            <p className="text-[13px] font-semibold text-ink">Select an email</p>
            <p className="text-[12px] text-ink-tertiary">or</p>
            <button onClick={() => setComposing(true)}
              className="flex items-center gap-2 border border-black/10 text-ink-secondary px-4 py-2 rounded-md text-[12.5px] font-medium hover:bg-black/[0.03] transition">
              <Plus className="w-3.5 h-3.5" /> Compose new email
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-end gap-1 px-4 py-3 border-b border-black/8 text-ink-tertiary">
              {([Reply, Forward, Star, Trash] as const).map((Ic, i) => (
                <button key={i}
                  onClick={i === 3 ? () => { setEmails(prev => prev.filter(e => e.id !== selected.id)); setSelected(null) } : undefined}
                  className="h-8 w-8 grid place-items-center rounded-md hover:bg-black/[0.04] hover:text-ink transition">
                  <Ic className="h-3.5 w-3.5" strokeWidth={1.7} />
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <h1 className="font-black tracking-[-0.02em] text-[20px] mb-5 text-ink">{selected.subject}</h1>
              <div className="flex items-start gap-3 pb-5 border-b border-black/8">
                <div className="h-10 w-10 rounded-full grid place-items-center text-white text-[13px] font-bold flex-shrink-0"
                  style={{ background: avatarBg(selected.from) }}>
                  {initials(selected.from)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-ink">{selected.from}</p>
                  <p className="text-[11.5px] text-ink-tertiary mt-0.5">
                    To: <span className="text-ink-secondary">{selected.to}</span>
                    &nbsp;·&nbsp;{selected.date.toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </div>
              </div>
              <div className="mt-5 text-[13.5px] text-ink leading-[1.65] whitespace-pre-wrap">
                {selected.body || '(empty body)'}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
