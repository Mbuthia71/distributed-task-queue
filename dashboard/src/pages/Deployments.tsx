import { useState, FormEvent } from 'react'
import { Rocket, Github, ExternalLink, RefreshCw, Plus, Loader2, CheckCircle, XCircle, Clock } from 'lucide-react'
import { api } from '../lib/api'

interface DeployForm {
  repo_url: string
  branch: string
}

const mockDeployments = [
  { id: '1', repo_url: 'https://github.com/acme/frontend', branch: 'main', status: 'live' as const, url: 'https://frontend.savannahcloud.com', created_at: new Date(Date.now() - 86400000).toISOString() },
  { id: '2', repo_url: 'https://github.com/acme/api-service', branch: 'main', status: 'building' as const, url: undefined, created_at: new Date(Date.now() - 3600000).toISOString() },
]

type DeployStatus = 'live' | 'building' | 'failed' | 'queued'

const statusConfig: Record<DeployStatus, { label: string; icon: React.ElementType; cls: string }> = {
  live: { label: 'Live', icon: CheckCircle, cls: 'text-emerald-600 bg-emerald-50' },
  building: { label: 'Building', icon: Loader2, cls: 'text-blue-600 bg-blue-50' },
  failed: { label: 'Failed', icon: XCircle, cls: 'text-red-600 bg-red-50' },
  queued: { label: 'Queued', icon: Clock, cls: 'text-gray-600 bg-gray-100' },
}

export default function Deployments() {
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<DeployForm>({ repo_url: '', branch: 'main' })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  async function handleDeploy(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api.pushJob({ type: 'git_deploy', payload: { repo_url: form.repo_url, branch: form.branch } })
      setSuccess(`Deployment queued for ${form.repo_url}`)
      setForm({ repo_url: '', branch: 'main' })
      setShowForm(false)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-gray-900 text-2xl font-bold">Deployments</h1>
          <p className="text-gray-500 text-sm mt-1">Deploy projects directly from GitHub</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Deployment
        </button>
      </div>

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg px-4 py-3 mb-6 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          {success}
        </div>
      )}

      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 mb-6">
          <h2 className="text-gray-900 font-semibold mb-4 flex items-center gap-2">
            <Github className="w-4 h-4" /> Deploy from GitHub
          </h2>
          {error && <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg px-4 py-3 mb-4">{error}</div>}
          <form onSubmit={handleDeploy} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-1.5">GitHub Repository URL</label>
                <input
                  type="url"
                  value={form.repo_url}
                  onChange={e => setForm(f => ({ ...f, repo_url: e.target.value }))}
                  required
                  placeholder="https://github.com/user/repo"
                  className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-1.5">Branch</label>
                <input
                  type="text"
                  value={form.branch}
                  onChange={e => setForm(f => ({ ...f, branch: e.target.value }))}
                  placeholder="main"
                  className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
                Deploy
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="text-gray-500 hover:text-gray-700 text-sm px-4 py-2">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Deployments list */}
      <div className="space-y-3">
        {mockDeployments.map(dep => {
          const s = statusConfig[dep.status] ?? statusConfig.queued
          const Icon = s.icon
          const repoName = dep.repo_url.replace('https://github.com/', '')
          return (
            <div key={dep.id} className="bg-white border border-gray-200 rounded-xl p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-gray-900 rounded-lg flex items-center justify-center">
                    <Github className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-gray-900 font-medium text-sm">{repoName}</p>
                    <p className="text-gray-400 text-xs">Branch: {dep.branch} · {new Date(dep.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${s.cls}`}>
                    <Icon className={`w-3.5 h-3.5 ${dep.status === 'building' ? 'animate-spin' : ''}`} />
                    {s.label}
                  </span>
                  {dep.url && (
                    <a href={dep.url} target="_blank" rel="noreferrer" className="text-gray-400 hover:text-gray-600">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  <button className="text-gray-400 hover:text-gray-600">
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
        {mockDeployments.length === 0 && (
          <div className="text-center py-16 bg-white border border-gray-200 rounded-xl">
            <Rocket className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 text-sm">No deployments yet</p>
            <button onClick={() => setShowForm(true)} className="text-emerald-600 text-sm mt-2 hover:text-emerald-700">
              Deploy your first project →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
