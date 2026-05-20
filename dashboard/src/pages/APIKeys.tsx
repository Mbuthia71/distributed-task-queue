import { useState, useEffect, FormEvent } from 'react'
import { Key, Plus, Trash2, Copy, CheckCircle, Loader2, Eye, EyeOff } from 'lucide-react'
import { api } from '../lib/api'
import type { APIKey } from '../types'

export default function APIKeys() {
  const [keys, setKeys] = useState<APIKey[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [newKey, setNewKey] = useState<APIKey | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [showKey, setShowKey] = useState(false)

  useEffect(() => {
    api.listAPIKeys().then(setKeys).catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setError('')
    setCreating(true)
    try {
      const k = await api.createAPIKey(name)
      setNewKey(k)
      setKeys(prev => [k, ...prev])
      setName('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setCreating(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Revoke this API key? This cannot be undone.')) return
    await api.deleteAPIKey(id).catch(() => {})
    setKeys(k => k.filter(x => x.id !== id))
  }

  function copyKey(val: string) {
    navigator.clipboard.writeText(val)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-gray-900 text-2xl font-bold">API Keys</h1>
        <p className="text-gray-500 text-sm mt-1">Manage keys for programmatic access to the Savannah Cloud API</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Keys list */}
        <div className="lg:col-span-2">
          {newKey?.key && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <p className="text-emerald-800 font-medium text-sm">Key created — copy it now, it won't be shown again</p>
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-white border border-emerald-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-800 overflow-auto">
                  {showKey ? newKey.key : newKey.key.replace(/./g, '•')}
                </code>
                <button onClick={() => setShowKey(s => !s)} className="text-emerald-600 hover:text-emerald-700 p-1.5">
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <button onClick={() => copyKey(newKey.key!)} className="text-emerald-600 hover:text-emerald-700 p-1.5">
                  {copied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-gray-900 font-semibold flex items-center gap-2">
                <Key className="w-4 h-4 text-gray-500" /> Your API Keys
              </h2>
            </div>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
              </div>
            ) : keys.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <Key className="w-8 h-8 text-gray-300 mb-3" />
                <p className="text-gray-500 text-sm">No API keys yet</p>
                <p className="text-gray-400 text-xs mt-1">Create a key to access the API programmatically</p>
              </div>
            ) : (
              <div>
                {keys.map(k => (
                  <div key={k.id} className="flex items-center justify-between px-5 py-4 border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                        <Key className="w-4 h-4 text-gray-500" />
                      </div>
                      <div>
                        <p className="text-gray-900 text-sm font-medium">{k.name}</p>
                        <p className="text-gray-400 text-xs">
                          Created {new Date(k.created_at).toLocaleDateString()}
                          {k.last_used_at && ` · Last used ${new Date(k.last_used_at).toLocaleDateString()}`}
                        </p>
                      </div>
                    </div>
                    <button onClick={() => handleDelete(k.id)} className="text-gray-300 hover:text-red-500 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Create form */}
        <div className="bg-white border border-gray-200 rounded-xl p-6 h-fit">
          <h2 className="text-gray-900 font-semibold mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4 text-gray-500" /> Create Key
          </h2>
          {error && <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg px-4 py-3 mb-4">{error}</div>}
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1.5">Key name</label>
              <input type="text" value={name} onChange={e => setName(e.target.value)} required placeholder="e.g. Production CI"
                className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <button type="submit" disabled={creating}
              className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors">
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create key
            </button>
          </form>
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <p className="text-gray-500 text-xs">Keys provide full access to your organization's API. Store them securely and never expose them in client-side code.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
