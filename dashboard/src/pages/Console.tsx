import { useState, useRef, useEffect, KeyboardEvent } from 'react'
import { Terminal as TerminalIcon, Trash2 } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'

type LineKind = 'in' | 'out' | 'err' | 'info' | 'ok'
interface Line { kind: LineKind; text: string }

const PROMPT_HINT = `Savannah Cloud Console — type "help" for commands.`

export default function Console() {
  const { user, org } = useAuth()
  const [lines, setLines] = useState<Line[]>([{ kind: 'info', text: PROMPT_HINT }])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<string[]>([])
  const [histIdx, setHistIdx] = useState(-1)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const slug = org?.slug || 'savannah'

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lines, busy])

  function push(...newLines: Line[]) {
    setLines(prev => [...prev, ...newLines])
  }

  function out(text: string) { return { kind: 'out' as const, text } }
  function ok(text: string) { return { kind: 'ok' as const, text } }
  function err(text: string) { return { kind: 'err' as const, text } }

  async function run(raw: string) {
    const cmd = raw.trim()
    push({ kind: 'in', text: `${slug} $ ${cmd}` })
    if (!cmd) return

    setHistory(prev => [cmd, ...prev].slice(0, 100))
    setHistIdx(-1)

    const [name, ...args] = cmd.split(/\s+/)
    setBusy(true)
    try {
      await dispatch(name.toLowerCase(), args)
    } catch (e: any) {
      push(err(`✗ ${typeof e === 'string' ? e : e?.message || 'command failed'}`))
    } finally {
      setBusy(false)
    }
  }

  async function dispatch(name: string, args: string[]) {
    switch (name) {
      case 'help':
        push(
          out('Available commands:'),
          out('  help                       Show this help'),
          out('  clear                      Clear the screen'),
          out('  whoami                     Show current user & org'),
          out('  status                     Platform component health'),
          out('  usage                      Account usage metrics'),
          out('  deployments | deploy ls    List deployments'),
          out('  deploy new <repo> [branch] Create a deployment'),
          out('  deploy rm <id>             Delete a deployment'),
          out('  keys | apikeys             List API keys'),
          out('  key new <name>             Create an API key'),
          out('  key rm <id>                Revoke an API key'),
          out('  domains                    List custom domains'),
          out('  dns <hostname>             List DNS records for a zone'),
          out('  members | team             List org members'),
          out('  sms <to> <message...>      Send an SMS'),
          out('  version                    Console version'),
        )
        return

      case 'clear':
        setLines([])
        return

      case 'version':
        push(out('Savannah Cloud Console v2.0.0 (web)'))
        return

      case 'whoami':
        push(
          out(`user:  ${user?.email ?? '—'}`),
          out(`role:  ${user?.role ?? '—'}`),
          out(`org:   ${org?.name ?? '—'} (${slug})`),
        )
        return

      case 'status': {
        const s = await api.status()
        push(ok('Platform status:'))
        for (const c of s.components) {
          const mark = c.status === 'operational' ? '●' : '✗'
          push(out(`  ${mark} ${c.name.padEnd(40)} ${c.status}`))
        }
        return
      }

      case 'usage': {
        const u = await api.usage()
        push(
          ok('Usage:'),
          out(`  jobs total:      ${u.jobs_total}`),
          out(`  jobs completed:  ${u.jobs_completed}`),
          out(`  jobs failed:     ${u.jobs_failed}`),
          out(`  emails sent:     ${u.emails_sent}`),
          out(`  api calls:       ${u.api_calls}`),
          out(`  storage:         ${formatBytes(u.storage_bytes)}`),
        )
        return
      }

      case 'deployments':
        return listDeployments()

      case 'deploy': {
        const sub = (args[0] || '').toLowerCase()
        if (sub === 'ls' || sub === '') return listDeployments()
        if (sub === 'new') {
          const repo = args[1]
          if (!repo) { push(err('usage: deploy new <repo> [branch]')); return }
          const d = await api.createDeployment({ repo, branch: args[2] })
          push(ok(`✓ created deployment ${d.id} (${d.status})`))
          return
        }
        if (sub === 'rm') {
          const id = args[1]
          if (!id) { push(err('usage: deploy rm <id>')); return }
          await api.deleteDeployment(id)
          push(ok(`✓ deleted deployment ${id}`))
          return
        }
        push(err(`unknown deploy subcommand: ${sub}`))
        return
      }

      case 'keys':
      case 'apikeys':
        return listKeys()

      case 'key': {
        const sub = (args[0] || '').toLowerCase()
        if (sub === 'ls' || sub === '') return listKeys()
        if (sub === 'new') {
          const keyName = args.slice(1).join(' ')
          if (!keyName) { push(err('usage: key new <name>')); return }
          const res = await api.createAPIKey(keyName)
          push(ok(`✓ created key "${res.key.name}"`), out(`  ${res.raw_key}`), { kind: 'info', text: '  (copy now — it will not be shown again)' })
          return
        }
        if (sub === 'rm') {
          const id = args[1]
          if (!id) { push(err('usage: key rm <id>')); return }
          await api.deleteAPIKey(id)
          push(ok(`✓ revoked key ${id}`))
          return
        }
        push(err(`unknown key subcommand: ${sub}`))
        return
      }

      case 'domains': {
        const list = await api.listDomains()
        if (!list.length) { push(out('(no custom domains)')); return }
        push(ok(`${list.length} domain(s):`))
        for (const d of list) push(out(`  ${d.hostname.padEnd(30)} ${d.verified ? 'verified' : 'pending'}`))
        return
      }

      case 'dns': {
        const host = args[0]
        if (!host) { push(err('usage: dns <hostname>')); return }
        const records = await api.listDNSRecords(host)
        if (!records.length) { push(out('(no records)')); return }
        push(ok(`DNS records for ${host}:`))
        for (const r of records) {
          const contents = r.records.map(x => x.content).join(', ')
          push(out(`  ${r.type.padEnd(6)} ${r.name.padEnd(24)} ${contents}`))
        }
        return
      }

      case 'members':
      case 'team': {
        const members = await api.listMembers()
        push(ok(`${members.length} member(s):`))
        for (const m of members) push(out(`  ${m.email.padEnd(32)} ${m.role}`))
        return
      }

      case 'sms': {
        const to = args[0]
        const message = args.slice(1).join(' ')
        if (!to || !message) { push(err('usage: sms <to> <message...>')); return }
        await api.sendSMS(to, message)
        push(ok(`✓ SMS queued to ${to}`))
        return
      }

      default:
        push(err(`command not found: ${name} — type "help"`))
    }
  }

  async function listDeployments() {
    const list = await api.listDeployments()
    if (!list.length) { push(out('(no deployments)')); return }
    push(ok(`${list.length} deployment(s):`))
    for (const d of list) {
      push(out(`  ${d.id.slice(0, 8)}  ${(d.name || d.repo).padEnd(28)} ${d.status.padEnd(10)} ${d.url || ''}`))
    }
  }

  async function listKeys() {
    const list = await api.listAPIKeys()
    if (!list.length) { push(out('(no API keys)')); return }
    push(ok(`${list.length} key(s):`))
    for (const k of list) {
      push(out(`  ${k.id.slice(0, 8)}  ${(k.name || '—').padEnd(24)} ${(k.prefix || '').padEnd(12)} [${k.scopes.join(',')}]`))
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !busy) {
      const val = input
      setInput('')
      run(val)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (history.length === 0) return
      const next = Math.min(histIdx + 1, history.length - 1)
      setHistIdx(next)
      setInput(history[next])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = histIdx - 1
      if (next < 0) { setHistIdx(-1); setInput(''); return }
      setHistIdx(next)
      setInput(history[next])
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault()
      setLines([])
    }
  }

  const colorFor: Record<LineKind, string> = {
    in: 'text-emerald-300',
    out: 'text-slate-300',
    err: 'text-rose-400',
    info: 'text-slate-500',
    ok: 'text-emerald-400',
  }

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6 sm:mb-8 gap-3">
        <div>
          <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Console</h1>
          <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Run live commands against your Savannah Cloud account</p>
        </div>
        <button
          onClick={() => setLines([])}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-ink-tertiary hover:text-ink hover:bg-surface border border-border transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          <span className="hidden sm:inline">Clear</span>
        </button>
      </div>

      <div
        className="bg-[#0c0f14] rounded-xl border border-border overflow-hidden shadow-2xl"
        onClick={() => inputRef.current?.focus()}
      >
        <div className="bg-[#161b22] px-4 py-3 flex items-center gap-3 border-b border-white/5">
          <div className="flex gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500/80" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
            <div className="w-3 h-3 rounded-full bg-green-500/80" />
          </div>
          <span className="text-slate-400 text-xs font-mono flex items-center gap-1.5">
            <TerminalIcon className="w-3.5 h-3.5" /> {slug}@savannah-cloud
          </span>
        </div>

        <div className="p-4 font-mono text-[13px] leading-relaxed h-[60vh] overflow-y-auto">
          {lines.map((l, i) => (
            <div key={i} className={`whitespace-pre-wrap break-words ${colorFor[l.kind]}`}>{l.text}</div>
          ))}

          <div className="flex items-center gap-2 mt-1">
            <span className="text-emerald-400 flex-shrink-0">{slug} $</span>
            <input
              ref={inputRef}
              autoFocus
              value={input}
              disabled={busy}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              spellCheck={false}
              autoComplete="off"
              className="flex-1 bg-transparent text-slate-200 outline-none caret-emerald-400 disabled:opacity-50"
            />
            {busy && <span className="text-slate-500 animate-pulse">running…</span>}
          </div>
          <div ref={endRef} />
        </div>
      </div>

      <p className="text-ink-tertiary text-xs mt-3">
        Tip: use <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-[11px]">↑</kbd> / <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-[11px]">↓</kbd> for history, <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-[11px]">Ctrl+L</kbd> to clear.
      </p>
    </div>
  )
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}
