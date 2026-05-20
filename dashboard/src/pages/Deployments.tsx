import { useState, useEffect, FormEvent } from 'react'
import { Rocket, GitBranch, Plus, ExternalLink, MoreHorizontal, RefreshCw } from 'lucide-react'
import { api } from '../lib/api'
import type { Job, Deployment } from '../types'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'
import DropdownMenu from '../components/ui/DropdownMenu'
import { useToast } from '../components/ui/Toast'
import { Skeleton } from '../components/ui/Skeleton'

const mockDeployments: Deployment[] = [
  { id: '1', repo_url: 'https://github.com/acme/frontend', branch: 'main', status: 'live', url: 'https://frontend.savannahcloud.com', created_at: new Date(Date.now() - 86400000).toISOString(), updated_at: new Date().toISOString() },
  { id: '2', repo_url: 'https://github.com/acme/api-service', branch: 'main', status: 'building', url: undefined, created_at: new Date(Date.now() - 3600000).toISOString(), updated_at: new Date().toISOString() },
  { id: '3', repo_url: 'https://github.com/acme/worker', branch: 'develop', status: 'failed', url: undefined, created_at: new Date(Date.now() - 7200000).toISOString(), updated_at: new Date().toISOString() },
]

const statusVariant: Record<string, 'active' | 'building' | 'failed' | 'pending'> = {
  live: 'active', building: 'building', failed: 'failed', queued: 'pending',
}

export default function Deployments() {
  const { toast } = useToast()
  const [showForm, setShowForm] = useState(false)
  const [repoUrl, setRepoUrl] = useState('')
  const [branch, setBranch] = useState('main')
  const [deploying, setDeploying] = useState(false)

  async function handleDeploy(e: FormEvent) {
    e.preventDefault()
    setDeploying(true)
    try {
      await api.pushJob({ type: 'git_deploy', payload: { repo_url: repoUrl, branch } })
      toast('Deployment queued successfully', 'success')
      setRepoUrl(''); setBranch('main'); setShowForm(false)
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setDeploying(false)
    }
  }

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-ink text-4xl font-black tracking-tight">Deployments</h1>
          <p className="text-ink-tertiary text-sm mt-1.5">Deploy projects directly from GitHub</p>
        </div>
        <Button icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowForm(true)}>
          New deployment +
        </Button>
      </div>

      {/* Deploy form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/20 backdrop-blur-sm" onClick={e => { if (e.target === e.currentTarget) setShowForm(false) }}>
          <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-md p-6 animate-scale-in">
            <h2 className="text-ink font-black text-lg mb-1">Deploy from GitHub</h2>
            <p className="text-ink-tertiary text-sm mb-5">Enter your repo URL and branch to queue a deployment.</p>
            <form onSubmit={handleDeploy} className="space-y-4">
              <Input label="Repository URL" type="url" value={repoUrl} onChange={e => setRepoUrl(e.target.value)}
                required placeholder="https://github.com/user/repo" icon={<GitBranch className="w-4 h-4" />} />
              <Input label="Branch" value={branch} onChange={e => setBranch(e.target.value)} placeholder="main" />
              <div className="flex gap-2.5 pt-1">
                <Button type="submit" loading={deploying} icon={<Rocket className="w-3.5 h-3.5" />} className="flex-1">Deploy</Button>
                <Button type="button" variant="secondary" onClick={() => setShowForm(false)} className="flex-1">Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
        <div className="grid grid-cols-[2fr_1fr_100px_80px_40px] items-center px-5 py-3 border-b border-border">
          {['Project', 'Branch', 'Status', 'Deployed', ''].map((h, i) => (
            <p key={i} className="text-ink-tertiary text-xs font-bold uppercase tracking-wider">{h}</p>
          ))}
        </div>
        {mockDeployments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Rocket className="w-8 h-8 text-ink-disabled mb-3" />
            <p className="text-ink-secondary font-semibold text-sm">No deployments yet</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {mockDeployments.map(dep => {
              const name = dep.repo_url.replace('https://github.com/', '')
              return (
                <div key={dep.id} className="grid grid-cols-[2fr_1fr_100px_80px_40px] items-center px-5 py-4 hover:bg-canvas/60 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 bg-ink rounded-lg flex items-center justify-center flex-shrink-0">
                      <Rocket className="w-3.5 h-3.5 text-surface" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-ink text-sm font-semibold truncate">{name}</p>
                      {dep.url && <a href={dep.url} target="_blank" rel="noreferrer" className="text-ink-tertiary text-xs hover:text-ink flex items-center gap-0.5">{dep.url.replace('https://', '')} <ExternalLink className="w-2.5 h-2.5" /></a>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-ink-secondary text-sm">
                    <GitBranch className="w-3 h-3 text-ink-tertiary" />{dep.branch}
                  </div>
                  <Badge variant={statusVariant[dep.status] ?? 'neutral'} className="capitalize w-fit">{dep.status}</Badge>
                  <p className="text-ink-tertiary text-xs">{new Date(dep.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</p>
                  <DropdownMenu
                    trigger={<button className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary hover:text-ink"><MoreHorizontal className="w-4 h-4" /></button>}
                    items={[
                      { label: 'View logs', onClick: () => {} },
                      { label: 'Redeploy', icon: <RefreshCw className="w-4 h-4" />, onClick: () => {} },
                      { separator: true },
                      { label: 'Delete', variant: 'danger', onClick: () => {} },
                    ]}
                  />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
