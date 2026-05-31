import { useState, useEffect, FormEvent } from 'react'
import { Key, Plus, Trash2, Copy, CheckCircle, Eye, EyeOff } from 'lucide-react'
import { api } from '../lib/api'
import type { APIKey } from '../types/index'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import { useToast } from '../components/ui/Toast'
import { SkeletonRow } from '../components/ui/Skeleton'

export default function APIKeys() {
  const { toast } = useToast()
  const [keys, setKeys] = useState<APIKey[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [scopes, setScopes] = useState<string[]>(['*'])
  const [creating, setCreating] = useState(false)
  const [newKey, setNewKey] = useState<{ key: APIKey; raw_key: string } | null>(null)
  const [showKey, setShowKey] = useState(false)
  const [showCreate, setShowCreate] = useState(false)

  useEffect(() => {
    loadKeys()
  }, [])

  async function loadKeys() {
    try {
      setLoading(true)
      const data = await api.listAPIKeys()
      setKeys(Array.isArray(data) ? data : [])
    } catch (err: any) {
      const msg = typeof err === 'string' ? err : err?.message || 'Failed to load API keys'
      toast(msg, 'error')
    } finally {
      setLoading(false)
    }
  }

  function toggleScope(s: string) {
    if (s === '*') {
      setScopes(['*'])
      return
    }
    setScopes(prev => {
      const without = prev.filter(x => x !== '*')
      if (without.includes(s)) {
        const next = without.filter(x => x !== s)
        return next.length === 0 ? ['*'] : next
      }
      return [...without, s]
    })
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      toast('Key name is required', 'error')
      return
    }
    setCreating(true)
    try {
      const res = await api.createAPIKey(name, scopes)
      setNewKey(res)
      setKeys(prev => [res.key, ...prev])
      setName('')
      setScopes(['*'])
      setShowCreate(false)
      toast('API key created', 'success')
    } catch (err: any) {
      const msg = typeof err === 'string' ? err : err?.message || 'Failed to create API key'
      toast(msg, 'error')
    } finally {
      setCreating(false)
    }
  }

  async function handleDelete(id: string, keyName: string) {
    if (!confirm(`Revoke "${keyName}"? This cannot be undone.`)) return
    try {
      await api.deleteAPIKey(id)
      setKeys(k => k.filter(x => x.id !== id))
      toast('API key revoked', 'success')
    } catch (err: any) {
      const msg = typeof err === 'string' ? err : err?.message || 'Failed to revoke key'
      toast(msg, 'error')
    }
  }

  const ALL_SCOPES = ['email', 'sms', 'deployments', 'dns', 'jobs']

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 sm:mb-8 gap-3">
        <div>
          <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">API Keys</h1>
          <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Programmatic access to Savannah Cloud services</p>
        </div>
        <Button icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowCreate(true)}>
          <span className="hidden sm:inline">Create key</span>
          <span className="sm:hidden">New</span>
        </Button>
      </div>

      {/* API Usage Guide */}
      <div className="bg-surface rounded-card shadow-card border border-border p-5 mb-6">
        <h2 className="text-ink font-bold text-sm mb-3">How to use API keys</h2>
        <div className="space-y-4">
          <div>
            <p className="text-ink text-xs font-semibold mb-1">SMS API</p>
            <code className="block bg-canvas border border-border rounded p-2 text-[10px] font-mono text-ink-tertiary overflow-x-auto">
              POST https://api.savannahcloud.com/sms/send
              <br />
              Authorization: Bearer rtq_xxx
              <br />
              Content-Type: application/json
              <br />
              <br />
              {'{'}
              <br />
              &nbsp;&nbsp;"to": "+254712345678",
              <br />
              &nbsp;&nbsp;"message": "Hello"
              <br />
              {'}'}
            </code>
          </div>
          <div>
            <p className="text-ink text-xs font-semibold mb-1">Email API</p>
            <code className="block bg-canvas border border-border rounded p-2 text-[10px] font-mono text-ink-tertiary overflow-x-auto">
              POST https://api.savannahcloud.com/email/send
              <br />
              Authorization: Bearer rtq_xxx
              <br />
              Content-Type: application/json
              <br />
              <br />
              {'{'}
              <br />
              &nbsp;&nbsp;"to": "user@example.com",
              <br />
              &nbsp;&nbsp;"subject": "Hello",
              <br />
              &nbsp;&nbsp;"body": "Hi there"
              <br />
              {'}'}
            </code>
          </div>
          <div>
            <p className="text-ink text-xs font-semibold mb-1">Map Proxy API</p>
            <code className="block bg-canvas border border-border rounded p-2 text-[10px] font-mono text-ink-tertiary overflow-x-auto">
              GET https://api.savannahcloud.com/map/proxy?url=https://example.com/map
              <br />
              Authorization: Bearer rtq_xxx
              <br />
              <br />
              Proxies map tile requests and other geospatial data through Savannah Cloud
            </code>
          </div>
        </div>
      </div>

      {/* New key reveal banner */}
      {newKey?.raw_key && (
        <div className="bg-accent-bg border border-accent/20 rounded-card p-4 mb-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle className="w-4 h-4 text-accent" />
            <p className="text-accent font-semibold text-sm">Key created — copy it now, it won't be shown again</p>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-surface border border-border rounded-card px-3 py-2 text-xs font-mono text-ink overflow-auto">
              {showKey ? newKey.raw_key : '•'.repeat(40)}
            </code>
            <button
              onClick={() => setShowKey(s => !s)}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-border text-ink-tertiary hover:text-ink transition-colors"
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(newKey.raw_key!)
                toast('Copied!', 'success')
              }}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-border text-ink-tertiary hover:text-ink transition-colors"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Create key modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/20 backdrop-blur-sm"
          onClick={e => {
            if (e.target === e.currentTarget) setShowCreate(false)
          }}
        >
          <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-md p-6 animate-scale-in">
            <h2 className="text-ink font-black text-lg mb-1">Create API key</h2>
            <p className="text-ink-tertiary text-sm mb-5">Give it a descriptive name. The key will only be shown once.</p>
            <form onSubmit={handleCreate} className="space-y-4">
              <Input
                label="Key name"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                placeholder="e.g. Production CI"
                icon={<Key className="w-4 h-4" />}
              />
              <div>
                <p className="text-ink text-xs font-semibold mb-2">Scopes</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setScopes(['*'])}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                      scopes.includes('*')
                        ? 'bg-ink text-surface border-ink'
                        : 'border-border text-ink-tertiary hover:border-ink'
                    }`}
                  >
                    Full access
                  </button>
                  {ALL_SCOPES.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleScope(s)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                        !scopes.includes('*') && scopes.includes(s)
                          ? 'bg-ink text-surface border-ink'
                          : 'border-border text-ink-tertiary hover:border-ink'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2.5 pt-1">
                <Button type="submit" loading={creating} className="flex-1">
                  Create key
                </Button>
                <Button type="button" variant="secondary" onClick={() => setShowCreate(false)} className="flex-1">
                  Cancel
                </Button>
              </div>
            </form>
            <p className="text-ink-tertiary text-xs mt-4 p-3 bg-canvas rounded-card">
              Store keys securely — never expose in client-side code.
            </p>
          </div>
        </div>
      )}

      {/* Keys table */}
      <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
        <div className="hidden sm:grid grid-cols-[2fr_1fr_1fr_1fr_40px] items-center px-5 py-3 border-b border-border">
          {['Name', 'Scopes', 'Created', 'Last used', ''].map((h, i) => (
            <p key={i} className="text-ink-tertiary text-xs font-bold uppercase tracking-wider">
              {h}
            </p>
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
              <div
                key={k.id}
                className="flex sm:grid sm:grid-cols-[2fr_1fr_1fr_1fr_40px] items-center gap-3 sm:gap-0 px-5 py-4 hover:bg-canvas/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1 sm:flex-none">
                  <div className="w-8 h-8 bg-canvas rounded-lg flex items-center justify-center flex-shrink-0">
                    <Key className="w-3.5 h-3.5 text-ink-tertiary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-ink text-sm font-semibold truncate">{String(k.name)}</p>
                    <p className="text-ink-tertiary text-xs sm:hidden">
                      {new Date(String(k.created_at)).toLocaleDateString('en', {
                        month: 'short',
                        day: 'numeric',
                        year: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
                <div className="hidden sm:flex flex-wrap gap-1">
                  {(k.scopes ?? ['*']).map(s => (
                    <span key={s} className="px-1.5 py-0.5 bg-canvas border border-border rounded text-[10px] font-mono text-ink-tertiary">
                      {String(s)}
                    </span>
                  ))}
                </div>
                <p className="hidden sm:block text-ink-tertiary text-xs">
                  {new Date(String(k.created_at)).toLocaleDateString('en', {
                    month: 'short',
                    day: 'numeric',
                    year: '2-digit',
                  })}
                </p>
                <p className="hidden sm:block text-ink-tertiary text-xs">
                  {k.last_used_at ? new Date(String(k.last_used_at)).toLocaleDateString('en', { month: 'short', day: 'numeric' }) : 'Never'}
                </p>
                <button
                  onClick={() => handleDelete(String(k.id), String(k.name))}
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary hover:text-danger transition-colors"
                  title="Revoke key"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
