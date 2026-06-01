import { useState } from 'react'
import { Plus, Copy, Eye, EyeOff, Trash2, AlertCircle, CheckCircle } from 'lucide-react'

interface APIKey {
  id: string
  name: string
  key: string
  maskedKey: string
  created: string
  lastUsed: string
  permissions: string[]
  status: 'active' | 'revoked'
}

export default function APIKeysPage() {
  const [apiKeys, setApiKeys] = useState<APIKey[]>([
    {
      id: '1',
      name: 'Production API Key',
      key: 'sk_live_abc123def456ghi789jkl012mno345pqr',
      maskedKey: 'sk_live_••••••••••••••••••••••••••••••••',
      created: 'March 15, 2026',
      lastUsed: '2 minutes ago',
      permissions: ['read:deployments', 'write:deployments', 'read:billing'],
      status: 'active'
    },
    {
      id: '2',
      name: 'CI/CD Pipeline',
      key: 'sk_live_xyz789abc456def123ghi789jkl012mno',
      maskedKey: 'sk_live_••••••••••••••••••••••••••••••••',
      created: 'February 1, 2026',
      lastUsed: '1 hour ago',
      permissions: ['write:deployments', 'read:deployments'],
      status: 'active'
    },
    {
      id: '3',
      name: 'Monitoring Bot',
      key: 'sk_live_mon123bot456key789abc012def345ghi',
      maskedKey: 'sk_live_••••••••••••••••••••••••••••••••',
      created: 'January 10, 2026',
      lastUsed: '30 minutes ago',
      permissions: ['read:metrics', 'read:deployments'],
      status: 'active'
    }
  ])

  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(new Set())
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showNewKeyModal, setShowNewKeyModal] = useState(false)
  const [newKeyName, setNewKeyName] = useState('')
  const [newKeyPermissions, setNewKeyPermissions] = useState<string[]>(['read:deployments'])

  const toggleKeyVisibility = (id: string) => {
    const newVisible = new Set(visibleKeys)
    if (newVisible.has(id)) {
      newVisible.delete(id)
    } else {
      newVisible.add(id)
    }
    setVisibleKeys(newVisible)
  }

  const copyToClipboard = (key: string, id: string) => {
    navigator.clipboard.writeText(key)
    setCopiedKey(id)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const revokeKey = (id: string) => {
    setApiKeys(apiKeys.map(k => k.id === id ? { ...k, status: 'revoked' } : k))
  }

  const createNewKey = () => {
    if (!newKeyName.trim()) return
    
    const newKey: APIKey = {
      id: Date.now().toString(),
      name: newKeyName,
      key: `sk_live_${Math.random().toString(36).substring(2, 38)}`,
      maskedKey: `sk_live_••••••••••••••••••••••••••••••••`,
      created: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      lastUsed: 'Never',
      permissions: newKeyPermissions,
      status: 'active'
    }
    
    setApiKeys([newKey, ...apiKeys])
    setNewKeyName('')
    setNewKeyPermissions(['read:deployments'])
    setShowNewKeyModal(false)
  }

  const allPermissions = [
    'read:deployments',
    'write:deployments',
    'delete:deployments',
    'read:billing',
    'write:billing',
    'read:metrics',
    'read:domains',
    'write:domains',
    'read:team',
    'write:team'
  ]

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-neutral-900">API Keys</h1>
          <p className="text-neutral-600 mt-2">Manage API keys for programmatic access to your account</p>
        </div>
        <button
          onClick={() => setShowNewKeyModal(true)}
          className="btn btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Create API Key
        </button>
      </div>

      {/* Info Box */}
      <div className="card bg-blue-50 border border-blue-200">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-semibold text-blue-900">Keep your API keys secure</p>
            <p className="text-sm text-blue-800 mt-1">Never share your API keys publicly. Treat them like passwords. If you suspect a key has been compromised, revoke it immediately.</p>
          </div>
        </div>
      </div>

      {/* API Keys List */}
      <div className="space-y-4">
        {apiKeys.map((apiKey) => (
          <div key={apiKey.id} className={`card ${apiKey.status === 'revoked' ? 'opacity-50' : ''}`}>
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-lg font-bold text-neutral-900">{apiKey.name}</h3>
                  <span className={`text-xs px-3 py-1 rounded-full font-medium ${
                    apiKey.status === 'active'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-neutral-100 text-neutral-700'
                  }`}>
                    {apiKey.status === 'active' ? 'Active' : 'Revoked'}
                  </span>
                </div>
                <p className="text-neutral-600 text-sm">Created {apiKey.created} • Last used {apiKey.lastUsed}</p>
              </div>
              {apiKey.status === 'active' && (
                <button
                  onClick={() => revokeKey(apiKey.id)}
                  className="btn btn-sm btn-danger"
                >
                  Revoke
                </button>
              )}
            </div>

            {/* Key Display */}
            <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200 mb-4 font-mono text-sm">
              <div className="flex items-center justify-between">
                <span className="text-neutral-600 break-all">
                  {visibleKeys.has(apiKey.id) ? apiKey.key : apiKey.maskedKey}
                </span>
                <div className="flex items-center gap-2 ml-4 flex-shrink-0">
                  <button
                    onClick={() => toggleKeyVisibility(apiKey.id)}
                    className="p-2 hover:bg-neutral-200 rounded-lg transition-colors"
                    title={visibleKeys.has(apiKey.id) ? 'Hide' : 'Show'}
                  >
                    {visibleKeys.has(apiKey.id) ? (
                      <EyeOff className="w-4 h-4 text-neutral-600" />
                    ) : (
                      <Eye className="w-4 h-4 text-neutral-600" />
                    )}
                  </button>
                  <button
                    onClick={() => copyToClipboard(apiKey.key, apiKey.id)}
                    className="p-2 hover:bg-neutral-200 rounded-lg transition-colors"
                    title="Copy to clipboard"
                  >
                    {copiedKey === apiKey.id ? (
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4 text-neutral-600" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Permissions */}
            <div>
              <p className="text-sm font-semibold text-neutral-900 mb-3">Permissions</p>
              <div className="flex flex-wrap gap-2">
                {apiKey.permissions.map((perm) => (
                  <span key={perm} className="text-xs px-3 py-1 rounded-full bg-primary-100 text-primary-700 font-medium">
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* New Key Modal */}
      {showNewKeyModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 animate-slide-in-up">
            <h2 className="text-2xl font-bold text-neutral-900 mb-4">Create API Key</h2>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-semibold text-neutral-900 mb-2">Key Name</label>
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="e.g., Production API Key"
                  className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-neutral-900 mb-3">Permissions</label>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {allPermissions.map((perm) => (
                    <label key={perm} className="flex items-center gap-3 p-2 rounded-lg hover:bg-neutral-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newKeyPermissions.includes(perm)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setNewKeyPermissions([...newKeyPermissions, perm])
                          } else {
                            setNewKeyPermissions(newKeyPermissions.filter(p => p !== perm))
                          }
                        }}
                        className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="text-sm text-neutral-700">{perm}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowNewKeyModal(false)}
                className="flex-1 btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={createNewKey}
                disabled={!newKeyName.trim()}
                className="flex-1 btn btn-primary"
              >
                Create Key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Documentation */}
      <div className="card">
        <h2 className="text-xl font-bold text-neutral-900 mb-4">API Documentation</h2>
        <p className="text-neutral-600 mb-4">Learn how to use the Savannah Cloud API to automate your deployments and manage your infrastructure.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a href="#" className="p-4 rounded-lg border border-neutral-200 hover:border-primary-300 hover:bg-primary-50 transition-colors">
            <h3 className="font-semibold text-neutral-900 mb-2">Getting Started</h3>
            <p className="text-sm text-neutral-600">Learn the basics of the API and how to authenticate</p>
          </a>
          <a href="#" className="p-4 rounded-lg border border-neutral-200 hover:border-primary-300 hover:bg-primary-50 transition-colors">
            <h3 className="font-semibold text-neutral-900 mb-2">API Reference</h3>
            <p className="text-sm text-neutral-600">Complete reference for all API endpoints</p>
          </a>
          <a href="#" className="p-4 rounded-lg border border-neutral-200 hover:border-primary-300 hover:bg-primary-50 transition-colors">
            <h3 className="font-semibold text-neutral-900 mb-2">Code Examples</h3>
            <p className="text-sm text-neutral-600">Examples in Python, Node.js, and Go</p>
          </a>
        </div>
      </div>
    </div>
  )
}
