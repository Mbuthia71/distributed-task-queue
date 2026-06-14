import { useState, useEffect, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Globe, Plus, Copy, Check, Server, ChevronRight, Trash2,
  ArrowRight, MoreHorizontal, AlertCircle, Database, Search, Rocket, ExternalLink,
} from 'lucide-react'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'
import DropdownMenu from '../components/ui/DropdownMenu'
import { useToast } from '../components/ui/Toast'
import { api } from '../lib/api'
import type { CustomDomain, DNSRecord, Nameserver } from '../types'

type Tab = 'domains' | 'records' | 'nameservers'

/** Normalise a PowerDNS FQDN record name relative to the zone root.
 *  "campusluku.co.ke."  + zone "campusluku.co.ke" → "@"
 *  "www.campusluku.co.ke." + zone "campusluku.co.ke" → "www"
 *  "_dmarc.campusluku.co.ke." → "_dmarc"
 */
function displayRecordName(rawName: string, zone: string): string {
  const name = rawName.endsWith('.') ? rawName.slice(0, -1) : rawName
  const z    = zone.endsWith('.')   ? zone.slice(0, -1)    : zone
  if (name === z)                    return '@'
  if (name.endsWith('.' + z))        return name.slice(0, name.length - z.length - 1)
  return name
}

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      className="p-1.5 rounded-md hover:bg-canvas text-ink-tertiary hover:text-ink transition-colors"
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  )
}

function NSCard({ ns }: { ns: Nameserver }) {
  return (
    <div className="bg-canvas border border-border rounded-xl p-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 bg-ink rounded-lg flex items-center justify-center flex-shrink-0">
          <Server className="w-4 h-4 text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-ink font-bold text-sm">{ns.host}</p>
          <p className="text-ink-tertiary text-xs font-mono">{ns.ip}</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Badge variant="active" className="text-xs">{ns.label}</Badge>
        <CopyBtn text={ns.host} />
      </div>
    </div>
  )
}

const RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV']

