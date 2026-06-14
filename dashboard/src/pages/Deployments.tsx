import { useState, useEffect, useRef, FormEvent } from 'react'
import {
  GitBranch, Plus, ExternalLink, RefreshCw, Trash2, X, Rocket,
  AlertCircle, Loader2, CheckCircle2, XCircle, Clock, Terminal, KeyRound, Globe, Check, History, RotateCcw,
} from 'lucide-react'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import DropdownMenu from '../components/ui/DropdownMenu'
import { SkeletonTable } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'
import DeploymentLogs from '../components/DeploymentLogs'
import { api } from '../lib/api'
import type { Deployment } from '../types/index'

type StepStatus = 'pending' | 'active' | 'done' | 'failed'
interface BuildStep { key: string; label: string; status: StepStatus }

const STEPS = [
  { key: 'queued',   label: 'Queued',   hint: '' },
  { key: 'clone',    label: 'Clone',    hint: 'Cloning' },
  { key: 'install',  label: 'Install',  hint: 'Running npm install' },
  { key: 'build',    label: 'Build',    hint: 'Running npm run build' },
  { key: 'deploy',   label: 'Deploy',   hint: 'Deployed to' },
]

function parseSteps(logs: string, status: string): BuildStep[] {
  const started: Record<string, boolean> = { queued: true }
  for (const s of STEPS.slice(1)) if (logs.includes(s.hint)) started[s.key] = true
  if (status === 'live') started.deploy = true

  let lastIdx = 0
  for (let i = STEPS.length - 1; i >= 0; i--) if (started[STEPS[i].key]) { lastIdx = i; break }

  return STEPS.map(({ key, label }, i) => {
    let s: StepStatus = 'pending'
    if (started[key]) {
      if (status === 'live') s = 'done'
      else if (status === 'failed') s = i === lastIdx ? 'failed' : 'done'
      else s = i === lastIdx ? 'active' : 'done'
    }
    return { key, label, status: s }
  })
}

function errorSummary(logs: string): string {
  if (!logs) return 'Build failed — see logs for details.'
  if (logs.includes('heap out of memory')) return 'JavaScript heap out of memory — app bundle is too large for the current server RAM.'
  if (logs.includes('GITHUB_TOKEN')) return 'GitHub token not configured on the server.'
  if (logs.includes('not a Vite project')) return 'Repository does not appear to be a Vite project.'
  const lines = logs.split('\n').filter(Boolean)
  const err = lines.slice().reverse().find(l => /error|fatal/i.test(l) && !/warning/i.test(l))
  return err || lines[lines.length - 1] || 'Build failed.'
}

