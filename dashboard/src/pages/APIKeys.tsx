import { useState, useEffect, FormEvent } from 'react'
import { Key, Plus, Trash2, Copy, CheckCircle, Eye, EyeOff, MoreHorizontal } from 'lucide-react'
import { api } from '../lib/api'
import type { APIKey } from '../types'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import DropdownMenu from '../components/ui/DropdownMenu'
import { useToast } from '../components/ui/Toast'
import { SkeletonRow } from '../components/ui/Skeleton'

export default function APIKeys() {
  const { toast } = useToast()
  const [keys, setKeys] = useState<APIKey[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [newKey, setNewKey] = useState<APIKey | null>(null)
  const [showKey, setShowKey] = useState(false)
  const [showCreate, setShowCreate] = useState(false)

  useEffect(() => {
    api.listAPIKeys().then(setKeys).catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setCreating(true)
    try {
      const k = await api.createAPIKey(name)
      setNewKey(k)
      setKeys(prev => [k, ...prev])
      setName(''); setShowCreate(false)
      toast('API key created — copy it now!', 'success')
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setCreating(false)
    }
  }

  async function handleDelete(id: string, keyName: string) {
    if (!confirm(`Revoke "${keyName}"? This cannot be undone.`)) return
    await api.deleteAPIKey(id).catch(() => {})
    setKeys(k => k.filter(x => x.id !== id))
    toast('API key revoked', 'info')
  }

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-ink text-4xl font-black tracking-tight">API Keys</h1>
          <p className="text-ink-tertiary text-sm mt-1.5">Programmatic access to the Savannah Cloud API</p>
        </div>
        <Button icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowCreate(true)}>Create key +</Button>
      </div>

      {/* New key reveal banner */}
      {newKey?.key && (
        <div className="bg-accent-bg border border-accent/20 rounded-card p-4 mb-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle className="w-4 h-4 text-accent" />
            <p className="text-accent font-semibold text-sm">Key created — copy it now, it won't be shown again</p>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-surface border border-border rounded-card px-3 py-2 text-xs font-mono text-ink overflow-auto">
              {showKey ? newKey.key : '•'.repeat(40)}
            </code>
            <button onClick={() => setShowKey(s => !s)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-border text-ink-tertiary hover:text-ink transition-colors">
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button onClick={() => { navigator.clipboard.writeText(newKey.key!); toast('Copied!', 'success') }}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-border text-ink-tertiary hover:text-ink transition-colors">
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Create key modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/20 backdrop-blur-sm" onClick={e => { if (e.target === e.currentTarget) setShowCreate(false) }}>
          <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-md p-6 animate-scale-in">
            <h2 className="text-ink font-black text-lg mb-1">Create API key</h2>
            <p className="text-ink-tertiary text-sm mb-5">Give it a descriptive name. The key will only be shown once.</p>
            <form onSubmit={handleCreate} className="space-y-4">
              <Input label="Key name" value={name} onChange={e => setName(e.target.value)}
                required placeholder="e.g. Production CI" icon={<Key className="w-4 h-4" />} />
              <div className="flex gap-2.5 pt-1">
                <Button type="submit" loading={creating} className="flex-1">Create key</Button>
                <Button type="button" variant="secondary" onClick={() => setShowCreate(false)} className="flex-1">Cancel</Button>
              </div>
            </form>
            <p className="text-ink-tertiary text-xs mt-4 p-3 bg-canvas rounded-card">Keys provide full access to your API. Store them securely — never expose in client-side code.</p>
          </div>
        </div>
      )}

      {/* Keys table */}
      <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
        <div className="grid grid-cols-[2fr_1fr_1fr_40px] items-center px-5 py-3 border-b border-border">
          {['Name', 'Created', 'Last used', ''].map((h, i) => (
            <p key={i} className="text-ink-tertiary text-xs font-bold uppercase tracking-wider">{h}</p>
          ))}
        </div>
        {loading ? (
          <div>{[...Array(3)].map((_, i) => <SkeletonRow key={i} />)}</div>
        ) : keys.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <Key className="w-8 h-8 text-ink-disabled mb-3" />
            <p className="text-ink-secondary font-semibold text-sm">No API keys yet</p>
            <p className="text-ink-tertiary text-xs mt-1">Create a key to access the API programmatically</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {keys.map(k => (
              <div key={k.id} className="grid grid-cols-[2fr_1fr_1fr_40px] items-center px-5 py-4 hover:bg-canvas/60 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 bg-canvas rounded-lg flex items-center justify-center flex-shrink-0">
                    <Key className="w-3.5 h-3.5 text-ink-tertiary" />
                  </div>
                  <p className="text-ink text-sm font-semibold truncate">{k.name}</p>
                </div>
                <p className="text-ink-tertiary text-xs">{new Date(k.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric', year: '2-digit' })}</p>
                <p className="text-ink-tertiary text-xs">{k.last_used_at ? new Date(k.last_used_at).toLocaleDateString('en', { month: 'short', day: 'numeric' }) : 'Never'}</p>
                <DropdownMenu
                  trigger={<button className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary hover:text-ink"><MoreHorizontal className="w-4 h-4" /></button>}
                  items={[
                    { label: 'Copy key ID', icon: <Copy className="w-4 h-4" />, onClick: () => { navigator.clipboard.writeText(k.id); toast('ID copied', 'info') } },
                    { separator: true },
                    { label: 'Revoke key', icon: <Trash2 className="w-4 h-4" />, variant: 'danger', onClick: () => handleDelete(k.id, k.name) },
                  ]}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
