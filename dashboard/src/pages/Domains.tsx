import { useState, FormEvent } from 'react'
import { Globe, Plus, ExternalLink, MoreHorizontal, Shield, Lock } from 'lucide-react'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'
import DropdownMenu from '../components/ui/DropdownMenu'
import { useToast } from '../components/ui/Toast'

interface Domain {
  id: string
  hostname: string
  type: 'managed' | 'custom'
  status: 'active' | 'pending' | 'error'
  ssl: boolean
}

const mockDomains: Domain[] = [
  { id: '1', hostname: 'myapp.savannahcloud.com', type: 'managed', status: 'active', ssl: true },
  { id: '2', hostname: 'api.myapp.io', type: 'custom', status: 'pending', ssl: false },
]

const statusVariant: Record<string, 'active' | 'pending' | 'failed'> = {
  active: 'active', pending: 'pending', error: 'failed',
}

export default function Domains() {
  const { toast } = useToast()
  const [domains, setDomains] = useState<Domain[]>(mockDomains)
  const [showAdd, setShowAdd] = useState(false)
  const [hostname, setHostname] = useState('')
  const [adding, setAdding] = useState(false)

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    setAdding(true)
    await new Promise(r => setTimeout(r, 600))
    setDomains(d => [...d, { id: Date.now().toString(), hostname, type: 'custom', status: 'pending', ssl: false }])
    toast(`${hostname} added — configure DNS to activate`, 'info')
    setHostname(''); setShowAdd(false); setAdding(false)
  }

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-ink text-4xl font-black tracking-tight">Domains</h1>
          <p className="text-ink-tertiary text-sm mt-1.5">Manage custom domains and free subdomains</p>
        </div>
        <Button icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowAdd(true)}>
          Add domain +
        </Button>
      </div>

      {/* Info callout */}
      <div className="bg-accent-bg border border-accent/20 rounded-card p-4 mb-6 flex items-start gap-3">
        <Globe className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-accent font-semibold text-sm">Free subdomains included</p>
          <p className="text-accent/80 text-sm mt-0.5">Every project gets a free <code className="bg-accent/10 px-1.5 py-0.5 rounded text-xs font-mono">*.savannahcloud.com</code> subdomain with SSL auto-provisioned.</p>
        </div>
      </div>

      {/* Add domain modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/20 backdrop-blur-sm" onClick={e => { if (e.target === e.currentTarget) setShowAdd(false) }}>
          <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-md p-6 animate-scale-in">
            <h2 className="text-ink font-black text-lg mb-1">Add custom domain</h2>
            <p className="text-ink-tertiary text-sm mb-5">After adding, point an A record to <code className="font-mono text-xs bg-canvas px-1.5 py-0.5 rounded">178.105.152.34</code> in your DNS.</p>
            <form onSubmit={handleAdd} className="space-y-4">
              <Input label="Domain" value={hostname} onChange={e => setHostname(e.target.value)}
                required placeholder="yourdomain.com" icon={<Globe className="w-4 h-4" />} />
              <div className="flex gap-2.5 pt-1">
                <Button type="submit" loading={adding} className="flex-1">Add domain</Button>
                <Button type="button" variant="secondary" onClick={() => setShowAdd(false)} className="flex-1">Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
        <div className="grid grid-cols-[2fr_90px_80px_100px_40px] items-center px-5 py-3 border-b border-border">
          {['Domain', 'Type', 'SSL', 'Status', ''].map((h, i) => (
            <p key={i} className="text-ink-tertiary text-xs font-bold uppercase tracking-wider">{h}</p>
          ))}
        </div>
        <div className="divide-y divide-border">
          {domains.map(d => (
            <div key={d.id} className="grid grid-cols-[2fr_90px_80px_100px_40px] items-center px-5 py-4 hover:bg-canvas/60 transition-colors">
              <div className="flex items-center gap-2.5 min-w-0">
                <Globe className="w-4 h-4 text-ink-tertiary flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-ink text-sm font-semibold truncate">{d.hostname}</p>
                  {d.status === 'active' && <a href={`https://${d.hostname}`} target="_blank" rel="noreferrer" className="text-ink-tertiary text-xs hover:text-ink flex items-center gap-0.5">Visit <ExternalLink className="w-2.5 h-2.5" /></a>}
                </div>
              </div>
              <Badge variant={d.type === 'managed' ? 'building' : 'neutral'} className="w-fit">{d.type}</Badge>
              <div className="flex items-center gap-1.5">
                {d.ssl ? <Lock className="w-3.5 h-3.5 text-accent" /> : <Shield className="w-3.5 h-3.5 text-ink-disabled" />}
                <span className={`text-xs font-semibold ${d.ssl ? 'text-accent' : 'text-ink-disabled'}`}>{d.ssl ? 'Active' : 'Pending'}</span>
              </div>
              <Badge variant={statusVariant[d.status] ?? 'neutral'} className="capitalize w-fit">{d.status}</Badge>
              <DropdownMenu
                trigger={<button className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary hover:text-ink"><MoreHorizontal className="w-4 h-4" /></button>}
                items={[
                  { label: 'Check DNS', onClick: () => toast('DNS check started', 'info') },
                  { label: 'Copy domain', onClick: () => { navigator.clipboard.writeText(d.hostname); toast('Copied!', 'success') } },
                  { separator: true },
                  { label: 'Remove', variant: 'danger', onClick: () => { setDomains(prev => prev.filter(x => x.id !== d.id)); toast('Domain removed', 'info') } },
                ]}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