function statusVariant(s: string): 'active' | 'building' | 'pending' | 'failed' {
  if (s === 'live') return 'active'
  if (s === 'building') return 'building'
  if (s === 'queued') return 'pending'
  return 'failed'
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function Deployments() {
  const { toast } = useToast()
  const [deployments, setDeployments] = useState<Deployment[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [selected, setSelected] = useState<Deployment | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  async function load() {
    try {
      const list = await api.listDeployments()
      setDeployments(list)
    } catch {
      toast('Failed to load deployments', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    pollRef.current = setInterval(() => {
      setDeployments(prev => {
        const hasActive = prev.some(d => d.status === 'building' || d.status === 'queued')
        if (hasActive) load()
        return prev
      })
    }, 5000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [])

  function handleUpdate(fresh: Deployment) {
    setDeployments(p => p.map(d => d.id === fresh.id ? fresh : d))
    setSelected(prev => prev?.id === fresh.id ? fresh : prev)
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteDeployment(id)
      setDeployments(p => p.filter(d => d.id !== id))
      if (selected?.id === id) setSelected(null)
      toast('Deployment deleted', 'success')
    } catch {
      toast('Failed to delete deployment', 'error')
    }
  }

  async function handleRedeploy(d: Deployment) {
    try {
      const nd = await api.createDeployment({ repo: d.repo, branch: d.branch, slug: d.slug, name: d.name })
      setDeployments(p => [nd, ...p])
      setSelected(nd)
      toast('Redeploy queued', 'success')
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  return (
    <div className="max-w-5xl">
      <div className="flex items-start justify-between mb-6 sm:mb-8 gap-3">
        <div>
          <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Deployments</h1>
          <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Deploy Vite / React apps directly from GitHub</p>
        </div>
        <Button icon={<Plus className="w-4 h-4" />} onClick={() => setShowModal(true)}>
          <span className="hidden sm:inline">New deployment</span>
        </Button>
      </div>

      {loading ? <SkeletonTable rows={3} /> : deployments.length === 0 ? (
        <div className="bg-surface rounded-card border border-border p-12 text-center">
          <GitBranch className="w-10 h-10 text-ink-disabled mx-auto mb-3" />
          <p className="text-ink font-semibold mb-1">No deployments yet</p>
          <p className="text-ink-tertiary text-sm mb-5">Connect a GitHub repo to deploy your first Vite app.</p>
          <Button onClick={() => setShowModal(true)} icon={<Plus className="w-4 h-4" />}>New deployment</Button>
        </div>
      ) : (
        <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
          {/* Mobile card list */}
          <div className="sm:hidden divide-y divide-border">
            {deployments.map(d => {
              const isActive = d.status === 'building' || d.status === 'queued'
              return (
                <div key={d.id} onClick={() => setSelected(d)}
                  className={`flex items-center gap-3 px-4 py-4 cursor-pointer hover:bg-canvas/50 transition-colors ${isActive ? 'bg-amber-500/5' : ''}`}>
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    isActive ? 'bg-amber-500/20' : d.status === 'live' ? 'bg-accent/20' : d.status === 'failed' ? 'bg-danger/20' : 'bg-ink'
                  }`}>
                    {isActive ? <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />
                      : d.status === 'live' ? <CheckCircle2 className="w-4 h-4 text-accent" />
                      : d.status === 'failed' ? <XCircle className="w-4 h-4 text-danger" />
                      : <GitBranch className="w-4 h-4 text-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-ink text-sm font-semibold truncate">{d.name || d.repo}</p>
                    <p className="text-ink-tertiary text-xs truncate">{d.repo} · {d.branch}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <Badge variant={statusVariant(d.status)}>{d.status}</Badge>
                    <span className="text-ink-disabled text-[10px]">{fmtDate(d.created_at)}</span>
                  </div>
                </div>
              )
            })}
          </div>
          {/* Desktop table */}
          <table className="hidden sm:table w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-5 py-3 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Project</th>
                <th className="text-left px-5 py-3 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Branch</th>
                <th className="text-left px-5 py-3 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Status</th>
                <th className="text-left px-5 py-3 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Deployed</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {deployments.map(d => {
                const isActive = d.status === 'building' || d.status === 'queued'
                return (
                  <tr
                    key={d.id}
                    onClick={() => setSelected(d)}
                    className={`hover:bg-canvas/50 transition-colors cursor-pointer ${isActive ? 'bg-amber-500/5' : ''}`}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isActive ? 'bg-amber-500/20' : d.status === 'live' ? 'bg-accent/20' : d.status === 'failed' ? 'bg-danger/20' : 'bg-ink'}`}>
                          {isActive
                            ? <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />
                            : d.status === 'live'
                              ? <CheckCircle2 className="w-4 h-4 text-accent" />
                              : d.status === 'failed'
                                ? <XCircle className="w-4 h-4 text-danger" />
                                : <GitBranch className="w-4 h-4 text-white" />}
                        </div>
                        <div>
                          <p className="text-ink font-semibold">{d.name || d.repo}</p>
                          <div className="flex items-center gap-1 text-ink-tertiary text-xs">
                            <span>{d.repo}</span>
                            {d.status === 'live' && d.url && (
                              <a href={d.url} target="_blank" rel="noreferrer"
                                onClick={e => e.stopPropagation()}
                                className="hover:text-accent flex items-center gap-0.5 ml-1 text-accent">
                                <ExternalLink className="w-3 h-3" />
                                <span>{d.url.replace('https://', '')}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="flex items-center gap-1.5 text-ink-secondary">
                        <GitBranch className="w-3.5 h-3.5 text-ink-tertiary" />{d.branch}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <Badge variant={statusVariant(d.status)}>
                          {d.status.charAt(0).toUpperCase() + d.status.slice(1)}
                        </Badge>
                        {isActive && <Loader2 className="w-3.5 h-3.5 text-amber-500 animate-spin" />}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-ink-secondary text-xs">{fmtDate(d.created_at)}</td>
                    <td className="px-5 py-4 text-right" onClick={e => e.stopPropagation()}>
                      <DropdownMenu
                        trigger={<button className="text-ink-tertiary hover:text-ink p-1.5 rounded-lg hover:bg-canvas transition-colors">•••</button>}
                        items={[
                          { label: 'View build', icon: <GitBranch className="w-4 h-4" />, onClick: () => setSelected(d) },
                          { label: 'Redeploy', icon: <RefreshCw className="w-4 h-4" />, onClick: () => handleRedeploy(d) },
                          { label: '', separator: true },
                          { label: 'Delete', icon: <Trash2 className="w-4 h-4" />, onClick: () => handleDelete(d.id), variant: 'danger' },
                        ]}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <NewDeployModal
          onClose={() => setShowModal(false)}
          onCreate={d => { setDeployments(p => [d, ...p]); setSelected(d); setShowModal(false) }}
        />
      )}
      {selected && (
        <DeploymentDetailPanel
          deployment={selected}
          onClose={() => setSelected(null)}
          onUpdate={handleUpdate}
          onRedeploy={handleRedeploy}
          onDelete={handleDelete}
        />
      )}
    </div>
  )
}

function DeploymentDetailPanel({
  deployment: initial, onClose, onUpdate, onRedeploy, onDelete,
}: {
  deployment: Deployment
  onClose: () => void
  onUpdate: (d: Deployment) => void
  onRedeploy: (d: Deployment) => void
  onDelete: (id: string) => void
}) {
  const { toast } = useToast()
  const [dep, setDep] = useState(initial)
  const [tab, setTab] = useState<'build' | 'env' | 'domain' | 'history'>('build')
  const [history, setHistory] = useState<Deployment[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => { setDep(initial) }, [initial.id])

  const isActive = dep.status === 'building' || dep.status === 'queued'

  useEffect(() => {
    if (!isActive) { if (pollRef.current) clearInterval(pollRef.current); return }
    pollRef.current = setInterval(async () => {
      try {
        const fresh = await api.getDeployment(dep.id)
        setDep(fresh)
        onUpdate(fresh)
      } catch {}
    }, 2000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [dep.id, isActive])

  const steps = parseSteps(dep.build_logs || '', dep.status)
  const errMsg = dep.status === 'failed' ? errorSummary(dep.build_logs || '') : null

  return (
    <div className="fixed inset-0 bg-ink/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-3xl flex flex-col max-h-[88vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
              isActive ? 'bg-amber-500/20' : dep.status === 'live' ? 'bg-accent/20' : dep.status === 'failed' ? 'bg-danger/20' : 'bg-ink'
            }`}>
              {isActive
                ? <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />
                : dep.status === 'live'
                  ? <CheckCircle2 className="w-4 h-4 text-accent" />
                  : dep.status === 'failed'
                    ? <XCircle className="w-4 h-4 text-danger" />
                    : <GitBranch className="w-4 h-4 text-white" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-ink font-bold text-base truncate">{dep.name || dep.repo}</p>
                <Badge variant={statusVariant(dep.status)}>{dep.status}</Badge>
              </div>
              <p className="text-ink-tertiary text-xs">{dep.repo} · {dep.branch}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 ml-4">
            <button onClick={() => { onRedeploy(dep); onClose() }} className="text-ink-tertiary hover:text-ink p-1.5 rounded-lg hover:bg-canvas transition-colors" title="Redeploy">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={() => { onDelete(dep.id); onClose() }} className="text-ink-tertiary hover:text-danger p-1.5 rounded-lg hover:bg-danger/10 transition-colors" title="Delete deployment">
              <Trash2 className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="text-ink-tertiary hover:text-ink p-1.5 rounded-lg hover:bg-canvas transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-0 px-6 border-b border-border flex-shrink-0">
          {([['build', <Terminal className="w-3.5 h-3.5" />, 'Build logs'] as const,
            ['env',   <KeyRound className="w-3.5 h-3.5" />, 'Env vars']  as const,
            ['domain', <Globe className="w-3.5 h-3.5" />, 'Custom domain'] as const,
            ['history', <History className="w-3.5 h-3.5" />, 'History'] as const,
          ]).map(([key, icon, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors -mb-px ${
                tab === key ? 'border-ink text-ink' : 'border-transparent text-ink-tertiary hover:text-ink'
              }`}
            >
              {icon}{label}
            </button>
          ))}
        </div>

        {/* Success banner */}
        {dep.status === 'live' && dep.url && tab === 'build' && (
          <div className="px-6 py-3 bg-accent/8 border-b border-accent/20 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2 text-accent text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4" />Deployment successful
            </div>
            <a href={dep.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-accent text-sm font-mono font-semibold hover:underline">
              {dep.url.replace('https://', '')}<ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* Error banner */}
        {dep.status === 'failed' && tab === 'build' && (
          <div className="px-6 py-3 bg-danger/8 border-b border-danger/20 flex-shrink-0">
            <div className="flex items-start gap-2.5 text-danger">
              <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div><p className="text-sm font-semibold">Build failed</p><p className="text-xs opacity-75 mt-0.5">{errMsg}</p></div>
            </div>
          </div>
        )}

        {tab === 'build' ? (
          <>
            {/* Steps */}
            <div className="px-6 py-4 border-b border-border overflow-x-auto flex-shrink-0">
              <div className="flex items-center min-w-max gap-0">
                {steps.map((step, i) => (
                  <div key={step.key} className="flex items-center">
                    <div className="flex items-center gap-1.5">
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
                        step.status === 'done'   ? 'bg-accent'
                        : step.status === 'active'  ? 'bg-amber-500/20 ring-1 ring-amber-500'
                        : step.status === 'failed'  ? 'bg-danger/20 ring-1 ring-danger'
                        : 'bg-canvas ring-1 ring-border'
                      }`}>
                        {step.status === 'done'   && <CheckCircle2 className="w-3 h-3 text-white" />}
                        {step.status === 'active' && <Loader2 className="w-3 h-3 text-amber-500 animate-spin" />}
                        {step.status === 'failed' && <XCircle className="w-3 h-3 text-danger" />}
                        {step.status === 'pending' && <Clock className="w-2.5 h-2.5 text-ink-disabled" />}
                      </div>
                      <span className={`text-xs font-medium whitespace-nowrap ${
                        step.status === 'done'   ? 'text-accent'
                        : step.status === 'active'  ? 'text-amber-500'
                        : step.status === 'failed'  ? 'text-danger'
                        : 'text-ink-tertiary'
                      }`}>{step.label}</span>
                    </div>
                    {i < steps.length - 1 && (
                      <div className={`mx-3 h-px w-6 flex-shrink-0 ${steps[i + 1].status !== 'pending' ? 'bg-accent/60' : 'bg-border'}`} />
                    )}
                  </div>
                ))}
              </div>
            </div>
            <DeploymentLogs
              deploymentId={dep.id}
              isActive={isActive}
              staticLogs={dep.build_logs}
            />
          </>
        ) : tab === 'env' ? (
          <EnvVarsPanel deploymentId={dep.id} toast={toast} />
        ) : tab === 'domain' ? (
          <CustomDomainPanel deployment={dep} toast={toast} onUpdate={onUpdate} />
        ) : (
          <HistoryPanel deploymentId={dep.id} toast={toast} history={history} loading={historyLoading}
            onLoad={async () => {
              setHistoryLoading(true)
              try { setHistory(await api.getDeploymentHistory(dep.id)) } catch {}
              finally { setHistoryLoading(false) }
            }}
          />
        )}
      </div>
    </div>
  )
}

function EnvVarsPanel({ deploymentId, toast }: { deploymentId: string; toast: (msg: string, type?: 'success' | 'error') => void }) {
  const [vars, setVars] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [newKey, setNewKey] = useState('')
  const [newVal, setNewVal] = useState('')

  useEffect(() => {
    api.getDeploymentEnvVars(deploymentId)
      .then(setVars)
      .catch(() => toast('Failed to load env vars', 'error'))
      .finally(() => setLoading(false))
  }, [deploymentId])

  async function save(updated: Record<string, string>) {
    setSaving(true)
    try {
      await api.setDeploymentEnvVars(deploymentId, updated)
      setVars(updated)
      toast('Environment variables saved', 'success')
    } catch {
      toast('Failed to save env vars', 'error')
    } finally {
      setSaving(false)
    }
  }

  function addVar() {
    const key = newKey.trim()
    if (!key) return
    const updated = { ...vars, [key]: newVal }
    setNewKey(''); setNewVal('')
    save(updated)
  }

  function deleteVar(key: string) {
    const updated = { ...vars }
    delete updated[key]
    save(updated)
  }

  const entries = Object.entries(vars)

  return (
    <div className="flex-1 overflow-y-auto p-6 min-h-0">
      <p className="text-ink-tertiary text-xs mb-5">
        Variables are injected as environment variables during the next build. Existing deployments need a redeploy to pick up changes.
      </p>

      {loading ? (
        <div className="flex items-center gap-2 text-ink-tertiary text-sm"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>
      ) : (
        <>
          {entries.length > 0 && (
            <div className="border border-border rounded-card overflow-hidden mb-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-canvas">
                    <th className="text-left px-4 py-2.5 text-ink-tertiary font-semibold text-xs uppercase tracking-wide w-2/5">Key</th>
                    <th className="text-left px-4 py-2.5 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Value</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {entries.map(([k, v]) => (
                    <tr key={k} className="group">
                      <td className="px-4 py-2.5 font-mono text-xs text-ink font-semibold">{k}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-ink-secondary truncate max-w-0">
                        <span className="block truncate">{v}</span>
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <button
                          onClick={() => deleteVar(k)}
                          disabled={saving}
                          className="opacity-0 group-hover:opacity-100 text-ink-tertiary hover:text-danger p-1 rounded transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Add new var */}
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="text-ink-tertiary text-xs font-semibold mb-1 block">Key</label>
              <input
                value={newKey}
                onChange={e => setNewKey(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addVar()}
                placeholder="VITE_SUPABASE_URL"
                className="w-full bg-canvas border border-border rounded-lg px-3 py-2 text-xs font-mono text-ink placeholder:text-ink-disabled focus:outline-none focus:ring-1 focus:ring-ink"
              />
            </div>
            <div className="flex-1">
              <label className="text-ink-tertiary text-xs font-semibold mb-1 block">Value</label>
              <input
                value={newVal}
                onChange={e => setNewVal(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addVar()}
                placeholder="https://..."
                className="w-full bg-canvas border border-border rounded-lg px-3 py-2 text-xs font-mono text-ink placeholder:text-ink-disabled focus:outline-none focus:ring-1 focus:ring-ink"
              />
            </div>
            <Button onClick={addVar} loading={saving} icon={<Plus className="w-3.5 h-3.5" />} size="sm">
              Add
            </Button>
          </div>

          {entries.length === 0 && !newKey && (
            <p className="text-ink-disabled text-xs mt-4 text-center">No environment variables yet. Add your first one above.</p>
          )}
        </>
      )}
    </div>
  )
}

function CustomDomainPanel({
  deployment, toast, onUpdate,
}: {
  deployment: Deployment
  toast: (msg: string, type?: 'success' | 'error') => void
  onUpdate: (d: Deployment) => void
}) {
  const [domain, setDomain] = useState(deployment.custom_domain || '')
  const [loading, setLoading] = useState(false)
  const [verifying, setVerifying] = useState(false)

  async function handleSetDomain() {
    if (!domain.trim()) return
    setLoading(true)
    try {
      await api.setDeploymentDomain(deployment.id, domain.trim())
      const fresh = await api.getDeployment(deployment.id)
      onUpdate(fresh)
      toast('Custom domain set — verify DNS records', 'success')
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleVerify() {
    setVerifying(true)
    try {
      await api.verifyDeploymentDomain(deployment.id)
      const fresh = await api.getDeployment(deployment.id)
      onUpdate(fresh)
      toast('Domain verified successfully', 'success')
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setVerifying(false)
    }
  }

  async function handleRemove() {
    if (!confirm('Remove custom domain?')) return
    setLoading(true)
    try {
      await api.deleteDeploymentDomain(deployment.id)
      const fresh = await api.getDeployment(deployment.id)
      onUpdate(fresh)
      setDomain('')
      toast('Custom domain removed', 'success')
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const hasDomain = !!deployment.custom_domain
  const isVerified = deployment.custom_domain_verified

  return (
    <div className="flex-1 overflow-y-auto p-6 min-h-0">
      <p className="text-ink-tertiary text-xs mb-5">
        Connect your own domain to this deployment. Add DNS records at your registrar to verify ownership.
      </p>

      {!hasDomain ? (
        <div className="space-y-4">
          <Input
            label="Custom domain"
            placeholder="myapp.com"
            value={domain}
            onChange={e => setDomain(e.target.value)}
            icon={<Globe className="w-4 h-4" />}
          />
          <Button onClick={handleSetDomain} loading={loading} className="w-full">
            Add domain
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-canvas border border-border rounded-card p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-ink-tertiary" />
                <span className="text-ink font-semibold text-sm">{deployment.custom_domain}</span>
                {isVerified ? (
                  <Badge variant="active"><Check className="w-3 h-3 mr-1" />Verified</Badge>
                ) : (
                  <Badge variant="pending">Pending verification</Badge>
                )}
              </div>
              <Button variant="secondary" size="sm" onClick={handleRemove} icon={<Trash2 className="w-3.5 h-3.5" />}>
                Remove
              </Button>
            </div>

            {!isVerified && (
              <div className="space-y-3">
                <p className="text-ink-tertiary text-xs">Add these DNS records to verify ownership:</p>
                <div className="bg-surface border border-border rounded p-3 space-y-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-ink-tertiary w-12">Type:</span>
                    <span className="font-mono text-ink font-semibold">A</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-ink-tertiary w-12">Name:</span>
                    <span className="font-mono text-ink font-semibold">@</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-ink-tertiary w-12">Value:</span>
                    <span className="font-mono text-ink font-semibold">178.105.152.34</span>
                  </div>
                </div>
                <Button onClick={handleVerify} loading={verifying} size="sm" className="w-full">
                  Verify DNS
                </Button>
              </div>
            )}

            {isVerified && !deployment.custom_domain_ssl && (
              <div className="mt-3 p-3 bg-amber-500/8 border border-amber-500/20 rounded">
                <p className="text-amber-500 text-xs font-semibold">SSL certificate provisioning pending</p>
              </div>
            )}

            {isVerified && deployment.custom_domain_ssl && (
              <div className="mt-3 p-3 bg-accent/8 border border-accent/20 rounded">
                <div className="flex items-center gap-2 text-accent text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />SSL active
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const FRAMEWORKS = [
  // Static
  { id: 'vite',           name: 'Vite',              emoji: '⚡', buildCmd: 'npm run build',       outDir: 'dist/',            cat: 'Static' },
  { id: 'next',           name: 'Next.js (Static)',   emoji: '▲', buildCmd: 'npx next build',       outDir: 'out/',             cat: 'Static' },
  { id: 'cra',            name: 'Create React App',   emoji: '⚛', buildCmd: 'npm run build',       outDir: 'build/',           cat: 'Static' },
  { id: 'astro',          name: 'Astro',              emoji: '🚀', buildCmd: 'npm run build',       outDir: 'dist/',            cat: 'Static' },
  { id: 'tanstack-start', name: 'TanStack Start',     emoji: '🔥', buildCmd: 'npm run build',       outDir: '.output/public/',  cat: 'Static' },
  // Full-stack
  { id: 'next-ssr',       name: 'Next.js (SSR)',      emoji: '▲', buildCmd: 'npx next build',       outDir: '.next/',           cat: 'Full-stack' },
  { id: 'nuxt',           name: 'Nuxt',               emoji: '💚', buildCmd: 'npm run build',       outDir: '.output/',         cat: 'Full-stack' },
  { id: 'sveltekit',      name: 'SvelteKit',          emoji: '🧡', buildCmd: 'npm run build',       outDir: 'build/',           cat: 'Full-stack' },
  { id: 'remix',          name: 'Remix',              emoji: '💿', buildCmd: 'npm run build',       outDir: 'build/',           cat: 'Full-stack' },
  { id: 'nestjs',         name: 'NestJS',             emoji: '🐱', buildCmd: 'npm run build',       outDir: 'dist/',            cat: 'Full-stack' },
  // Backend
  { id: 'go',             name: 'Go',                 emoji: '🐹', buildCmd: 'go build -o app .',   outDir: 'binary',           cat: 'Backend' },
  { id: 'python',         name: 'Python',             emoji: '🐍', buildCmd: 'pip install -r requirements.txt', outDir: 'N/A', cat: 'Backend' },
  { id: 'fastapi',        name: 'FastAPI',            emoji: '⚡', buildCmd: 'pip install -r requirements.txt', outDir: 'N/A', cat: 'Backend' },
  { id: 'django',         name: 'Django',             emoji: '🎸', buildCmd: 'python manage.py collectstatic', outDir: 'N/A',  cat: 'Backend' },
  { id: 'laravel',        name: 'Laravel',            emoji: '🔴', buildCmd: 'composer install',    outDir: 'public/',          cat: 'Backend' },
  { id: 'springboot',     name: 'Spring Boot',        emoji: '🍃', buildCmd: 'mvn clean package',   outDir: 'target/',          cat: 'Backend' },
  { id: 'rust',           name: 'Rust',               emoji: '🦀', buildCmd: 'cargo build --release', outDir: 'target/release/', cat: 'Backend' },
] as const

type FrameworkId = typeof FRAMEWORKS[number]['id']

function NewDeployModal({ onClose, onCreate }: { onClose: () => void; onCreate: (d: Deployment) => void }) {
  const { toast } = useToast()
  const [repo, setRepo] = useState('')
  const [branch, setBranch] = useState('main')
  const [slug, setSlug] = useState('')
  const [framework, setFramework] = useState<FrameworkId | 'auto'>('auto')
  const [firebase, setFirebase] = useState(false)
  const [fbConfig, setFbConfig] = useState({ apiKey: '', authDomain: '', projectId: '', storageBucket: '', messagingSenderId: '', appId: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedFw = FRAMEWORKS.find(f => f.id === framework)
  const liveSlug = slug || repo.split('/').pop()?.toLowerCase().replace(/_/g, '-') || 'my-app'

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const env_vars: Record<string, string> = {}
      if (firebase && fbConfig.apiKey) {
        if (fbConfig.apiKey)           env_vars['VITE_FIREBASE_API_KEY']            = fbConfig.apiKey
        if (fbConfig.authDomain)       env_vars['VITE_FIREBASE_AUTH_DOMAIN']        = fbConfig.authDomain
        if (fbConfig.projectId)        env_vars['VITE_FIREBASE_PROJECT_ID']         = fbConfig.projectId
        if (fbConfig.storageBucket)    env_vars['VITE_FIREBASE_STORAGE_BUCKET']     = fbConfig.storageBucket
        if (fbConfig.messagingSenderId) env_vars['VITE_FIREBASE_MESSAGING_SENDER_ID'] = fbConfig.messagingSenderId
        if (fbConfig.appId)            env_vars['VITE_FIREBASE_APP_ID']             = fbConfig.appId
      }
      const d = await api.createDeployment({
        repo, branch,
        slug: slug || undefined,
        framework: framework === 'auto' ? undefined : framework,
        env_vars: Object.keys(env_vars).length > 0 ? env_vars : undefined,
      })
      toast('Deployment queued — watching build…', 'success')
      onCreate(d)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const cats = ['Static', 'Full-stack', 'Backend'] as const

  return (
    <div className="fixed inset-0 bg-ink/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-2xl max-h-[92vh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border flex-shrink-0">
          <div>
            <h2 className="text-ink font-black text-lg">New deployment</h2>
            <p className="text-ink-tertiary text-xs mt-0.5">Connect a GitHub repo and we'll build and deploy it automatically.</p>
          </div>
          <button onClick={onClose} className="text-ink-tertiary hover:text-ink p-1.5 rounded-lg hover:bg-canvas transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {error && (
              <div className="flex items-start gap-2.5 bg-danger/8 border border-danger/20 text-danger text-sm rounded-xl px-4 py-3">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{error}
              </div>
            )}

            {/* ── Step 1: Repo ── */}
            <div className="space-y-3">
              <p className="text-ink text-sm font-black uppercase tracking-wider">Repository</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input label="GitHub repo" placeholder="owner/repository" value={repo}
                  onChange={e => setRepo(e.target.value)} required helper="e.g. acme/my-vite-app" />
                <Input label="Branch" placeholder="main" value={branch}
                  onChange={e => setBranch(e.target.value)} />
              </div>
              <div>
                <Input label="Subdomain slug (optional)" placeholder={liveSlug}
                  value={slug} onChange={e => setSlug(e.target.value)}
                  helper="Leave blank to auto-derive from repo name" />
                {repo && (
                  <p className="mt-1.5 text-xs text-ink-tertiary">
                    Will be live at: <span className="font-bold text-ink">{liveSlug}.savannahcloud.com</span>
                  </p>
                )}
              </div>
            </div>

            {/* ── Step 2: Framework ── */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-ink text-sm font-black uppercase tracking-wider">Framework</p>
                <button type="button" onClick={() => setFramework('auto')}
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full transition-colors ${
                    framework === 'auto' ? 'bg-accent text-white' : 'text-ink-tertiary hover:text-ink border border-border'
                  }`}>
                  Auto-detect
                </button>
              </div>
              {cats.map(cat => (
                <div key={cat}>
                  <p className="text-ink-disabled text-xs font-bold uppercase tracking-wider mb-2">{cat}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {FRAMEWORKS.filter(f => f.cat === cat).map(fw => (
                      <button
                        key={fw.id}
                        type="button"
                        onClick={() => setFramework(fw.id as FrameworkId)}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all ${
                          framework === fw.id
                            ? 'border-accent bg-accent/8 text-ink'
                            : 'border-border hover:border-ink-tertiary bg-canvas hover:bg-surface text-ink-secondary'
                        }`}
                      >
                        <span className="text-base leading-none flex-shrink-0">{fw.emoji}</span>
                        <div className="min-w-0">
                          <p className={`text-xs font-semibold truncate ${framework === fw.id ? 'text-accent' : ''}`}>{fw.name}</p>
                          <p className="text-ink-disabled text-xs font-mono truncate">{fw.outDir}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {selectedFw && (
                <div className="bg-canvas border border-border rounded-xl px-4 py-3 flex items-center gap-3">
                  <span className="text-lg">{selectedFw.emoji}</span>
                  <div className="text-xs">
                    <span className="text-ink font-semibold">{selectedFw.name}</span>
                    <span className="text-ink-tertiary mx-2">·</span>
                    <span className="font-mono text-ink-secondary">Build: {selectedFw.buildCmd}</span>
                    <span className="text-ink-tertiary mx-2">·</span>
                    <span className="font-mono text-ink-secondary">Output: {selectedFw.outDir}</span>
                  </div>
                </div>
              )}
            </div>

            {/* ── Step 3: Firebase ── */}
            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <div
                  onClick={() => setFirebase(v => !v)}
                  className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ${firebase ? 'bg-orange-500' : 'bg-border'}`}
                >
                  <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${firebase ? 'translate-x-4' : 'translate-x-0.5'}`} />
                </div>
                <div>
                  <span className="text-ink text-sm font-black uppercase tracking-wider">🔥 Firebase</span>
                  <p className="text-ink-disabled text-xs">Inject Firebase config as VITE_FIREBASE_* env vars</p>
                </div>
              </label>
              {firebase && (
                <div className="bg-orange-500/5 border border-orange-500/20 rounded-xl p-4 space-y-3">
                  <p className="text-xs text-orange-600 font-semibold">Paste values from your Firebase project settings → Web app config</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {([
                      ['apiKey',            'API Key',              'AIzaSy...'],
                      ['authDomain',        'Auth Domain',          'proj.firebaseapp.com'],
                      ['projectId',         'Project ID',           'my-project'],
                      ['storageBucket',     'Storage Bucket',       'my-project.appspot.com'],
                      ['messagingSenderId', 'Messaging Sender ID',  '123456789'],
                      ['appId',             'App ID',               '1:123:web:abc'],
                    ] as const).map(([key, label, placeholder]) => (
                      <div key={key}>
                        <label className="block text-ink-secondary text-xs font-semibold mb-1">{label}</label>
                        <input
                          type="text"
                          placeholder={placeholder}
                          value={fbConfig[key]}
                          onChange={e => setFbConfig(prev => ({ ...prev, [key]: e.target.value }))}
                          className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-ink text-xs font-mono focus:outline-none focus:ring-1 focus:ring-orange-400"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Submit */}
            <div className="flex gap-3 pt-1 border-t border-border">
              <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button type="submit" loading={loading} className="flex-1" icon={<Rocket className="w-3.5 h-3.5" />}>
                Deploy
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

function HistoryPanel({
  deploymentId, toast, history, loading, onLoad,
}: {
  deploymentId: string
  toast: (msg: string, type?: 'success' | 'error') => void
  history: Deployment[]
  loading: boolean
  onLoad: () => void
}) {
  const [rolling, setRolling] = useState<string | null>(null)

  useEffect(() => { onLoad() }, [deploymentId])

  async function handleRollback(sha: string) {
    if (!sha) { toast('No commit SHA for this snapshot', 'error'); return }
    setRolling(sha)
    try {
      await api.rollbackDeployment(deploymentId, sha)
      toast('Rollback queued — a new deploy is building', 'success')
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setRolling(null)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 min-h-0">
      <p className="text-ink-tertiary text-xs mb-5">
        Past deploys for this project. Roll back to any previous commit SHA.
      </p>
      {loading ? (
        <div className="flex items-center gap-2 text-ink-tertiary text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading history…
        </div>
      ) : history.length === 0 ? (
        <div className="text-ink-tertiary text-sm">No completed deploys yet.</div>
      ) : (
        <div className="border border-border rounded-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-canvas">
                <th className="text-left px-4 py-2.5 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Commit</th>
                <th className="text-left px-4 py-2.5 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-2.5 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">When</th>
                <th className="w-28" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {history.map(h => (
                <tr key={h.id + h.commit_sha} className="group hover:bg-canvas/50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-ink">
                    {h.commit_sha ? h.commit_sha.slice(0, 8) : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={h.status === 'live' ? 'active' : 'failed'}>{h.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-ink-tertiary text-xs">{fmtDate(h.updated_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleRollback(h.commit_sha)}
                      disabled={!!rolling}
                      className="flex items-center gap-1.5 text-xs text-ink-tertiary hover:text-accent disabled:opacity-50 transition-colors ml-auto"
                      title="Roll back to this commit"
                    >
                      {rolling === h.commit_sha
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <RotateCcw className="w-3.5 h-3.5" />}
                      Rollback
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
