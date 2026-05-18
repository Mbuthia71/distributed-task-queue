import { useState, useEffect } from 'react'
import { api } from '../lib/api'

function fmt(ts) {
  if (!ts) return 'Never'
  return new Date(ts).toLocaleString()
}

export default function APIKeys() {
  const [keys, setKeys]       = useState([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [revealed, setRevealed] = useState(null) // { id, raw_key }
  const [error, setError]     = useState('')

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const data = await api.listAPIKeys()
      setKeys(data || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleCreate(e) {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    setError('')
    try {
      const data = await api.createAPIKey(newName.trim())
      setRevealed({ id: data.key.id, raw: data.raw_key })
      setNewName('')
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setCreating(false)
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this API key? This cannot be undone.')) return
    try {
      await api.deleteAPIKey(id)
      setKeys((prev) => prev.filter((k) => k.id !== id))
      if (revealed?.id === id) setRevealed(null)
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">API Keys</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Use these keys to authenticate API requests from your apps and CI pipelines.
        </p>
      </div>

      {/* Create key form */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Create new key</h2>
        <form onSubmit={handleCreate} className="flex gap-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. CI pipeline, Production app"
            className="flex-1 px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
          <button
            type="submit"
            disabled={creating || !newName.trim()}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            {creating ? 'Creating…' : 'Generate key'}
          </button>
        </form>

        {/* One-time reveal */}
        {revealed && (
          <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-sm font-semibold text-green-800 mb-2">
              ✓ Key created — copy it now, it won't be shown again
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-white border border-green-300 rounded px-3 py-2 text-sm font-mono text-green-900 break-all">
                {revealed.raw}
              </code>
              <button
                onClick={() => { navigator.clipboard.writeText(revealed.raw); }}
                className="shrink-0 text-green-700 hover:text-green-900 text-sm border border-green-300 px-3 py-2 rounded-lg"
              >
                Copy
              </button>
            </div>
            <p className="text-xs text-green-700 mt-2">
              Pass as <code className="bg-green-100 px-1 rounded">X-API-Key</code> header or{' '}
              <code className="bg-green-100 px-1 rounded">Authorization: Bearer &lt;key&gt;</code>
            </p>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-4">
          {error}
        </div>
      )}

      {/* Keys table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="min-w-full divide-y divide-gray-100">
          <thead className="bg-gray-50">
            <tr>
              {['Name', 'Prefix', 'Created', 'Last used', ''].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-sm">Loading…</td>
              </tr>
            ) : keys.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-sm">
                  No API keys yet. Create one above.
                </td>
              </tr>
            ) : (
              keys.map((k) => (
                <tr key={k.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-sm font-medium text-gray-800">{k.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{k.prefix}…</td>
                  <td className="px-4 py-3 text-sm text-gray-500">{fmt(k.created_at)}</td>
                  <td className="px-4 py-3 text-sm text-gray-400">{fmt(k.last_used_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(k.id)}
                      className="text-red-500 hover:text-red-700 text-xs font-medium"
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