export default function Domains() {
  const { toast } = useToast()

  const [tab, setTab] = useState<Tab>('domains')
  const [nameservers, setNameservers] = useState<Nameserver[]>([])
  const [appIP, setAppIP] = useState('178.105.152.34')
  const [domains, setDomains] = useState<CustomDomain[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Add domain form
  const [showAdd, setShowAdd] = useState(false)
  const [newHostname, setNewHostname] = useState('')
  const [newDelegated, setNewDelegated] = useState(false)
  const [adding, setAdding] = useState(false)

  // DNS records panel
  const [selectedDomain, setSelectedDomain] = useState<CustomDomain | null>(null)
  const [records, setRecords] = useState<DNSRecord[]>([])
  const [recordsLoading, setRecordsLoading] = useState(false)

  // Add record form
  const [showAddRecord, setShowAddRecord] = useState(false)
  const [recName, setRecName] = useState('')
  const [recType, setRecType] = useState('A')
  const [recTTL, setRecTTL] = useState('300')
  const [recContent, setRecContent] = useState('')
  const [addingRecord, setAddingRecord] = useState(false)

  useEffect(() => {
    Promise.all([
      api.getNameservers().catch(() => null),
      api.listDomains().catch(() => null),
    ]).then(([ns, doms]) => {
      setNameservers(ns?.nameservers ?? [])
      setAppIP(ns?.app_ip ?? '178.105.152.34')
      setDomains(doms ?? [])
    }).finally(() => setLoading(false))
  }, [])

  async function loadRecords(d: CustomDomain) {
    setSelectedDomain(d)
    setTab('records')
    setRecordsLoading(true)
    try {
      const recs = await api.listDNSRecords(d.hostname)
      setRecords(recs ?? [])
    } catch {
      toast('Failed to load DNS records', 'error')
    } finally {
      setRecordsLoading(false)
    }
  }

  async function handleAddDomain(e: FormEvent) {
    e.preventDefault()
    setAdding(true)
    try {
      const d = await api.addDomain(newHostname.trim(), newDelegated)
      setDomains(prev => [d, ...prev])
      toast(`${d.hostname} added`, 'success')
      setNewHostname(''); setNewDelegated(false); setShowAdd(false)
    } catch (err: any) {
      toast(typeof err === 'string' ? err : err?.message || 'Failed to add domain', 'error')
    } finally {
      setAdding(false)
    }
  }

  async function handleDeleteDomain(hostname: string) {
    try {
      await api.deleteDomain(hostname)
      setDomains(prev => prev.filter(d => d.hostname !== hostname))
      if (selectedDomain?.hostname === hostname) { setSelectedDomain(null); setTab('domains') }
      toast('Domain removed', 'info')
    } catch (err: any) {
      toast(typeof err === 'string' ? err : err?.message || 'Failed to add domain', 'error')
    }
  }

  async function handleAddRecord(e: FormEvent) {
    e.preventDefault()
    if (!selectedDomain) return
    setAddingRecord(true)
    try {
      await api.upsertDNSRecord(selectedDomain.hostname, {
        name: recName, type: recType,
        ttl: parseInt(recTTL) || 300,
        contents: recContent.split('\n').map(s => s.trim()).filter(Boolean),
      })
      toast('Record saved', 'success')
      setRecName(''); setRecContent(''); setShowAddRecord(false)
      const recs = await api.listDNSRecords(selectedDomain.hostname)
      setRecords(recs ?? [])
    } catch (err: any) {
      toast(typeof err === 'string' ? err : err?.message || 'Failed to add domain', 'error')
    } finally {
      setAddingRecord(false)
    }
  }

  async function handleDeleteRecord(name: string, type: string) {
    if (!selectedDomain) return
    try {
      await api.deleteDNSRecord(selectedDomain.hostname, name, type)
      setRecords(prev => prev.filter(r => !(r.name === name && r.type === type)))
      toast('Record deleted', 'info')
    } catch (err: any) {
      toast(typeof err === 'string' ? err : err?.message || 'Failed to add domain', 'error')
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'domains', label: 'Domains' },
    { key: 'records', label: selectedDomain ? `Records · ${selectedDomain.hostname}` : 'DNS Records' },
    { key: 'nameservers', label: 'Nameservers' },
  ]

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Domains</h1>
          <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Custom domains, nameservers and DNS records</p>
        </div>
        {tab === 'domains' && (
          <Button icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowAdd(true)}>
            Add domain
          </Button>
        )}
        {tab === 'records' && selectedDomain?.dns_delegated && (
          <Button icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowAddRecord(true)}>
            Add record
          </Button>
        )}
      </div>

      {/* Nameserver quick strip */}
      {nameservers.length > 0 && (
        <div className="bg-canvas border border-border rounded-xl px-4 py-3 mb-5 flex flex-wrap items-center gap-4">
          <span className="text-ink-tertiary text-xs font-bold uppercase tracking-wider">Nameservers</span>
          {nameservers.map(ns => (
            <div key={ns.host} className="flex items-center gap-1.5">
              <span className="text-ink text-sm font-mono font-semibold">{ns.host}</span>
              <CopyBtn text={ns.host} />
            </div>
          ))}
          <button
            onClick={() => setTab('nameservers')}
            className="ml-auto text-accent text-xs font-semibold flex items-center gap-1 hover:underline"
          >
            Setup guide <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-0.5 mb-6 bg-canvas border border-border rounded-xl p-1 w-fit">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              tab === t.key
                ? 'bg-surface text-ink shadow-card'
                : 'text-ink-tertiary hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── DOMAINS TAB ─────────────────────────────────────────────────────── */}
      {tab === 'domains' && (
        <>
          {/* Callout */}
          <div className="bg-accent-bg border border-accent/20 rounded-card p-4 mb-5 flex items-start gap-3">
            <Globe className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-accent font-semibold text-sm">Free subdomains included</p>
              <p className="text-accent/80 text-sm mt-0.5">
                Every deployment gets a free <code className="bg-accent/10 px-1.5 py-0.5 rounded text-xs font-mono">*.savannahcloud.com</code> subdomain.
                Add a custom domain below and point it to <code className="bg-accent/10 px-1.5 py-0.5 rounded text-xs font-mono">{appIP}</code> or use our nameservers for full DNS control.
              </p>
            </div>
          </div>

          {/* Connect-to-project callout */}
          <div className="bg-canvas border border-border rounded-xl px-4 py-3.5 mb-4 flex items-start gap-3">
            <Rocket className="w-4 h-4 text-ink-tertiary flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-ink text-sm font-bold">Connecting a domain to a project?</p>
              <p className="text-ink-tertiary text-xs mt-0.5">
                Go to <Link to="/deployments" className="text-accent font-semibold hover:underline">Deployments</Link>, open your project, then click the <strong>Custom Domain</strong> tab to attach any domain to that deployment.
              </p>
            </div>
            <Link to="/deployments" className="flex items-center gap-1 text-accent text-xs font-bold hover:underline flex-shrink-0">
              Open <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          {/* Search */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-disabled" />
            <input
              type="text"
              placeholder="Search domains…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-canvas border border-border rounded-xl pl-9 pr-4 py-2.5 text-ink text-sm focus:outline-none focus:ring-1 focus:ring-ink focus:border-ink"
            />
          </div>

          <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-ink-tertiary text-sm">Loading…</div>
            ) : domains.length === 0 ? (
              <div className="p-10 text-center">
                <Globe className="w-8 h-8 text-ink-disabled mx-auto mb-3" />
                <p className="text-ink font-semibold mb-1">No custom domains yet</p>
                <p className="text-ink-tertiary text-sm">Add your first domain to get started.</p>
              </div>
            ) : (() => {
              const filtered = domains.filter(d => d.hostname.toLowerCase().includes(search.toLowerCase()))
              return (
              <>
                <div className="grid grid-cols-[2fr_100px_120px_76px] items-center px-5 py-3 border-b border-border">
                  {['Domain', 'Delegated', 'Status', ''].map((h, i) => (
                    <p key={i} className="text-ink-tertiary text-xs font-bold uppercase tracking-wider">{h}</p>
                  ))}
                </div>
                {filtered.length === 0 && (
                  <div className="p-8 text-center text-ink-tertiary text-sm">No domains match "{search}"</div>
                )}
                <div className="divide-y divide-border">
                  {filtered.map(d => (
                    <div
                      key={d.id}
                      className="grid grid-cols-[2fr_100px_120px_76px] items-center px-5 py-4 hover:bg-canvas/60 transition-colors cursor-pointer"
                      onClick={() => loadRecords(d)}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Globe className="w-4 h-4 text-ink-tertiary flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-ink text-sm font-semibold truncate">{d.hostname}</p>
                          <p className="text-ink-tertiary text-xs font-mono">{d.zone}</p>
                        </div>
                      </div>
                      <Badge variant={d.dns_delegated ? 'active' : 'neutral'} className="w-fit">
                        {d.dns_delegated ? 'Full DNS' : 'CNAME/A'}
                      </Badge>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={d.verified ? 'active' : 'pending'} className="w-fit capitalize">
                          {d.verified ? 'Verified' : 'Pending'}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-0.5" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={() => handleDeleteDomain(d.hostname)}
                          title="Remove domain"
                          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-danger/10 text-ink-tertiary hover:text-danger transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <DropdownMenu
                          trigger={
                            <button
                              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary hover:text-ink"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                          }
                          items={[
                            { label: 'View DNS records', onClick: () => loadRecords(d) },
                            { label: 'Copy hostname', onClick: () => { navigator.clipboard.writeText(d.hostname); toast('Copied!', 'success') } },
                          ]}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </>
              )
            })()}
          </div>
        </>
      )}

      {/* ── DNS RECORDS TAB ─────────────────────────────────────────────────── */}
      {tab === 'records' && (
        <>
          {!selectedDomain ? (
            <div className="p-10 text-center text-ink-tertiary text-sm">
              Select a domain from the Domains tab to manage its records.
            </div>
          ) : !selectedDomain.dns_delegated ? (
            <div className="bg-surface rounded-card shadow-card border border-border p-6">
              <div className="flex items-start gap-3 mb-5">
                <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-ink font-bold text-sm">DNS not delegated</p>
                  <p className="text-ink-tertiary text-sm mt-0.5">
                    To manage DNS records here, delegate <strong>{selectedDomain.hostname}</strong> to our nameservers.
                    Otherwise, add a CNAME or A record in your current DNS provider:
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                <div className="bg-canvas rounded-xl border border-border p-4">
                  <p className="text-ink-tertiary text-xs font-bold uppercase tracking-wider mb-2">Option A — CNAME record (recommended)</p>
                  <div className="font-mono text-sm space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-ink-tertiary w-16">Name:</span>
                      <span className="text-ink">{selectedDomain.hostname.replace('.'+selectedDomain.zone, '') || '@'}</span>
                      <CopyBtn text={selectedDomain.hostname.replace('.'+selectedDomain.zone, '') || '@'} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-ink-tertiary w-16">Type:</span>
                      <span className="text-ink">CNAME</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-ink-tertiary w-16">Value:</span>
                      <span className="text-ink">{selectedDomain.hostname}.savannahcloud.com.</span>
                      <CopyBtn text={`${selectedDomain.hostname}.savannahcloud.com.`} />
                    </div>
                  </div>
                </div>
                <div className="bg-canvas rounded-xl border border-border p-4">
                  <p className="text-ink-tertiary text-xs font-bold uppercase tracking-wider mb-2">Option B — A record (direct IP)</p>
                  <div className="font-mono text-sm space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-ink-tertiary w-16">Name:</span>
                      <span className="text-ink">{selectedDomain.hostname.replace('.'+selectedDomain.zone, '') || '@'}</span>
                      <CopyBtn text={selectedDomain.hostname.replace('.'+selectedDomain.zone, '') || '@'} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-ink-tertiary w-16">Type:</span>
                      <span className="text-ink">A</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-ink-tertiary w-16">Value:</span>
                      <span className="text-ink">{appIP}</span>
                      <CopyBtn text={appIP} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
              {recordsLoading ? (
                <div className="p-10 text-center text-ink-tertiary text-sm">Loading records…</div>
              ) : records.length === 0 ? (
                <div className="p-10 text-center">
                  <Database className="w-8 h-8 text-ink-disabled mx-auto mb-3" />
                  <p className="text-ink font-semibold mb-1">No DNS records</p>
                  <p className="text-ink-tertiary text-sm">Add your first record using the button above.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-[2fr_70px_70px_2fr_40px] items-center px-5 py-3 border-b border-border">
                    {['Name', 'Type', 'TTL', 'Content', ''].map((h, i) => (
                      <p key={i} className="text-ink-tertiary text-xs font-bold uppercase tracking-wider">{h}</p>
                    ))}
                  </div>
                  <div className="divide-y divide-border">
                    {records.map((rec, i) => (
                      <div key={i} className="grid grid-cols-[2fr_70px_70px_2fr_40px] items-center px-5 py-3.5">
                        <p className="text-ink text-sm font-mono truncate">{displayRecordName(rec.name, selectedDomain?.zone ?? '')}</p>
                        <Badge variant="neutral" className="w-fit text-xs font-mono">{rec.type}</Badge>
                        <p className="text-ink-tertiary text-xs">{rec.ttl}s</p>
                        <div className="min-w-0 space-y-0.5">
                          {rec.records.map((r, j) => (
                            <p key={j} className="text-ink text-xs font-mono truncate">{r.content}</p>
                          ))}
                        </div>
                        <button
                          onClick={() => handleDeleteRecord(rec.name, rec.type)}
                          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* ── NAMESERVERS TAB ─────────────────────────────────────────────────── */}
      {tab === 'nameservers' && (
        <div className="space-y-5">
          <div className="bg-surface rounded-card shadow-card border border-border p-6">
            <h2 className="text-ink font-black text-base mb-1">Our Nameservers</h2>
            <p className="text-ink-tertiary text-sm mb-4">
              Point your domain's nameservers to the addresses below to delegate full DNS control to Savannah Cloud. You can then manage all records (A, CNAME, MX, TXT…) from this dashboard.
            </p>
            <div className="space-y-2.5">
              {nameservers.map(ns => <NSCard key={ns.host} ns={ns} />)}
            </div>
          </div>

          <div className="bg-surface rounded-card shadow-card border border-border p-6">
            <h2 className="text-ink font-black text-base mb-4">How to connect your domain</h2>
            <div className="space-y-5">

              {/* Option 1 */}
              <div className="flex gap-4">
                <div className="w-7 h-7 rounded-full bg-ink text-white flex items-center justify-center text-xs font-black flex-shrink-0 mt-0.5">1</div>
                <div>
                  <p className="text-ink font-bold text-sm mb-1">Log in to your domain registrar</p>
                  <p className="text-ink-tertiary text-sm">
                    Go to your registrar (GoDaddy, Namecheap, Google Domains, etc.) and navigate to the DNS or Nameserver settings for your domain.
                  </p>
                </div>
              </div>

              {/* Option 2 */}
              <div className="flex gap-4">
                <div className="w-7 h-7 rounded-full bg-ink text-white flex items-center justify-center text-xs font-black flex-shrink-0 mt-0.5">2</div>
                <div>
                  <p className="text-ink font-bold text-sm mb-2">Replace the current nameservers</p>
                  <p className="text-ink-tertiary text-sm mb-3">Remove any existing nameservers and add ours:</p>
                  <div className="bg-canvas rounded-xl border border-border p-4 space-y-2">
                    {nameservers.map(ns => (
                      <div key={ns.host} className="flex items-center justify-between">
                        <span className="font-mono text-ink text-sm">{ns.host}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-ink-tertiary text-xs">{ns.ip}</span>
                          <CopyBtn text={ns.host} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Option 3 */}
              <div className="flex gap-4">
                <div className="w-7 h-7 rounded-full bg-ink text-white flex items-center justify-center text-xs font-black flex-shrink-0 mt-0.5">3</div>
                <div>
                  <p className="text-ink font-bold text-sm mb-1">Register glue records (if needed)</p>
                  <p className="text-ink-tertiary text-sm">
                    If your domain IS <code className="font-mono text-xs bg-canvas px-1 rounded">savannahcloud.com</code> or a subdomain of it, your registrar may ask for "glue records" (IP addresses for the nameservers). Use:
                  </p>
                  <div className="mt-2 bg-canvas rounded-xl border border-border p-3 font-mono text-xs space-y-1">
                    <p className="text-ink">ns1.savannahcloud.com <ArrowRight className="w-3 h-3 inline text-ink-tertiary" /> {nameservers[0]?.ip ?? NS1IP}</p>
                    <p className="text-ink">ns2.savannahcloud.com <ArrowRight className="w-3 h-3 inline text-ink-tertiary" /> {nameservers[1]?.ip ?? NS2IP}</p>
                  </div>
                </div>
              </div>

              {/* Option 4 */}
              <div className="flex gap-4">
                <div className="w-7 h-7 rounded-full bg-ink text-white flex items-center justify-center text-xs font-black flex-shrink-0 mt-0.5">4</div>
                <div>
                  <p className="text-ink font-bold text-sm mb-1">Add your domain here</p>
                  <p className="text-ink-tertiary text-sm">
                    Come back to the <strong>Domains</strong> tab, click <strong>Add domain</strong>, enter your domain name and enable <strong>Full DNS delegation</strong>. DNS changes can take up to 48 hours to propagate.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-surface rounded-card shadow-card border border-border p-6">
            <h2 className="text-ink font-black text-base mb-3">CNAME / A record approach (no delegation)</h2>
            <p className="text-ink-tertiary text-sm mb-4">
              If you don't want to change nameservers, you can point a single hostname to Savannah Cloud using a CNAME or A record in your existing DNS provider.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-canvas border border-border rounded-xl p-4">
                <p className="text-ink-tertiary text-xs font-bold uppercase tracking-wider mb-2">CNAME</p>
                <div className="font-mono text-sm space-y-1 text-ink">
                  <p>Type: <span className="font-bold">CNAME</span></p>
                  <p>Name: <span className="font-bold">app</span> (or <span className="font-bold">@</span>)</p>
                  <p className="flex items-center gap-1">
                    Value: <span className="font-bold truncate">your-slug.savannahcloud.com</span>
                    <CopyBtn text="your-slug.savannahcloud.com" />
                  </p>
                </div>
              </div>
              <div className="bg-canvas border border-border rounded-xl p-4">
                <p className="text-ink-tertiary text-xs font-bold uppercase tracking-wider mb-2">A Record</p>
                <div className="font-mono text-sm space-y-1 text-ink">
                  <p>Type: <span className="font-bold">A</span></p>
                  <p>Name: <span className="font-bold">@</span> (or subdomain)</p>
                  <p className="flex items-center gap-1">
                    Value: <span className="font-bold">{appIP}</span>
                    <CopyBtn text={appIP} />
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── ADD DOMAIN MODAL ─────────────────────────────────────────────────── */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/20 backdrop-blur-sm"
          onClick={e => { if (e.target === e.currentTarget) setShowAdd(false) }}
        >
          <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-md p-6 animate-scale-in">
            <h2 className="text-ink font-black text-lg mb-1">Add custom domain</h2>
            <p className="text-ink-tertiary text-sm mb-5">
              Add a domain you own. You can connect it via CNAME/A record or delegate full DNS control to us.
            </p>
            <form onSubmit={handleAddDomain} className="space-y-4">
              <Input
                label="Domain name"
                value={newHostname}
                onChange={e => setNewHostname(e.target.value)}
                required
                placeholder="app.yourdomain.com"
                icon={<Globe className="w-4 h-4" />}
              />
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="mt-0.5 w-4 h-4 rounded"
                  checked={newDelegated}
                  onChange={e => setNewDelegated(e.target.checked)}
                />
                <div>
                  <p className="text-ink text-sm font-semibold">Full DNS delegation</p>
                  <p className="text-ink-tertiary text-xs mt-0.5">
                    Enable if you've already changed your nameservers to ns1/ns2.savannahcloud.com.
                    This lets you manage all DNS records from this dashboard.
                  </p>
                </div>
              </label>
              <div className="flex gap-2.5 pt-1">
                <Button type="submit" loading={adding} className="flex-1">Add domain</Button>
                <Button type="button" variant="secondary" onClick={() => setShowAdd(false)} className="flex-1">Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── ADD RECORD MODAL ─────────────────────────────────────────────────── */}
      {showAddRecord && selectedDomain && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/20 backdrop-blur-sm"
          onClick={e => { if (e.target === e.currentTarget) setShowAddRecord(false) }}
        >
          <div className="bg-surface rounded-card shadow-dropdown border border-border w-full max-w-md p-6 animate-scale-in max-h-[90vh] overflow-y-auto">
            <h2 className="text-ink font-black text-lg mb-1">Add DNS record</h2>
            <p className="text-ink-tertiary text-sm mb-5">
              Zone: <code className="font-mono text-xs bg-canvas px-2 py-1 rounded">{selectedDomain.zone}</code>
            </p>
            <form onSubmit={handleAddRecord} className="space-y-4">
              {/* Record Type Selector */}
              <div>
                <label className="block text-ink text-sm font-semibold mb-1.5">Record Type</label>
                <select
                  value={recType}
                  onChange={e => setRecType(e.target.value)}
                  className="w-full bg-canvas border border-border rounded-lg px-3 py-2.5 text-ink text-sm focus:outline-none focus:ring-1 focus:ring-ink"
                >
                  {RECORD_TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
                <p className="text-ink-tertiary text-xs mt-1.5">
                  {recType === 'A' && '✓ Maps a hostname to an IPv4 address'}
                  {recType === 'AAAA' && '✓ Maps a hostname to an IPv6 address'}
                  {recType === 'CNAME' && '✓ Creates an alias for another domain'}
                  {recType === 'MX' && '✓ Directs email to mail servers'}
                  {recType === 'TXT' && '✓ Stores text records (SPF, DKIM, DMARC, verification)'}
                  {recType === 'NS' && '✓ Delegates a subdomain to other nameservers'}
                  {recType === 'SRV' && '✓ Specifies location of services'}
                </p>
              </div>

              {/* Name/Subdomain */}
              <Input
                label="Subdomain name"
                value={recName}
                onChange={e => setRecName(e.target.value)}
                required
                placeholder={recType === 'A' ? 'status' : recType === 'MX' ? '@' : 'www'}
                helper={`Full domain will be: ${recName || (recType === 'MX' ? '@' : 'subdomain')}.${selectedDomain.zone}`}
              />

              {/* TTL */}
              <Input
                label="TTL (Time To Live)"
                value={recTTL}
                onChange={e => setRecTTL(e.target.value)}
                placeholder="300"
                type="number"
                helper="How long DNS resolvers cache this record (in seconds). Default: 300 (5 minutes)"
              />

              {/* Content/Value */}
              <div>
                <label className="block text-ink text-sm font-semibold mb-1.5">
                  Content / Value
                  {(recType === 'MX' || recType === 'TXT') && <span className="text-ink-tertiary font-normal"> (one per line)</span>}
                </label>
                <textarea
                  value={recContent}
                  onChange={e => setRecContent(e.target.value)}
                  required
                  rows={recType === 'TXT' || recType === 'MX' ? 4 : 2}
                  placeholder={
                    recType === 'A' ? '178.105.152.34' :
                    recType === 'AAAA' ? '2001:db8::1' :
                    recType === 'CNAME' ? 'example.com.' :
                    recType === 'MX' ? '10 mail.example.com.\n20 mail2.example.com.' :
                    recType === 'TXT' ? 'v=spf1 include:savannahcloud.com ~all' :
                    recType === 'NS' ? 'ns1.example.com.' :
                    recType === 'SRV' ? '10 60 5060 sipserver.example.com.' :
                    'value'
                  }
                  className="w-full bg-canvas border border-border rounded-lg px-3 py-2.5 text-ink text-sm font-mono resize-none focus:outline-none focus:ring-1 focus:ring-ink"
                />
                <p className="text-ink-tertiary text-xs mt-1.5">
                  {recType === 'A' && '✓ Example: 178.105.152.34'}
                  {recType === 'AAAA' && '✓ Example: 2001:db8::1'}
                  {recType === 'CNAME' && '✓ Example: example.com. (must end with dot)'}
                  {recType === 'MX' && '✓ Format: priority domain. (e.g., 10 mail.example.com.)'}
                  {recType === 'TXT' && '✓ Example: v=spf1 include:savannahcloud.com ~all'}
                  {recType === 'NS' && '✓ Example: ns1.example.com. (must end with dot)'}
                  {recType === 'SRV' && '✓ Format: priority weight port target.'}
                </p>
              </div>

              <div className="flex gap-2.5 pt-2">
                <Button type="submit" loading={addingRecord} className="flex-1">Save record</Button>
                <Button type="button" variant="secondary" onClick={() => setShowAddRecord(false)} className="flex-1">Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

const NS1IP = '178.105.152.34'
const NS2IP = '178.105.174.229'
