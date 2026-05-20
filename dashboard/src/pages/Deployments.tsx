import { useState, useEffect, useRef, FormEvent } from 'react'
import { GitBranch, Plus, ExternalLink, RefreshCw, Trash2, FileText, X, AlertCircle, Loader2 } from 'lucide-react'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import DropdownMenu from '../components/ui/DropdownMenu'
import { SkeletonTable } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'
import { api } from '../lib/api'
import type { Deployment } from '../types'

function statusVariant(s: string): 'active' | 'building' | 'pending' | 'failed' {
  if (s === 'live') return 'active'
  if (s === 'building') return 'building'
  if (s === 'queued') return 'pending'
  return 'failed'
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default function Deployments() {
  const { toast } = useToast()
  const [deployments, setDeployments] = useState<Deployment[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [logsTarget, setLogsTarget] = useState<Deployment | null>(null)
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

  async function handleDelete(id: string) {
    try {
      await api.deleteDeployment(id)
      setDeployments(p => p.filter(d => d.id !== id))
      toast('Deployment deleted', 'success')
    } catch {
      toast('Failed to delete deployment', 'error')
    }
  }

  async function handleRedeploy(d: Deployment) {
    try {
      const nd = await api.createDeployment({ repo: d.repo, branch: d.branch, slug: d.slug, name: d.name })
      setDeployments(p => [nd, ...p])
      toast('Redeploy queued', 'success')
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  async function openLogs(d: Deployment) {
    try {
      const fresh = await api.getDeployment(d.id)
      setLogsTarget(fresh)
    } catch {
      setLogsTarget(d)
    }
  }

  return (
    <div className="max-w-5xl">
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-ink text-4xl font-black tracking-tight">Deployments</h1>
          <p className="text-ink-tertiary text-sm mt-1.5">Deploy Vite / React apps directly from GitHub</p>
        </div>
        <Button icon={<Plus className="w-4 h-4" />} onClick={() => setShowModal(true)}>New deployment</Button>
      </div>

      {loading ? <SkeletonTable rows={3} cols={4} /> : deployments.length === 0 ? (
        <div className="bg-surface rounded-card border border-border p-12 text-center">
          <GitBranch className="w-10 h-10 text-ink-disabled mx-auto mb-3" />
          <p className="text-ink font-semibold mb-1">No deployments yet</p>
          <p className="text-ink-tertiary text-sm mb-5">Connect a GitHub repo to deploy your first Vite app.</p>
          <Button onClick={() => setShowModal(true)} icon={<Plus className="w-4 h-4" />}>New deployment</Button>
        </div>
      ) : (
        <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
          <table className="w-full text-sm">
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
              {deployments.map(d => (
                <tr key={d.id} className="hover:bg-canvas/50 transition-colors">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-ink flex items-center justify-center flex-shrink-0">
                        <GitBranch className="w-4 h-4 text-surface" />
                      </div>
                      <div>
                        <p className="text-ink font-semibold">{d.name || d.repo}</p>
                        <div className="flex items-center gap-1 text-ink-tertiary text-xs">
                          <span>{d.repo}</span>
                          {d.status === 'live' && d.url && (
                            <a href={d.url} target="_blank" rel="noreferrer"
                              className="hover:text-ink flex items-center gap-0.5 ml-1">
                              <ExternalLink className="w-3 h-3" />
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
                      {(d.status === 'building' || d.status === 'queued') && (
                        <Loader2 className="w-3.5 h-3.5 text-ink-tertiary animate-spin" />
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-ink-secondary">{fmtDate(d.created_at)}</td>
                  <td className="px-5 py-4 text-right">
                    <DropdownMenu
                      trigger={<button className="text-ink-tertiary hover:text-ink p-1.5 rounded-lg hover:bg-canvas transition-colors">•••</button>}
                      items={[
                        { label: 'Redeploy', icon: <RefreshCw className="w-4 h-4" />, onClick: () => handleRedeploy(d) },
                        { label: 'View logs', icon: <FileText className="w-4 h-4" />, onClick: () => openLogs(d) },
                        { label: '', separator: true },
                        { label: 'Delete', icon: <Trash2 className="w-4 h-4" />, onClick: () => handleDelete(d.id), variant: 'danger' },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && <NewDeployModal onClose={() => setShowModal(false)} onCreate={d => { setDeployments(p => [d, ...p]); setShowModal(false) }} />}
      {logsTarget && <LogsModal deployment={logsTarget} onClose={() => setLogsTarget(null)} />}
    </div>
  )
}

function NewDeployModal({ onClose, onCreate }: { onClose: () => void; onCreate: (d: Deployment) => void }) {
  const { toast } = useToast()
  const [repo, setRepo] = useState('')
  const [branch, setBranch] = useState('main')
  const [slug, setSlug] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const d = await api.createDeployment({ repo, branch, slug: slug || undefined })
      toast('Deployment queued', 'success')
      onCreate(d)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-ink/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-5 border-b border-border">
          <h2 className="text-ink font-bold text-base">New deployment</h2>
          <button onClick={onClose} className="text-ink-tertiary hover:text-ink p-1 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 bg-danger/8 border border-danger/20 text-danger text-sm rounded-card px-4 py-3">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{error}
            </div>
          )}
          <Input
            label="GitHub repo"
            placeholder="owner/repository"
            value={repo}
            onChange={e => setRepo(e.target.value)}
            required
            helper="e.g. acme/my-vite-app"
          />
          <Input
            label="Branch"
            placeholder="main"
            value={branch}
            onChange={e => setBranch(e.target.value)}
          />
          <div>
            <Input
              label="Subdomain slug"
              placeholder={repo ? repo.split('/').pop()?.toLowerCase() || '' : 'my-app'}
              value={slug}
              onChange={e => setSlug(e.target.value)}
              helper="Leave blank to auto-derive from repo name"
            />
            {(slug || repo) && (
              <p className="mt-1.5 text-xs text-ink-tertiary">
                Will be live at: <span className="font-semibold text-ink">{(slug || repo.split('/').pop()?.toLowerCase() || 'my-app')}.savannahcloud.com</span>
              </p>
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Deploy</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

function LogsModal({ deployment, onClose }: { deployment: Deployment; onClose: () => void }) {
  const logsEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [deployment.build_logs])

  return (
    <div className="fixed inset-0 bg-ink/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-2xl flex flex-col max-h-[80vh]">
        <div className="flex items-center justify-between px-6 py-5 border-b border-border flex-shrink-0">
          <div>
            <h2 className="text-ink font-bold text-base">{deployment.name || deployment.repo}</h2>
            <p className="text-ink-tertiary text-xs mt-0.5">Build logs · <Badge variant={statusVariant(deployment.status)}>{deployment.status}</Badge></p>
          </div>
          <button onClick={onClose} className="text-ink-tertiary hover:text-ink p-1 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto bg-ink rounded-b-card p-5">
          <pre className="text-green-400 text-xs font-mono whitespace-pre-wrap leading-relaxed">
            {deployment.build_logs || 'No logs yet — build may still be queued.'}
          </pre>
          <div ref={logsEndRef} />
        </div>
      </div>
    </div>
  )
}
