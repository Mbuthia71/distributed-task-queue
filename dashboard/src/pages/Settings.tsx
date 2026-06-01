import { useState, useEffect, FormEvent } from 'react'
import { User, Building2, Bell, Shield, Puzzle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Toggle from '../components/ui/Toggle'
import { useToast } from '../components/ui/Toast'
import { api } from '../lib/api'
import type { Integration } from '../types'

type Tab = 'profile' | 'organization' | 'email-domain' | 'notifications' | 'security' | 'integrations'

export default function Settings() {
  const { user, org } = useAuth()
  const { toast } = useToast()
  const [tab, setTab] = useState<Tab>('profile')
  const [saving, setSaving] = useState(false)
  const [emailDomain, setEmailDomain] = useState(org?.email_domain || '')
  const [emailDomainVerified, setEmailDomainVerified] = useState(org?.email_domain_verified || false)
  const [verifying, setVerifying] = useState(false)

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.setOrgEmailDomain(emailDomain)
      toast('Email domain saved', 'success')
    } catch (err: any) {
      const msg = typeof err === 'string' ? err : err?.message || 'Failed to save email domain'
      toast(msg, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleVerifyDomain() {
    setVerifying(true)
    try {
      await api.verifyOrgEmailDomain()
      setEmailDomainVerified(true)
      toast('Email domain verified', 'success')
    } catch (err: any) {
      const msg = typeof err === 'string' ? err : err?.message || 'Failed to verify domain'
      toast(msg, 'error')
    } finally {
      setVerifying(false)
    }
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'organization', label: 'Organization', icon: Building2 },
    { id: 'email-domain', label: 'Email Domain', icon: Bell },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'integrations', label: 'Integrations', icon: Puzzle },
  ]

  const [notifs, setNotifs] = useState({
    deploy_success: true, deploy_fail: true, team_invite: true, billing: false,
  })

  return (
    <div className="max-w-4xl">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Settings</h1>
        <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Manage your account and organization preferences</p>
      </div>

      {/* Mobile: horizontal scroll tabs */}
      <div className="sm:hidden flex gap-1 overflow-x-auto pb-2 mb-4 scrollbar-hide">
        {tabs.map(t => {
          const Icon = t.icon
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap flex-shrink-0 transition-all ${
                tab === t.id ? 'bg-surface shadow-card border border-border text-ink' : 'text-ink-tertiary hover:text-ink'
              }`}>
              <Icon className="w-3.5 h-3.5 flex-shrink-0" />{t.label}
            </button>
          )
        })}
      </div>

      <div className="flex gap-5">
        {/* Desktop: vertical nav */}
        <nav className="hidden sm:block w-40 flex-shrink-0">
          <ul className="space-y-0.5">
            {tabs.map(t => {
              const Icon = t.icon
              return (
                <li key={t.id}>
                  <button onClick={() => setTab(t.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                      tab === t.id
                        ? 'bg-surface shadow-card border border-border text-ink'
                        : 'text-ink-tertiary hover:text-ink hover:bg-surface/60'
                    }`}>
                    <Icon className="w-4 h-4 flex-shrink-0" />{t.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Content panel */}
        <div className="flex-1 bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border p-6 sm:p-8">
          {tab === 'profile' && (
            <form onSubmit={handleSave} className="space-y-5 max-w-sm">
              <div>
                <h2 className="text-ink font-bold text-base mb-5">Profile</h2>
                <div className="w-12 h-12 rounded-full bg-ink flex items-center justify-center mb-5">
                  <span className="text-surface font-black text-lg">{user?.email?.[0]?.toUpperCase()}</span>
                </div>
              </div>
              <Input label="Email address" type="email" defaultValue={user?.email} disabled
                helper="Email address cannot be changed" />
              <Input label="Role" defaultValue={user?.role} disabled className="capitalize" />
              <Button type="submit" loading={saving}>Save changes</Button>
            </form>
          )}

          {tab === 'organization' && (
            <form onSubmit={handleSave} className="space-y-5 max-w-sm">
              <h2 className="text-ink font-bold text-base mb-5">Organization</h2>
              <Input label="Organization name" defaultValue={org?.name} placeholder="Acme Inc." />
              <div>
                <label className="block text-ink text-sm font-semibold mb-1.5">Slug</label>
                <div className="flex items-center rounded-pill border border-border overflow-hidden focus-within:border-border-strong focus-within:ring-2 focus-within:ring-ink/8">
                  <span className="bg-canvas px-3 py-2.5 text-sm text-ink-tertiary border-r border-border flex-shrink-0">console.savannahcloud.com/</span>
                  <input type="text" defaultValue={org?.slug}
                    className="flex-1 bg-surface text-ink text-sm px-3 py-2.5 focus:outline-none" />
                </div>
              </div>
              <Button type="submit" loading={saving}>Save changes</Button>
            </form>
          )}

          {tab === 'email-domain' && (
            <div className="space-y-6 max-w-sm">
              <div>
                <h2 className="text-ink font-bold text-base mb-5">Email Sender Domain</h2>
                <p className="text-ink-tertiary text-sm mb-4">Configure the domain used for sending emails from your organization. Each user will send emails from this domain.</p>
              </div>

              <form onSubmit={handleSave} className="space-y-4">
                <Input 
                  label="Sender domain" 
                  value={emailDomain}
                  onChange={e => setEmailDomain(e.target.value)}
                  placeholder="e.g. allandeveloper@savannahcloud.com"
                  helper="Use a Savannah Cloud subdomain or your custom domain"
                />
                <Button type="submit" loading={saving}>Save domain</Button>
              </form>

              {emailDomain && (
                <div className="pt-4 border-t border-border">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-ink font-semibold text-sm">Domain verification</p>
                      <p className="text-ink-tertiary text-xs mt-1">
                        {emailDomainVerified ? 'Domain is verified and active' : 'Domain needs verification'}
                      </p>
                    </div>
                    {emailDomainVerified && <CheckCircle2 className="w-5 h-5 text-accent" />}
                  </div>
                  {!emailDomainVerified && emailDomain.includes('savannahcloud.com') && (
                    <Button onClick={handleVerifyDomain} loading={verifying} size="sm">
                      Verify domain
                    </Button>
                  )}
                  {!emailDomainVerified && !emailDomain.includes('savannahcloud.com') && (
                    <div className="bg-amber-500/8 border border-amber-500/20 rounded p-3">
                      <p className="text-amber-600 text-xs font-semibold mb-2">DNS verification required</p>
                      <p className="text-amber-600/80 text-xs mb-3">Add these DNS records to your domain provider:</p>
                      <div className="space-y-2 text-xs font-mono text-amber-600/70 bg-amber-500/5 p-2 rounded">
                        <div>SPF: v=spf1 include:savannahcloud.com ~all</div>
                        <div>DKIM: savannah._domainkey TXT (contact support)</div>
                        <div>DMARC: v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com</div>
                      </div>
                      <Button onClick={handleVerifyDomain} loading={verifying} size="sm" className="mt-3">
                        Verify DNS records
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="max-w-sm">
              <h2 className="text-ink font-bold text-base mb-5">Notifications</h2>
              <div className="space-y-0 divide-y divide-border">
                {[
                  { key: 'deploy_success' as const, label: 'Deployment succeeded', desc: 'When a deployment finishes successfully' },
                  { key: 'deploy_fail'    as const, label: 'Deployment failed',    desc: 'When a deployment fails or errors' },
                  { key: 'team_invite'   as const, label: 'Team invite accepted', desc: 'When a new member joins your org' },
                  { key: 'billing'       as const, label: 'Billing alerts',        desc: 'Usage limits and payment updates' },
                ].map(n => (
                  <div key={n.key} className="flex items-center justify-between py-4">
                    <div>
                      <p className="text-ink text-sm font-semibold">{n.label}</p>
                      <p className="text-ink-tertiary text-xs mt-0.5">{n.desc}</p>
                    </div>
                    <Toggle checked={notifs[n.key]} onChange={v => setNotifs(p => ({ ...p, [n.key]: v }))} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'integrations' && <IntegrationsTab />}

          {tab === 'security' && (
            <div className="max-w-sm">
              <h2 className="text-ink font-bold text-base mb-5">Security</h2>
              <div className="space-y-6">
                <div>
                  <p className="text-ink font-semibold text-sm mb-3">Change password</p>
                  <form onSubmit={handleSave} className="space-y-3">
                    <Input type="password" placeholder="Current password" />
                    <Input type="password" placeholder="New password" />
                    <Input type="password" placeholder="Confirm new password" />
                    <Button type="submit" loading={saving}>Update password</Button>
                  </form>
                </div>
                <div className="pt-5 border-t border-border">
                  <p className="text-ink font-semibold text-sm mb-1">Danger zone</p>
                  <p className="text-ink-tertiary text-xs mb-3">Permanently delete your account and all data. This cannot be undone.</p>
                  <Button variant="danger" size="sm" onClick={() => toast('Contact support to delete your account', 'info')}>
                    Delete account
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function IntegrationsTab() {
  const { toast } = useToast()
  const [existing, setExisting] = useState<Integration | null>(null)
  const [supabaseURL, setSupabaseURL] = useState('')
  const [anonKey, setAnonKey] = useState('')
  const [serviceKey, setServiceKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    api.listIntegrations().then(list => {
      const sb = list.find(i => i.type === 'supabase')
      if (sb) {
        setExisting(sb)
        setSupabaseURL(sb.config['VITE_SUPABASE_URL'] || '')
        setAnonKey(sb.config['VITE_SUPABASE_ANON_KEY'] || '')
        setServiceKey(sb.config['VITE_SUPABASE_SERVICE_ROLE_KEY'] || '')
      }
    }).catch((err: any) => {
      const msg = typeof err === 'string' ? err : err?.message || 'Failed to load integrations'
      console.error(msg)
    })
  }, [])

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const result = await api.upsertIntegration({
        type: 'supabase',
        name: 'Supabase',
        config: {
          VITE_SUPABASE_URL: supabaseURL,
          VITE_SUPABASE_ANON_KEY: anonKey,
          ...(serviceKey ? { VITE_SUPABASE_SERVICE_ROLE_KEY: serviceKey } : {}),
        },
      })
      setExisting(result)
      toast('Supabase integration saved', 'success')
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!existing) return
    setDeleting(true)
    try {
      await api.deleteIntegration(existing.id)
      setExisting(null)
      setSupabaseURL(''); setAnonKey(''); setServiceKey('')
      toast('Integration removed', 'success')
    } catch {
      toast('Failed to remove integration', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="max-w-sm">
      <h2 className="text-ink font-bold text-base mb-1">Integrations</h2>
      <p className="text-ink-tertiary text-xs mb-6">Connect third-party services. Credentials are injected as environment variables during builds.</p>

      <div className="border border-border rounded-card overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-canvas/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-ink flex items-center justify-center flex-shrink-0">
              <span className="text-surface text-xs font-black">SB</span>
            </div>
            <div>
              <p className="text-ink text-sm font-semibold">Supabase</p>
              <p className="text-ink-tertiary text-xs">Database &amp; Auth</p>
            </div>
          </div>
          {existing && (
            <div className="flex items-center gap-1.5 text-accent text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />Connected
            </div>
          )}
        </div>
        <form onSubmit={handleSave} className="p-4 space-y-3">
          <Input
            label="Project URL"
            placeholder="https://xxxx.supabase.co"
            value={supabaseURL}
            onChange={e => setSupabaseURL(e.target.value)}
            helper="Injected as VITE_SUPABASE_URL"
          />
          <Input
            label="Anon / Public key"
            placeholder="eyJhbGci..."
            value={anonKey}
            onChange={e => setAnonKey(e.target.value)}
            helper="Injected as VITE_SUPABASE_ANON_KEY"
          />
          <Input
            label="Service role key"
            type="password"
            placeholder="eyJhbGci..."
            value={serviceKey}
            onChange={e => setServiceKey(e.target.value)}
            helper="Optional · VITE_SUPABASE_SERVICE_ROLE_KEY"
          />
          <div className="flex gap-2 pt-1">
            <Button type="submit" loading={saving} className="flex-1">
              {existing ? 'Update' : 'Connect'}
            </Button>
            {existing && (
              <Button type="button" variant="danger" size="sm" loading={deleting} onClick={handleDelete}>
                Remove
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
