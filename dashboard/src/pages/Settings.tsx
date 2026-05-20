import { useState, FormEvent } from 'react'
import { Settings2, User, Building2, Bell, Shield, Loader2, CheckCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

type Tab = 'profile' | 'organization' | 'notifications' | 'security'

export default function Settings() {
  const { user, org } = useAuth()
  const [tab, setTab] = useState<Tab>('profile')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    await new Promise(r => setTimeout(r, 800))
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'organization', label: 'Organization', icon: Building2 },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
  ]

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-gray-900 text-2xl font-bold flex items-center gap-2">
          <Settings2 className="w-6 h-6 text-gray-500" /> Settings
        </h1>
        <p className="text-gray-500 text-sm mt-1">Manage your account and organization settings</p>
      </div>

      <div className="flex gap-6">
        {/* Sidebar */}
        <nav className="w-44 flex-shrink-0">
          <ul className="space-y-0.5">
            {tabs.map(t => {
              const Icon = t.icon
              return (
                <li key={t.id}>
                  <button
                    onClick={() => setTab(t.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                      tab === t.id ? 'bg-gray-100 text-gray-900 font-medium' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    {t.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Content */}
        <div className="flex-1 bg-white border border-gray-200 rounded-xl p-6">
          {saved && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg px-4 py-3 mb-6">
              <CheckCircle className="w-4 h-4" /> Settings saved
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSave} className="space-y-5 max-w-md">
              <h2 className="text-gray-900 font-semibold mb-4">Profile</h2>
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-1.5">Email address</label>
                <input type="email" defaultValue={user?.email} disabled
                  className="w-full border border-gray-200 bg-gray-50 text-gray-500 rounded-lg px-3 py-2.5 text-sm" />
                <p className="text-gray-400 text-xs mt-1">Email cannot be changed</p>
              </div>
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-1.5">Role</label>
                <input type="text" defaultValue={user?.role} disabled
                  className="w-full border border-gray-200 bg-gray-50 text-gray-500 rounded-lg px-3 py-2.5 text-sm capitalize" />
              </div>
              <button type="submit" disabled={saving}
                className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save changes
              </button>
            </form>
          )}

          {tab === 'organization' && (
            <form onSubmit={handleSave} className="space-y-5 max-w-md">
              <h2 className="text-gray-900 font-semibold mb-4">Organization</h2>
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-1.5">Organization name</label>
                <input type="text" defaultValue={org?.name}
                  className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-1.5">Slug</label>
                <div className="flex">
                  <span className="bg-gray-100 border border-r-0 border-gray-300 text-gray-400 rounded-l-lg px-3 py-2.5 text-sm">console.savannahcloud.com/</span>
                  <input type="text" defaultValue={org?.slug}
                    className="flex-1 border border-gray-300 text-gray-900 rounded-r-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
              </div>
              <button type="submit" disabled={saving}
                className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save changes
              </button>
            </form>
          )}

          {tab === 'notifications' && (
            <div className="max-w-md">
              <h2 className="text-gray-900 font-semibold mb-4">Notifications</h2>
              <div className="space-y-4">
                {[
                  { label: 'Deployment succeeded', desc: 'When a deployment finishes successfully' },
                  { label: 'Deployment failed', desc: 'When a deployment fails or errors' },
                  { label: 'Team invite accepted', desc: 'When a new member joins your org' },
                  { label: 'Billing alerts', desc: 'Usage limits and payment updates' },
                ].map(n => (
                  <div key={n.label} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
                    <div>
                      <p className="text-gray-900 text-sm font-medium">{n.label}</p>
                      <p className="text-gray-400 text-xs mt-0.5">{n.desc}</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" defaultChecked className="sr-only peer" />
                      <div className="w-9 h-5 bg-gray-200 peer-focus:ring-2 peer-focus:ring-emerald-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'security' && (
            <div className="max-w-md">
              <h2 className="text-gray-900 font-semibold mb-4">Security</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="text-gray-700 text-sm font-medium mb-3">Change password</h3>
                  <form onSubmit={handleSave} className="space-y-3">
                    <input type="password" placeholder="Current password"
                      className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                    <input type="password" placeholder="New password"
                      className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                    <input type="password" placeholder="Confirm new password"
                      className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                    <button type="submit" disabled={saving}
                      className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
                      {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                      Update password
                    </button>
                  </form>
                </div>
                <div className="pt-4 border-t border-gray-100">
                  <h3 className="text-gray-700 text-sm font-medium mb-1">Danger zone</h3>
                  <p className="text-gray-400 text-xs mb-3">Permanently delete your account and all associated data.</p>
                  <button className="text-red-500 border border-red-200 hover:bg-red-50 text-sm font-medium px-4 py-2 rounded-lg transition-colors">
                    Delete account
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
