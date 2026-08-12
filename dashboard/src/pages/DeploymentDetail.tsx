import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  GitBranch, ArrowLeft, RefreshCw, Trash2, Settings, Activity, Globe, KeyRound, History, RotateCcw,
  Loader2, CheckCircle2, XCircle, Clock, Terminal, Cpu, HardDrive, Network, Calendar, AlertCircle,
  ExternalLink, Copy, Check, Zap, Database, Server, Shield, Layers, Code2, Wrench
} from 'lucide-react'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { useToast } from '../components/ui/Toast'
import DeploymentLogs from '../components/DeploymentLogs'
import { api } from '../lib/api'
import type { Deployment } from '../types/index'

type TabType = 'overview' | 'settings' | 'integrations' | 'domain' | 'metrics' | 'history' | 'logs'

interface DeploymentMetrics {
  cpu_percent: number
  memory_mb: number
  memory_percent: number
  disk_mb: number
  network_in_mb: number
  network_out_mb: number
  timestamp: string
}

export default function DeploymentDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [deployment, setDeployment] = useState<Deployment | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<TabType>('overview')
  const [metrics, setMetrics] = useState<DeploymentMetrics[]>([])
  const [metricsLoading, setMetricsLoading] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  async function loadDeployment() {
    if (!id) return
    try {
      const data = await api.getDeployment(id)
      setDeployment(data)
    } catch {
      toast('Failed to load deployment', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function loadMetrics() {
    if (!id) return
    setMetricsLoading(true)
    try {
      const data = await api.getDeploymentMetrics(id)
      setMetrics(data)
    } catch {
      // Metrics might not be available yet
    } finally {
      setMetricsLoading(false)
    }
  }

  useEffect(() => {
    loadDeployment()
    loadMetrics()
  }, [id])

  const isActive = deployment?.status === 'building' || deployment?.status === 'queued'

  useEffect(() => {
    if (!isActive) { if (pollRef.current) clearInterval(pollRef.current); return }
    pollRef.current = setInterval(loadDeployment, 2000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [deployment?.id, isActive])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 text-ink-tertiary animate-spin" />
      </div>
    )
  }

  if (!deployment) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-12 h-12 text-ink-disabled mx-auto mb-3" />
        <p className="text-ink font-semibold mb-1">Deployment not found</p>
        <Button onClick={() => navigate('/deployments')} icon={<ArrowLeft className="w-4 h-4" />}>
          Back to deployments
        </Button>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/deployments')} className="text-ink-tertiary hover:text-ink p-2 rounded-lg hover:bg-canvas transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-ink text-2xl font-bold">{deployment.name || deployment.repo}</h1>
              <Badge variant={deployment.status === 'live' ? 'active' : deployment.status === 'building' ? 'building' : deployment.status === 'failed' ? 'failed' : 'pending'}>
                {deployment.status}
              </Badge>
            </div>
            <p className="text-ink-tertiary text-sm mt-1">{deployment.repo} · {deployment.branch}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {deployment.url && deployment.status === 'live' && (
            <a href={deployment.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-accent text-sm font-semibold hover:underline px-3 py-2 rounded-lg bg-accent/8 border border-accent/20">
              <ExternalLink className="w-4 h-4" />
              <span className="hidden sm:inline">Visit site</span>
            </a>
          )}
          <Button onClick={() => handleRedeploy()} icon={<RefreshCw className="w-4 h-4" />} variant="secondary">
            Redeploy
          </Button>
          <Button onClick={() => handleDelete()} icon={<Trash2 className="w-4 h-4" />} variant="danger">
            Delete
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-surface rounded-card border border-border overflow-hidden">
        <div className="flex gap-0 px-4 border-b border-border overflow-x-auto">
          {([
            ['overview', <Activity className="w-4 h-4" />, 'Overview'],
            ['settings', <Settings className="w-4 h-4" />, 'Settings'],
            ['integrations', <KeyRound className="w-4 h-4" />, 'Integrations'],
            ['domain', <Globe className="w-4 h-4" />, 'Domain'],
            ['metrics', <Cpu className="w-4 h-4" />, 'Metrics'],
            ['history', <History className="w-4 h-4" />, 'History'],
            ['logs', <Terminal className="w-4 h-4" />, 'Logs'],
          ] as const).map(([key, icon, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === key ? 'border-ink text-ink bg-canvas/50' : 'border-transparent text-ink-tertiary hover:text-ink'
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="min-h-[400px]">
          {tab === 'overview' && <OverviewTab deployment={deployment} />}
          {tab === 'settings' && <SettingsTab deployment={deployment} onUpdate={loadDeployment} toast={toast} />}
          {tab === 'integrations' && <IntegrationsTab deployment={deployment} toast={toast} />}
          {tab === 'domain' && <DomainTab deployment={deployment} onUpdate={loadDeployment} toast={toast} />}
          {tab === 'metrics' && <MetricsTab metrics={metrics} loading={metricsLoading} onRefresh={loadMetrics} />}
          {tab === 'history' && <HistoryTab deployment={deployment} toast={toast} />}
          {tab === 'logs' && (
            <div className="p-4">
              <DeploymentLogs deploymentId={deployment.id} isActive={isActive} staticLogs={deployment.build_logs} />
            </div>
          )}
        </div>
      </div>
    </div>
  )

  async function handleRedeploy() {
    if (!deployment) return
    try {
      const nd = await api.createDeployment({ repo: deployment.repo, branch: deployment.branch, slug: deployment.slug, name: deployment.name })
      toast('Redeploy queued', 'success')
      setDeployment(nd)
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  async function handleDelete() {
    if (!confirm('Are you sure you want to delete this deployment?')) return
    if (!deployment) return
    try {
      await api.deleteDeployment(deployment.id)
      toast('Deployment deleted', 'success')
      navigate('/deployments')
    } catch {
      toast('Failed to delete deployment', 'error')
    }
  }
}

function OverviewTab({ deployment }: { deployment: Deployment }) {
  const isActive = deployment.status === 'building' || deployment.status === 'queued'
  
  return (
    <div className="p-6 space-y-6">
      {/* Status Banner */}
      {deployment.status === 'live' && (
        <div className="bg-accent/8 border border-accent/20 rounded-lg p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-accent" />
            <div>
              <p className="text-accent font-semibold">Deployment is live</p>
              <p className="text-ink-tertiary text-sm">Your application is running successfully</p>
            </div>
          </div>
          {deployment.url && (
            <a href={deployment.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-accent text-sm font-semibold hover:underline">
              {deployment.url.replace('https://', '')}
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      )}

      {deployment.status === 'failed' && (
        <div className="bg-danger/8 border border-danger/20 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <XCircle className="w-5 h-5 text-danger" />
            <div>
              <p className="text-danger font-semibold">Deployment failed</p>
              <p className="text-ink-tertiary text-sm">Check the logs tab for more details</p>
            </div>
          </div>
        </div>
      )}

      {isActive && (
        <div className="bg-amber-500/8 border border-amber-500/20 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-amber-500 animate-spin" />
            <div>
              <p className="text-amber-500 font-semibold">Deployment in progress</p>
              <p className="text-ink-tertiary text-sm">Your application is being deployed</p>
            </div>
          </div>
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<GitBranch className="w-4 h-4" />} label="Branch" value={deployment.branch} />
        <StatCard icon={<Zap className="w-4 h-4" />} label="Framework" value={deployment.framework || 'Auto'} />
        <StatCard icon={<Calendar className="w-4 h-4" />} label="Created" value={new Date(deployment.created_at).toLocaleDateString()} />
        <StatCard icon={<Clock className="w-4 h-4" />} label="Last updated" value={new Date(deployment.updated_at).toLocaleDateString()} />
      </div>

      {/* Repository Info */}
      <div className="bg-canvas rounded-lg p-4">
        <h3 className="text-ink font-semibold mb-3 flex items-center gap-2">
          <Code2 className="w-4 h-4" />
          Repository
        </h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-ink-tertiary">Repository</span>
            <span className="text-ink font-mono">{deployment.repo}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-tertiary">Branch</span>
            <span className="text-ink font-mono">{deployment.branch}</span>
          </div>
          {deployment.commit_sha && (
            <div className="flex justify-between">
              <span className="text-ink-tertiary">Commit</span>
              <span className="text-ink font-mono">{deployment.commit_sha.slice(0, 8)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Environment Summary */}
      <div className="bg-canvas rounded-lg p-4">
        <h3 className="text-ink font-semibold mb-3 flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          Environment
        </h3>
        <p className="text-ink-tertiary text-sm">
          This deployment has environment variables configured. Go to the Integrations tab to manage them.
        </p>
      </div>
    </div>
  )
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="bg-canvas rounded-lg p-4">
      <div className="flex items-center gap-2 text-ink-tertiary text-sm mb-1">
        {icon}
        {label}
      </div>
      <p className="text-ink font-semibold">{value}</p>
    </div>
  )
}

function SettingsTab({ deployment, onUpdate, toast }: { deployment: Deployment; onUpdate: () => void; toast: (msg: string, type?: 'success' | 'error') => void }) {
  const [name, setName] = useState(deployment.name || '')
  const [framework, setFramework] = useState(deployment.framework || 'auto')
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    setSaving(true)
    try {
      await api.updateDeployment(deployment.id, { name, framework })
      toast('Settings updated', 'success')
      onUpdate()
    } catch {
      toast('Failed to update settings', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h3 className="text-ink font-semibold mb-4 flex items-center gap-2">
          <Wrench className="w-4 h-4" />
          Build Settings
        </h3>
        <div className="space-y-4">
          <div>
            <label className="text-ink-tertiary text-sm font-medium mb-2 block">Deployment Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-canvas border border-border rounded-lg px-4 py-2 text-ink focus:outline-none focus:ring-1 focus:ring-ink"
            />
          </div>
          <div>
            <label className="text-ink-tertiary text-sm font-medium mb-2 block">Framework</label>
            <select
              value={framework}
              onChange={e => setFramework(e.target.value)}
              className="w-full bg-canvas border border-border rounded-lg px-4 py-2 text-ink focus:outline-none focus:ring-1 focus:ring-ink"
            >
              <option value="auto">Auto-detect</option>
              <option value="vite">Vite</option>
              <option value="next">Next.js (Static)</option>
              <option value="next-ssr">Next.js (SSR)</option>
              <option value="nuxt">Nuxt</option>
              <option value="sveltekit">SvelteKit</option>
              <option value="remix">Remix</option>
              <option value="go">Go</option>
              <option value="python">Python</option>
            </select>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-border">
        <Button onClick={handleSave} loading={saving}>
          Save Settings
        </Button>
      </div>
    </div>
  )
}

function IntegrationsTab({ deployment, toast }: { deployment: Deployment; toast: (msg: string, type?: 'success' | 'error') => void }) {
  const [vars, setVars] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [newKey, setNewKey] = useState('')
  const [newVal, setNewVal] = useState('')

  useEffect(() => {
    api.getDeploymentEnvVars(deployment.id)
      .then(setVars)
      .catch(() => toast('Failed to load env vars', 'error'))
      .finally(() => setLoading(false))
  }, [deployment.id])

  async function save(updated: Record<string, string>) {
    setSaving(true)
    try {
      await api.setDeploymentEnvVars(deployment.id, updated)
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
    <div className="p-6 space-y-6">
      <div>
        <h3 className="text-ink font-semibold mb-2 flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          Environment Variables
        </h3>
        <p className="text-ink-tertiary text-sm mb-4">
          Variables are injected as environment variables during the next build. Existing deployments need a redeploy to pick up changes.
        </p>

        {loading ? (
          <div className="flex items-center gap-2 text-ink-tertiary text-sm"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>
        ) : (
          <>
            {entries.length > 0 && (
              <div className="border border-border rounded-lg overflow-hidden mb-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-canvas">
                      <th className="text-left px-4 py-3 text-ink-tertiary font-semibold text-xs uppercase tracking-wide w-2/5">Key</th>
                      <th className="text-left px-4 py-3 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Value</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {entries.map(([k, v]) => (
                      <tr key={k} className="group">
                        <td className="px-4 py-3 font-mono text-xs text-ink font-semibold">{k}</td>
                        <td className="px-4 py-3 font-mono text-xs text-ink-secondary truncate max-w-0">
                          <span className="block truncate">{v}</span>
                        </td>
                        <td className="px-2 py-3 text-right">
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

            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="text-ink-tertiary text-xs font-medium mb-1 block">Key</label>
                <input
                  value={newKey}
                  onChange={e => setNewKey(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addVar()}
                  placeholder="VITE_SUPABASE_URL"
                  className="w-full bg-canvas border border-border rounded-lg px-3 py-2 text-xs font-mono text-ink placeholder:text-ink-disabled focus:outline-none focus:ring-1 focus:ring-ink"
                />
              </div>
              <div className="flex-1">
                <label className="text-ink-tertiary text-xs font-medium mb-1 block">Value</label>
                <input
                  value={newVal}
                  onChange={e => setNewVal(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addVar()}
                  placeholder="https://..."
                  className="w-full bg-canvas border border-border rounded-lg px-3 py-2 text-xs font-mono text-ink placeholder:text-ink-disabled focus:outline-none focus:ring-1 focus:ring-ink"
                />
              </div>
              <Button onClick={addVar} loading={saving} icon={<KeyRound className="w-3.5 h-3.5" />} size="sm">
                Add
              </Button>
            </div>

            {entries.length === 0 && !newKey && (
              <p className="text-ink-disabled text-xs mt-4 text-center">No environment variables yet. Add your first one above.</p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function DomainTab({ deployment, onUpdate, toast }: { deployment: Deployment; toast: (msg: string, type?: 'success' | 'error') => void; onUpdate: () => void }) {
  const [domain, setDomain] = useState(deployment.custom_domain || '')
  const [loading, setLoading] = useState(false)
  const [verifying, setVerifying] = useState(false)

  async function handleSetDomain() {
    if (!domain.trim()) return
    setLoading(true)
    try {
      await api.setDeploymentDomain(deployment.id, domain.trim())
      toast('Custom domain set — verify DNS records', 'success')
      onUpdate()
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
      toast('Domain verified successfully', 'success')
      onUpdate()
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
      setDomain('')
      toast('Custom domain removed', 'success')
      onUpdate()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const hasDomain = !!deployment.custom_domain
  const isVerified = deployment.custom_domain_verified

  return (
    <div className="p-6 space-y-6">
      <div>
        <h3 className="text-ink font-semibold mb-2 flex items-center gap-2">
          <Globe className="w-4 h-4" />
          Custom Domain
        </h3>
        <p className="text-ink-tertiary text-sm mb-4">
          Connect your own domain to this deployment. Add DNS records at your registrar to verify ownership.
        </p>

        {!hasDomain ? (
          <div className="space-y-4">
            <input
              type="text"
              placeholder="myapp.com"
              value={domain}
              onChange={e => setDomain(e.target.value)}
              className="w-full bg-canvas border border-border rounded-lg px-4 py-2 text-ink focus:outline-none focus:ring-1 focus:ring-ink"
            />
            <Button onClick={handleSetDomain} loading={loading} className="w-full">
              Add domain
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-canvas border border-border rounded-lg p-4">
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
    </div>
  )
}

function MetricsTab({ metrics, loading, onRefresh }: { metrics: DeploymentMetrics[]; loading: boolean; onRefresh: () => void }) {
  const latest = metrics[0]

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-ink font-semibold flex items-center gap-2">
          <Activity className="w-4 h-4" />
          Resource Usage
        </h3>
        <Button onClick={onRefresh} icon={<RefreshCw className="w-4 h-4" />} variant="secondary" size="sm">
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-ink-tertiary text-sm"><Loader2 className="w-4 h-4 animate-spin" /> Loading metrics…</div>
      ) : !latest ? (
        <div className="text-center py-8">
          <Activity className="w-12 h-12 text-ink-disabled mx-auto mb-3" />
          <p className="text-ink-tertiary text-sm">No metrics available yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <MetricCard icon={<Cpu className="w-4 h-4" />} label="CPU Usage" value={`${latest.cpu_percent.toFixed(1)}%`} />
          <MetricCard icon={<HardDrive className="w-4 h-4" />} label="Memory" value={`${latest.memory_mb} MB`} />
          <MetricCard icon={<Layers className="w-4 h-4" />} label="Memory %" value={`${latest.memory_percent.toFixed(1)}%`} />
          <MetricCard icon={<Network className="w-4 h-4" />} label="Network In" value={`${latest.network_in_mb} MB`} />
          <MetricCard icon={<Network className="w-4 h-4" />} label="Network Out" value={`${latest.network_out_mb} MB`} />
          <MetricCard icon={<Server className="w-4 h-4" />} label="Disk Usage" value={`${latest.disk_mb} MB`} />
        </div>
      )}
    </div>
  )
}

function MetricCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="bg-canvas rounded-lg p-4">
      <div className="flex items-center gap-2 text-ink-tertiary text-sm mb-1">
        {icon}
        {label}
      </div>
      <p className="text-ink font-semibold text-lg">{value}</p>
    </div>
  )
}

function HistoryTab({ deployment, toast }: { deployment: Deployment; toast: (msg: string, type?: 'success' | 'error') => void }) {
  const [history, setHistory] = useState<Deployment[]>([])
  const [loading, setLoading] = useState(false)

  async function loadHistory() {
    setLoading(true)
    try {
      const data = await api.getDeploymentHistory(deployment.id)
      setHistory(data)
    } catch {
      toast('Failed to load history', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadHistory()
  }, [deployment.id])

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-ink font-semibold flex items-center gap-2">
          <History className="w-4 h-4" />
          Deployment History
        </h3>
        <Button onClick={loadHistory} icon={<RefreshCw className="w-4 h-4" />} variant="secondary" size="sm">
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-ink-tertiary text-sm"><Loader2 className="w-4 h-4 animate-spin" /> Loading history…</div>
      ) : history.length === 0 ? (
        <div className="text-center py-8">
          <History className="w-12 h-12 text-ink-disabled mx-auto mb-3" />
          <p className="text-ink-tertiary text-sm">No deployment history yet</p>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-canvas">
                <th className="text-left px-4 py-3 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Commit</th>
                <th className="text-left px-4 py-3 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-ink-tertiary font-semibold text-xs uppercase tracking-wide">Date</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {history.map((h, i) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 font-mono text-xs text-ink">{h.commit_sha?.slice(0, 8) || 'N/A'}</td>
                  <td className="px-4 py-3">
                    <Badge variant={h.status === 'live' ? 'active' : h.status === 'failed' ? 'failed' : 'pending'}>
                      {h.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-ink-secondary text-xs">{new Date(h.updated_at).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    {i > 0 && (
                      <Button icon={<RotateCcw className="w-3.5 h-3.5" />} variant="secondary" size="sm">
                        Rollback
                      </Button>
                    )}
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
