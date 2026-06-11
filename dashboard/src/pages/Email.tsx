import { useState, useEffect, FormEvent } from 'react'
import {
  Mail, Send, FileText, Trash2, Plus, Search, Reply,
  Forward, Trash, Settings, FolderPlus, Star, X, Inbox as InboxIcon, ChevronLeft,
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

  return (
    <div className="relative flex overflow-hidden rounded-xl border border-border shadow-card"
      style={{ height: 'calc(100vh - 160px)' }}
      // on md+ use 110px offset, on mobile account for top+bottom bars
    >

      {/* ── LEFT SIDEBAR ──────────────────────────────────── */}
      <div className={`flex-shrink-0 flex flex-col bg-surface rounded-l-xl
        ${mobileView === 'folders' ? 'flex w-full md:w-52' : 'hidden md:flex md:w-52'}`}>
        <div className="px-4 pt-5 pb-4 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center">
            <Mail className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="text-ink font-black text-base tracking-tight">Mail</span>
        </div>

        <div className="px-3 mb-4">
          <button onClick={() => { setComposing(true); setSelected(null) }}
            className="w-full flex items-center justify-center gap-2 bg-accent text-white rounded-xl py-2 text-sm font-semibold hover:bg-accent-light transition-colors">
            <Plus className="w-3.5 h-3.5" /> Compose
          </button>
        </div>

        <nav className="flex-1 px-2 space-y-0.5 overflow-y-auto">
          {navFolders.map(f => (
            <button key={f.key} onClick={() => { setFolder(f.key); setSelected(null); setMobileView('list') }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                folder === f.key ? 'bg-accent-bg text-accent' : 'text-ink-tertiary hover:text-ink-secondary hover:bg-surface-raised'
              }`}>
              <f.icon className="w-4 h-4 flex-shrink-0" />
              <span className="flex-1 text-left">{f.label}</span>
              {f.count > 0 && (
                <span className="bg-accent text-white text-xs font-bold rounded-full px-1.5 py-0.5 leading-none">
                  {f.count}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="px-3 pb-2 mt-2 border-t border-border pt-3">
          <div className="flex items-center justify-between px-1 mb-1.5">
            <span className="text-ink-tertiary text-xs font-bold uppercase tracking-wider">Folders</span>
            <button className="text-ink-tertiary hover:text-ink-secondary transition-colors"><Settings className="w-3 h-3" /></button>
          </div>
          <button className="w-full flex items-center gap-2 px-3 py-1.5 text-ink-tertiary hover:text-ink-secondary text-xs rounded-xl hover:bg-surface-raised transition-colors">
            <FolderPlus className="w-3.5 h-3.5" /> Add Folder
          </button>
        </div>

        <div className="p-3 border-t border-border">
          <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink-tertiary hover:text-ink-secondary hover:bg-surface-raised transition-colors">
            <Settings className="w-4 h-4" /><span>Settings</span>
          </button>
        </div>
      </div>

      {/* ── EMAIL LIST ─────────────────────────────────────── */}
      <div className={`flex-shrink-0 flex flex-col border-r border-border bg-surface overflow-hidden
        ${mobileView === 'list' ? 'flex w-full md:w-72' : 'hidden md:flex md:w-72'}`}>
        <div className="px-4 pt-4 pb-3 flex items-center gap-2 justify-between border-b border-border">
          <div className="flex items-center gap-1">
            <button onClick={() => setMobileView('folders')} className="md:hidden w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-ink font-black text-lg">{navFolders.find(f => f.key === folder)?.label}</h2>
          </div>
          <button onClick={() => { setComposing(true); setSelected(null) }}
            className="w-7 h-7 rounded-full bg-accent text-white flex items-center justify-center hover:bg-accent/90 transition-colors">
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="px-3 py-2.5 border-b border-border">
          <div className="flex items-center gap-2 bg-canvas rounded-xl px-3 py-1.5 border border-border">
            <Search className="w-3.5 h-3.5 text-ink-disabled flex-shrink-0" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search"
              className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-disabled outline-none" />
          </div>
        </div>

        <div className="flex border-b border-border px-3">
          {(['all', 'read', 'unread'] as EmailFilter[]).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`py-2 px-3 text-xs font-semibold capitalize transition-colors border-b-2 -mb-px ${
                filter === f ? 'border-accent text-accent' : 'border-transparent text-ink-tertiary hover:text-ink'
              }`}>
              {f}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-32 text-ink-tertiary text-sm">Loading…</div>
          ) : listEmails.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-center px-4 gap-2">
              <InboxIcon className="w-8 h-8 text-ink-disabled" />
              <p className="text-ink-tertiary text-sm">
                {folder === 'inbox' ? 'No incoming emails yet' : `Nothing in ${navFolders.find(f => f.key === folder)?.label.toLowerCase()}`}
              </p>
            </div>
          ) : (
            listEmails.map(email => (
              <button key={email.id}
                onClick={() => { setSelected(email); setComposing(false); setMobileView('detail'); setEmails(prev => prev.map(e => e.id === email.id ? { ...e, read: true } : e)) }}
                className={`w-full text-left flex gap-3 px-4 py-3.5 hover:bg-canvas transition-colors border-b border-border/40 ${
                  selected?.id === email.id ? 'bg-accent/5 border-l-2 border-l-accent' : ''
                }`}>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5"
                  style={{ background: avatarBg(folder === 'sent' ? email.to : email.from) }}>
                  {initials(folder === 'sent' ? email.to : email.from)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between mb-0.5 gap-1">
                    <span className={`text-sm truncate ${!email.read ? 'font-bold text-ink' : 'font-medium text-ink-secondary'}`}>
                      {folder === 'sent' ? email.to : email.from}
                    </span>
                    <span className="text-xs text-ink-disabled flex-shrink-0">{timeAgo(email.date)}</span>
                  </div>
                  <p className={`text-xs truncate mb-0.5 ${!email.read ? 'font-semibold text-ink' : 'text-ink-secondary'}`}>
                    {email.subject}
                  </p>
                  <p className="text-xs text-ink-tertiary truncate">{email.preview || '(empty)'}</p>
                </div>
                {!email.read && <div className="w-2 h-2 rounded-full bg-accent mt-2 flex-shrink-0" />}
              </button>
            ))
          )}
        </div>
      </div>

      {/* ── DETAIL / COMPOSE ──────────────────────────────── */}
      <div className={`flex-col bg-surface overflow-hidden flex-1
        ${mobileView === 'detail' || composing ? 'flex' : 'hidden md:flex'}`}>
        {composing ? (
          <>
            <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-surface">
              <div className="flex items-center gap-2">
                <button onClick={() => { setComposing(false); setMobileView('list') }} className="md:hidden text-ink-tertiary hover:text-ink transition-colors">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-ink font-semibold text-sm">New Message</span>
              </div>
              <button onClick={() => { setComposing(false); setMobileView('list') }} className="text-ink-tertiary hover:text-ink transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSend} className="flex flex-col flex-1 overflow-hidden">
              <select value={form.from} onChange={e => setForm(f => ({ ...f, from: e.target.value }))}
                className="px-5 py-3 text-sm border-b border-border bg-transparent text-ink outline-none cursor-pointer">
                {senderOptions.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
              <input value={form.to} onChange={e => setForm(f => ({ ...f, to: e.target.value }))}
                required type="email" placeholder="To"
                className="px-5 py-3 text-sm border-b border-border bg-transparent text-ink placeholder:text-ink-disabled outline-none" />
              <input value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                required placeholder="Subject"
                className="px-5 py-3 text-sm border-b border-border bg-transparent text-ink placeholder:text-ink-disabled outline-none" />
              <textarea value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
                required placeholder="Write your message here…"
                className="flex-1 px-5 py-4 text-sm bg-transparent text-ink placeholder:text-ink-disabled outline-none resize-none" />
              <div className="flex items-center justify-between px-5 py-3 border-t border-border">
                <button type="submit" disabled={sending}
                  className="flex items-center gap-2 bg-accent text-white px-5 py-2 rounded-xl text-sm font-semibold hover:bg-accent/90 transition-colors disabled:opacity-60">
                  {sending ? 'Sending…' : <><Send className="w-3.5 h-3.5" /> Send</>}
                </button>
                <button type="button" onClick={() => setComposing(false)}
                  className="text-ink-tertiary hover:text-red-400 transition-colors p-2">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </form>
          </>
        ) : !selected ? (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3">
            <div className="w-16 h-16 bg-canvas rounded-2xl flex items-center justify-center">
              <Mail className="w-8 h-8 text-ink-disabled" />
            </div>
            <div>
              <p className="text-ink font-bold">Select an email</p>
              <p className="text-ink-tertiary text-sm mt-0.5">Choose a message from the list to read it here</p>
            </div>
            <button onClick={() => setComposing(true)}
              className="mt-2 flex items-center gap-2 border border-border text-ink-secondary px-4 py-2 rounded-xl text-sm font-medium hover:bg-canvas transition-colors">
              <Plus className="w-3.5 h-3.5" /> Compose new email
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1 px-4 py-3 border-b border-border flex-wrap">
              <button onClick={() => setMobileView('list')} className="md:hidden flex items-center gap-1 px-2 py-1.5 rounded-xl text-sm text-ink-tertiary hover:bg-canvas transition-colors mr-1">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm text-ink-secondary hover:bg-canvas hover:text-ink transition-colors">
                <Reply className="w-3.5 h-3.5" /> Reply
              </button>
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm text-ink-secondary hover:bg-canvas hover:text-ink transition-colors">
                <Reply className="w-3.5 h-3.5 -scale-x-100" /> Reply all
              </button>
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm text-ink-secondary hover:bg-canvas hover:text-ink transition-colors">
                <Forward className="w-3.5 h-3.5" /> Forward
              </button>
              <div className="flex-1" />
              <button onClick={() => { setEmails(prev => prev.filter(e => e.id !== selected.id)); setSelected(null) }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm text-ink-secondary hover:bg-red-50 hover:text-red-500 transition-colors">
                <Trash className="w-3.5 h-3.5" /> Delete
              </button>
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm text-ink-secondary hover:bg-amber-50 hover:text-amber-500 transition-colors">
                <Star className="w-3.5 h-3.5" /> Star
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              <h1 className="text-xl font-black text-ink mb-5">{selected.subject}</h1>
              <div className="flex items-start gap-3 pb-5 border-b border-border">
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
                  style={{ background: avatarBg(selected.from) }}>
                  {initials(selected.from)}
                </div>
                <div>
                  <p className="text-sm font-bold text-ink">{selected.from}</p>
                  <p className="text-xs text-ink-tertiary mt-0.5">
                    To: <span className="text-ink-secondary">{selected.to}</span>
                    &nbsp;·&nbsp;{selected.date.toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </div>
              </div>
              <div className="mt-5 text-sm text-ink leading-relaxed whitespace-pre-wrap">
                {selected.body || '(empty body)'}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
