import { useState, FormEvent } from 'react'
import { User, Building2, Bell, Shield } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Toggle from '../components/ui/Toggle'
import { useToast } from '../components/ui/Toast'

type Tab = 'profile' | 'organization' | 'notifications' | 'security'

export default function Settings() {
  const { user, org } = useAuth()
  const { toast } = useToast()
  const [tab, setTab] = useState<Tab>('profile')
  const [saving, setSaving] = useState(false)

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    await new Promise(r => setTimeout(r, 800))
    setSaving(false)
    toast('Settings saved', 'success')
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'organization', label: 'Organization', icon: Building2 },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
  ]

  const [notifs, setNotifs] = useState({
    deploy_success: true, deploy_fail: true, team_invite: true, billing: false,
  })

  return (
    <div className="max-w-4xl">
      <div className="mb-8">
        <h1 className="text-ink text-4xl font-black tracking-tight">Settings</h1>
        <p className="text-ink-tertiary text-sm mt-1.5">Manage your account and organization preferences</p>
      </div>

      <div className="flex gap-5">
        {/* Tabs nav */}
        <nav className="w-40 flex-shrink-0">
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
        <div className="flex-1 bg-surface rounded-card shadow-card border border-border p-6">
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
