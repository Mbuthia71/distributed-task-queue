import { useState, useEffect } from 'react'
import { MessageSquare, Plus, Trash2, Copy, Check, BarChart3, Server, Globe, Mail, Map, KeyRound, Eye, EyeOff, RefreshCw, Key } from 'lucide-react'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'
import { useToast } from '../components/ui/Toast'

interface CloudKey {
  id: string
  name: string
  api_key: string
  sender_id?: string
  verified_sender_domain?: string
  allowed_domains?: string[]
  is_active: boolean
  created_at: string
}

interface UsageStats {
  sent_this_month: number
  delivered: number
  failed: number
  credits_used: number
}

export default function Infrastructure() {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState<'sms' | 'email' | 'mapping' | 'cli'>('sms')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [smsKeys, setSMSKeys] = useState<CloudKey[]>([])
  const [emailKeys, setEmailKeys] = useState<CloudKey[]>([])
  const [mappingKeys, setMappingKeys] = useState<CloudKey[]>([])
  const [smsStats, setSMSStats] = useState<UsageStats>({ sent_this_month: 0, delivered: 0, failed: 0, credits_used: 0 })
  const [emailStats, setEmailStats] = useState<UsageStats>({ sent_this_month: 0, delivered: 0, failed: 0, credits_used: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadKeys()
  }, [])

  async function loadKeys() {
    setLoading(true)
    try {
      // Mock data for demo - replace with actual API calls
      setSMSKeys([
        { id: '1', name: 'Production SMS', api_key: 'savannah_sms_live_abc123xyz', sender_id: 'SAVANNAH', is_active: true, created_at: '2024-01-15' },
        { id: '2', name: 'Development SMS', api_key: 'savannah_sms_live_def456uvw', sender_id: 'TEST', is_active: false, created_at: '2024-02-20' },
      ])
      setEmailKeys([
        { id: '1', name: 'App Transactional Emails', api_key: 'savannah_mail_live_ghi789rst', verified_sender_domain: 'myapp.com', is_active: true, created_at: '2024-01-10' },
      ])
      setMappingKeys([
        { id: '1', name: 'Production Map', api_key: 'savannah_map_live_jkl012opq', allowed_domains: ['myapp.com', 'localhost:3000'], is_active: true, created_at: '2024-01-05' },
      ])
      setSMSStats({ sent_this_month: 15420, delivered: 15280, failed: 140, credits_used: 1542 })
      setEmailStats({ sent_this_month: 8930, delivered: 8890, failed: 40, credits_used: 893 })
    } catch (e) {
      toast('Failed to load infrastructure keys', 'error')
    } finally {
      setLoading(false)
    }
  }

  function copyKey(key: string) {
    navigator.clipboard.writeText(key)
    toast('API key copied to clipboard', 'success')
  }

  return (
    <div className="max-w-6xl">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Cloud Infrastructure</h1>
        <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Unified API services for SMS, Email, and Mapping</p>
      </div>

      {/* Service Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {[
          { key: 'sms', label: 'SMS Infrastructure', icon: <MessageSquare className="w-4 h-4" /> },
          { key: 'email', label: 'Email Engine', icon: <Mail className="w-4 h-4" /> },
          { key: 'mapping', label: 'Mapping Services', icon: <Map className="w-4 h-4" /> },
          { key: 'cli', label: 'CLI Tool', icon: <KeyRound className="w-4 h-4" /> },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-accent text-white shadow-lg'
                : 'bg-surface text-ink-secondary hover:bg-canvas border border-border'
            }`}
          >
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-surface rounded-card border border-border p-12 text-center">
          <RefreshCw className="w-8 h-8 text-ink-disabled mx-auto mb-3 animate-spin" />
          <p className="text-ink-tertiary text-sm">Loading infrastructure...</p>
        </div>
      ) : (
        <>
          {activeTab === 'sms' && <SMSInfrastructure smsKeys={smsKeys} stats={smsStats} onCopy={copyKey} onRefresh={loadKeys} />}
          {activeTab === 'email' && <EmailInfrastructure emailKeys={emailKeys} stats={emailStats} onCopy={copyKey} onRefresh={loadKeys} />}
          {activeTab === 'mapping' && <MappingInfrastructure mappingKeys={mappingKeys} onCopy={copyKey} onRefresh={loadKeys} />}
          {activeTab === 'cli' && <CLIInfrastructure smsKeys={smsKeys} emailKeys={emailKeys} onCopy={copyKey} />}
        </>
      )}
    </div>
  )
}

function SMSInfrastructure({ smsKeys, stats, onCopy, onRefresh }: { smsKeys: CloudKey[]; stats: UsageStats; onCopy: (k: string) => void; onRefresh: () => void }) {
  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Sent This Month', value: stats.sent_this_month.toLocaleString(), icon: <MessageSquare className="w-4 h-4" /> },
          { label: 'Delivered', value: stats.delivered.toLocaleString(), icon: <Check className="w-4 h-4" /> },
          { label: 'Failed', value: stats.failed.toLocaleString(), icon: <Server className="w-4 h-4" /> },
          { label: 'Credits Used', value: stats.credits_used.toLocaleString(), icon: <BarChart3 className="w-4 h-4" /> },
        ].map(s => (
          <div key={s.label} className="bg-surface rounded-card shadow-card border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 bg-accent/10 rounded-lg text-accent">{s.icon}</div>
              <p className="text-ink-tertiary text-xs font-semibold uppercase tracking-wider">{s.label}</p>
            </div>
            <p className="text-ink text-xl font-black tracking-tight">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Keys Table */}
      <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-ink font-bold text-base">SMS API Keys</h2>
          <Button size="sm" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={onRefresh}>Refresh</Button>
        </div>
        <div className="divide-y divide-border">
          {smsKeys.map(key => (
            <div key={key.id} className="px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-ink font-semibold text-sm">{key.name}</p>
                  {key.is_active ? <Badge variant="active">Active</Badge> : <Badge variant="pending">Inactive</Badge>}
                </div>
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono text-ink-secondary bg-canvas px-2 py-1 rounded">{key.api_key}</code>
                  <button onClick={() => onCopy(key.api_key)} className="text-ink-tertiary hover:text-accent">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-ink-tertiary text-xs mt-1">Sender ID: {key.sender_id}</p>
              </div>
              <div className="text-right">
                <p className="text-ink-tertiary text-xs">Created {new Date(key.created_at).toLocaleDateString()}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* API Documentation */}
      <div className="bg-surface rounded-card shadow-card border border-border p-6">
        <h2 className="text-ink font-bold text-base mb-4 flex items-center gap-2">
          <KeyRound className="w-4 h-4" />API Documentation
        </h2>
        <div className="space-y-4">
          <div>
            <p className="text-ink-tertiary text-xs font-semibold mb-2">Endpoint</p>
            <code className="block bg-canvas border border-border rounded p-3 text-xs font-mono text-ink">
              POST https://api.savannahcloud.com/sms/send
            </code>
          </div>
          <div>
            <p className="text-ink-tertiary text-xs font-semibold mb-2">Headers</p>
            <code className="block bg-canvas border border-border rounded p-3 text-xs font-mono text-ink">
              Authorization: Bearer savannah_sms_live_...
            </code>
          </div>
          <div>
            <p className="text-ink-tertiary text-xs font-semibold mb-2">Payload</p>
            <code className="block bg-canvas border border-border rounded p-3 text-xs font-mono text-ink">
              {`{ "to": "+2547XXXXXXXX", "message": "Your verification code is 1234." }`}
            </code>
          </div>
        </div>
      </div>
    </div>
  )
}

function EmailInfrastructure({ emailKeys, stats, onCopy, onRefresh }: { emailKeys: CloudKey[]; stats: UsageStats; onCopy: (k: string) => void; onRefresh: () => void }) {
  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Sent This Month', value: stats.sent_this_month.toLocaleString(), icon: <Mail className="w-4 h-4" /> },
          { label: 'Delivered', value: stats.delivered.toLocaleString(), icon: <Check className="w-4 h-4" /> },
          { label: 'Bounced', value: stats.failed.toLocaleString(), icon: <Server className="w-4 h-4" /> },
          { label: 'Credits Used', value: stats.credits_used.toLocaleString(), icon: <BarChart3 className="w-4 h-4" /> },
        ].map(s => (
          <div key={s.label} className="bg-surface rounded-card shadow-card border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 bg-accent/10 rounded-lg text-accent">{s.icon}</div>
              <p className="text-ink-tertiary text-xs font-semibold uppercase tracking-wider">{s.label}</p>
            </div>
            <p className="text-ink text-xl font-black tracking-tight">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Keys Table */}
      <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-ink font-bold text-base">Email API Keys</h2>
          <Button size="sm" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={onRefresh}>Refresh</Button>
        </div>
        <div className="divide-y divide-border">
          {emailKeys.map(key => (
            <div key={key.id} className="px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-ink font-semibold text-sm">{key.name}</p>
                  {key.is_active ? <Badge variant="active">Active</Badge> : <Badge variant="pending">Inactive</Badge>}
                </div>
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono text-ink-secondary bg-canvas px-2 py-1 rounded">{key.api_key}</code>
                  <button onClick={() => onCopy(key.api_key)} className="text-ink-tertiary hover:text-accent">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                {key.verified_sender_domain && (
                  <div className="flex items-center gap-2 mt-1">
                    <Globe className="w-3 h-3 text-ink-tertiary" />
                    <p className="text-ink-tertiary text-xs">Domain: {key.verified_sender_domain}</p>
                    <Badge variant="active" size="sm">Verified</Badge>
                  </div>
                )}
              </div>
              <div className="text-right">
                <p className="text-ink-tertiary text-xs">Created {new Date(key.created_at).toLocaleDateString()}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Domain Verification Instructions */}
      <div className="bg-surface rounded-card shadow-card border border-border p-6">
        <h2 className="text-ink font-bold text-base mb-4 flex items-center gap-2">
          <Globe className="w-4 h-4" />Domain Verification
        </h2>
        <p className="text-ink-tertiary text-sm mb-4">Add these DNS records to your domain provider to verify your sender domain:</p>
        <div className="space-y-3">
          <div className="bg-canvas border border-border rounded p-3">
            <p className="text-ink-tertiary text-xs font-semibold mb-1">SPF Record</p>
            <code className="text-xs font-mono text-ink">v=spf1 include:savannahcloud.com ~all</code>
          </div>
          <div className="bg-canvas border border-border rounded p-3">
            <p className="text-ink-tertiary text-xs font-semibold mb-1">DKIM Record</p>
            <code className="text-xs font-mono text-ink">savannah._domainkey.yourdomain.com TXT "v=DKIM1; k=rsa; p=..."</code>
          </div>
          <div className="bg-canvas border border-border rounded p-3">
            <p className="text-ink-tertiary text-xs font-semibold mb-1">DMARC Record</p>
            <code className="text-xs font-mono text-ink">_dmarc.yourdomain.com TXT "v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com"</code>
          </div>
        </div>
      </div>

      {/* API Documentation */}
      <div className="bg-surface rounded-card shadow-card border border-border p-6">
        <h2 className="text-ink font-bold text-base mb-4 flex items-center gap-2">
          <KeyRound className="w-4 h-4" />API Documentation
        </h2>
        <div className="space-y-4">
          <div>
            <p className="text-ink-tertiary text-xs font-semibold mb-2">Endpoint</p>
            <code className="block bg-canvas border border-border rounded p-3 text-xs font-mono text-ink">
              POST https://api.savannahcloud.com/email/send
            </code>
          </div>
          <div>
            <p className="text-ink-tertiary text-xs font-semibold mb-2">Headers</p>
            <code className="block bg-canvas border border-border rounded p-3 text-xs font-mono text-ink">
              Authorization: Bearer savannah_mail_live_...
            </code>
          </div>
          <div>
            <p className="text-ink-tertiary text-xs font-semibold mb-2">Payload</p>
            <code className="block bg-canvas border border-border rounded p-3 text-xs font-mono text-ink">
              {`{ "from": "no-reply@yourdomain.com", "to": "customer@example.com", "subject": "Your Order Receipt", "html": "<h1>Thank you for your purchase...</h1>" }`}
            </code>
          </div>
        </div>
      </div>
    </div>
  )
}

function MappingInfrastructure({ mappingKeys, onCopy, onRefresh }: { mappingKeys: CloudKey[]; onCopy: (k: string) => void; onRefresh: () => void }) {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [keyName, setKeyName] = useState('')
  const [creating, setCreating] = useState(false)

  async function handleCreateKey() {
    if (!keyName.trim()) return
    setCreating(true)
    try {
      // TODO: Call API to create mapping key
      // For now, just show success
      setShowCreateModal(false)
      setKeyName('')
      onRefresh()
    } catch (err: any) {
      console.error('Failed to create key:', err)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Create Key Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/20 backdrop-blur-sm" onClick={e => { if (e.target === e.currentTarget) setShowCreateModal(false) }}>
          <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-md p-6">
            <h2 className="text-ink font-black text-lg mb-1">Create Mapping Key</h2>
            <p className="text-ink-tertiary text-sm mb-5">Give it a descriptive name for your map application.</p>
            <form onSubmit={e => { e.preventDefault(); handleCreateKey() }} className="space-y-4">
              <Input label="Key name" value={keyName} onChange={e => setKeyName(e.target.value)} required placeholder="e.g. Production Maps" icon={<Key className="w-4 h-4" />} />
              <div className="flex gap-2.5 pt-1">
                <Button type="submit" loading={creating} className="flex-1">Create key</Button>
                <Button type="button" variant="secondary" onClick={() => setShowCreateModal(false)} className="flex-1">Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Keys Table */}
      <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-ink font-bold text-base">Mapping API Keys</h2>
          <div className="flex gap-2">
            <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowCreateModal(true)}>Create Key</Button>
            <Button size="sm" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={onRefresh}>Refresh</Button>
          </div>
        </div>
        <div className="divide-y divide-border">
          {mappingKeys.map(key => (
            <div key={key.id} className="px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-ink font-semibold text-sm">{key.name}</p>
                  {key.is_active ? <Badge variant="active">Active</Badge> : <Badge variant="pending">Inactive</Badge>}
                </div>
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono text-ink-secondary bg-canvas px-2 py-1 rounded">{key.api_key}</code>
                  <button onClick={() => onCopy(key.api_key)} className="text-ink-tertiary hover:text-accent">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                {key.allowed_domains && key.allowed_domains.length > 0 && (
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <Globe className="w-3 h-3 text-ink-tertiary" />
                    {key.allowed_domains.map(d => (
                      <span key={d} className="text-xs bg-canvas border border-border px-2 py-0.5 rounded text-ink-secondary">{d}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="text-right">
                <p className="text-ink-tertiary text-xs">Created {new Date(key.created_at).toLocaleDateString()}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* API Documentation */}
      <div className="bg-surface rounded-card shadow-card border border-border p-6">
        <h2 className="text-ink font-bold text-base mb-4 flex items-center gap-2">
          <KeyRound className="w-4 h-4" />API Documentation
        </h2>
        <div className="space-y-4">
          <div>
            <p className="text-ink-tertiary text-xs font-semibold mb-2">Tile URL Format</p>
            <code className="block bg-canvas border border-border rounded p-3 text-xs font-mono text-ink break-all">
              https://api.savannahcloud.com/v1/maps/styles/v1/mapbox/streets-v11/tiles/{'{z}/{x}/{y}'}?key=YOUR_SAVANNAH_KEY
            </code>
          </div>
          <div>
            <p className="text-ink-tertiary text-xs font-semibold mb-2">Mapbox GL JS Initialization</p>
            <code className="block bg-canvas border border-border rounded p-3 text-xs font-mono text-ink">
              {`new mapboxgl.Map({
  container: 'map',
  style: 'https://api.savannahcloud.com/v1/maps/styles/v1/mapbox/streets-v11?key=YOUR_SAVANNAH_KEY',
  center: [36.8219, -1.2921],
  zoom: 12
})`}
            </code>
          </div>
          <div className="bg-amber-500/8 border border-amber-500/20 rounded p-3">
            <p className="text-amber-500 text-xs font-semibold mb-1">Security Note</p>
            <p className="text-amber-500/80 text-xs">Your Mapbox keys are never exposed to the client. All requests are proxied through Savannah Cloud's secure backend.</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function CLIInfrastructure({ smsKeys, emailKeys, onCopy }: { smsKeys: CloudKey[]; emailKeys: CloudKey[]; onCopy: (k: string) => void }) {
  const [copied, setCopied] = useState<string | null>(null)

  function copyCommand(cmd: string, id: string) {
    navigator.clipboard.writeText(cmd)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  return (
    <div className="space-y-6">
      <div className="bg-surface rounded-card shadow-card border border-border p-6">
        <h2 className="text-ink font-black text-base mb-4">Savannah Cloud CLI Tool</h2>
        <p className="text-ink-tertiary text-sm mb-6">Manage your infrastructure from the command line. Perfect for automation, scripts, and CI/CD pipelines.</p>
        
        <div className="space-y-6">
          {/* Installation */}
          <div>
            <h3 className="text-ink font-bold text-sm mb-3">Installation</h3>
            <div className="bg-canvas rounded-lg p-4 space-y-3">
              <div>
                <p className="text-ink-tertiary text-xs font-semibold mb-2">1. Build from source:</p>
                <div className="flex items-center justify-between gap-2 bg-ink/5 rounded p-3">
                  <code className="font-mono text-xs text-ink">git clone https://github.com/Mbuthia71/distributed-task-queue.git && cd cmd/cli && go build -o savannah</code>
                  <button onClick={() => copyCommand('git clone https://github.com/Mbuthia71/distributed-task-queue.git && cd cmd/cli && go build -o savannah', 'install')} className="flex-shrink-0 p-1 hover:bg-ink/10 rounded">
                    {copied === 'install' ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4 text-ink-tertiary" />}
                  </button>
                </div>
              </div>
              <div>
                <p className="text-ink-tertiary text-xs font-semibold mb-2">2. Set your API key:</p>
                <div className="flex items-center justify-between gap-2 bg-ink/5 rounded p-3">
                  <code className="font-mono text-xs text-ink">export SAVANNAH_API_KEY="rtq_your_key_here"</code>
                  <button onClick={() => copyCommand('export SAVANNAH_API_KEY="rtq_your_key_here"', 'apikey')} className="flex-shrink-0 p-1 hover:bg-ink/10 rounded">
                    {copied === 'apikey' ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4 text-ink-tertiary" />}
                  </button>
                </div>
              </div>
              <div>
                <p className="text-ink-tertiary text-xs font-semibold mb-2">3. Verify:</p>
                <div className="flex items-center justify-between gap-2 bg-ink/5 rounded p-3">
                  <code className="font-mono text-xs text-ink">./savannah version</code>
                  <button onClick={() => copyCommand('./savannah version', 'version')} className="flex-shrink-0 p-1 hover:bg-ink/10 rounded">
                    {copied === 'version' ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4 text-ink-tertiary" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Examples */}
          <div>
            <h3 className="text-ink font-bold text-sm mb-3">Quick Examples</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-canvas rounded-lg p-4">
                <p className="text-ink-tertiary text-xs font-semibold mb-2">Send SMS:</p>
                <div className="flex items-center justify-between gap-2 bg-ink/5 rounded p-2">
                  <code className="font-mono text-xs text-ink">savannah sms send --to +254712345678 --message "Hi"</code>
                  <button onClick={() => copyCommand('savannah sms send --to +254712345678 --message "Hi"', 'sms')} className="flex-shrink-0 p-1">
                    {copied === 'sms' ? <Check className="w-3 h-3 text-accent" /> : <Copy className="w-3 h-3 text-ink-tertiary" />}
                  </button>
                </div>
              </div>
              <div className="bg-canvas rounded-lg p-4">
                <p className="text-ink-tertiary text-xs font-semibold mb-2">Send Email:</p>
                <div className="flex items-center justify-between gap-2 bg-ink/5 rounded p-2">
                  <code className="font-mono text-xs text-ink">savannah email send --to user@example.com --subject "Hi" --body "Hello"</code>
                  <button onClick={() => copyCommand('savannah email send --to user@example.com --subject "Hi" --body "Hello"', 'email')} className="flex-shrink-0 p-1">
                    {copied === 'email' ? <Check className="w-3 h-3 text-accent" /> : <Copy className="w-3 h-3 text-ink-tertiary" />}
                  </button>
                </div>
              </div>
              <div className="bg-canvas rounded-lg p-4">
                <p className="text-ink-tertiary text-xs font-semibold mb-2">List DNS Records:</p>
                <div className="flex items-center justify-between gap-2 bg-ink/5 rounded p-2">
                  <code className="font-mono text-xs text-ink">savannah dns list --domain example.com</code>
                  <button onClick={() => copyCommand('savannah dns list --domain example.com', 'dns')} className="flex-shrink-0 p-1">
                    {copied === 'dns' ? <Check className="w-3 h-3 text-accent" /> : <Copy className="w-3 h-3 text-ink-tertiary" />}
                  </button>
                </div>
              </div>
              <div className="bg-canvas rounded-lg p-4">
                <p className="text-ink-tertiary text-xs font-semibold mb-2">Add DNS Record:</p>
                <div className="flex items-center justify-between gap-2 bg-ink/5 rounded p-2">
                  <code className="font-mono text-xs text-ink">savannah dns add --domain example.com --name www --type A --value 1.2.3.4</code>
                  <button onClick={() => copyCommand('savannah dns add --domain example.com --name www --type A --value 1.2.3.4', 'dnsadd')} className="flex-shrink-0 p-1">
                    {copied === 'dnsadd' ? <Check className="w-3 h-3 text-accent" /> : <Copy className="w-3 h-3 text-ink-tertiary" />}
                  </button>
                </div>
              </div>
              <div className="bg-canvas rounded-lg p-4">
                <p className="text-ink-tertiary text-xs font-semibold mb-2">List API Keys:</p>
                <div className="flex items-center justify-between gap-2 bg-ink/5 rounded p-2">
                  <code className="font-mono text-xs text-ink">savannah keys list</code>
                  <button onClick={() => copyCommand('savannah keys list', 'keys')} className="flex-shrink-0 p-1">
                    {copied === 'keys' ? <Check className="w-3 h-3 text-accent" /> : <Copy className="w-3 h-3 text-ink-tertiary" />}
                  </button>
                </div>
              </div>
              <div className="bg-canvas rounded-lg p-4">
                <p className="text-ink-tertiary text-xs font-semibold mb-2">Create API Key:</p>
                <div className="flex items-center justify-between gap-2 bg-ink/5 rounded p-2">
                  <code className="font-mono text-xs text-ink">savannah keys create --name "SMS" --scopes "sms"</code>
                  <button onClick={() => copyCommand('savannah keys create --name "SMS" --scopes "sms"', 'keyscreate')} className="flex-shrink-0 p-1">
                    {copied === 'keyscreate' ? <Check className="w-3 h-3 text-accent" /> : <Copy className="w-3 h-3 text-ink-tertiary" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Help */}
          <div className="bg-accent/10 border border-accent/20 rounded-lg p-4">
            <p className="text-accent font-semibold text-sm mb-2">Get Help</p>
            <div className="space-y-1 text-xs text-accent/80">
              <p>• <code className="bg-accent/20 px-1.5 py-0.5 rounded font-mono">savannah help</code> — Show all commands</p>
              <p>• <code className="bg-accent/20 px-1.5 py-0.5 rounded font-mono">savannah [command] -h</code> — Help for specific command</p>
              <p>• Full docs: <code className="bg-accent/20 px-1.5 py-0.5 rounded font-mono">cmd/cli/README.md</code> on GitHub</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
