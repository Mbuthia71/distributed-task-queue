import { useState } from 'react'
import { Save, AlertCircle, CheckCircle, Lock, Bell, Shield, Zap } from 'lucide-react'

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('organization')
  const [saved, setSaved] = useState(false)
  const [formData, setFormData] = useState({
    orgName: 'Acme Corporation',
    orgEmail: 'admin@acme.com',
    orgWebsite: 'https://acme.com',
    timezone: 'UTC',
    language: 'English',
    twoFactorEnabled: true,
    emailNotifications: true,
    deploymentAlerts: true,
    billingAlerts: true,
    weeklyReports: true,
    apiRateLimit: '1000',
    ipWhitelist: ''
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target as any
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value
    }))
    setSaved(false)
  }

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-bold text-neutral-900">Settings</h1>
        <p className="text-neutral-600 mt-2">Manage your organization, security, and preferences</p>
      </div>

      {/* Tabs */}
      <div className="card">
        <div className="flex gap-2 border-b border-neutral-200 mb-6 overflow-x-auto">
          {[
            { id: 'organization', label: 'Organization', icon: '🏢' },
            { id: 'security', label: 'Security', icon: '🔒' },
            { id: 'notifications', label: 'Notifications', icon: '🔔' },
            { id: 'api', label: 'API & Integrations', icon: '⚙️' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <span className="mr-2">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Organization Tab */}
        {activeTab === 'organization' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-neutral-900 mb-2">Organization Name</label>
              <input
                type="text"
                name="orgName"
                value={formData.orgName}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-neutral-900 mb-2">Organization Email</label>
              <input
                type="email"
                name="orgEmail"
                value={formData.orgEmail}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-neutral-900 mb-2">Website</label>
              <input
                type="url"
                name="orgWebsite"
                value={formData.orgWebsite}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-neutral-900 mb-2">Timezone</label>
                <select
                  name="timezone"
                  value={formData.timezone}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                >
                  <option>UTC</option>
                  <option>EST</option>
                  <option>CST</option>
                  <option>MST</option>
                  <option>PST</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-neutral-900 mb-2">Language</label>
                <select
                  name="language"
                  value={formData.language}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                >
                  <option>English</option>
                  <option>Spanish</option>
                  <option>French</option>
                  <option>German</option>
                </select>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200">
              <h3 className="font-semibold text-neutral-900 mb-3">Danger Zone</h3>
              <button className="btn btn-sm btn-danger">Delete Organization</button>
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 flex items-start gap-3">
              <Shield className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-blue-900">Security is important</p>
                <p className="text-sm text-blue-800 mt-1">We recommend enabling two-factor authentication and keeping your password strong.</p>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-neutral-900">Two-Factor Authentication</h3>
                <p className="text-sm text-neutral-600 mt-1">Add an extra layer of security to your account</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                <button className="btn btn-sm btn-secondary">Manage</button>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-neutral-900">Password</h3>
                <p className="text-sm text-neutral-600 mt-1">Last changed 3 months ago</p>
              </div>
              <button className="btn btn-sm btn-secondary">Change Password</button>
            </div>

            <div className="p-4 rounded-lg border border-neutral-200">
              <h3 className="font-semibold text-neutral-900 mb-4">Active Sessions</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-50">
                  <div>
                    <p className="font-medium text-neutral-900">Chrome on macOS</p>
                    <p className="text-sm text-neutral-600">178.105.152.34 • Last active: Just now</p>
                  </div>
                  <button className="text-sm text-rose-600 hover:text-rose-700 font-medium">Sign out</button>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-50">
                  <div>
                    <p className="font-medium text-neutral-900">Safari on iPhone</p>
                    <p className="text-sm text-neutral-600">192.168.1.100 • Last active: 2 hours ago</p>
                  </div>
                  <button className="text-sm text-rose-600 hover:text-rose-700 font-medium">Sign out</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Notifications Tab */}
        {activeTab === 'notifications' && (
          <div className="space-y-6">
            <div className="p-4 rounded-lg border border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-neutral-900">Email Notifications</h3>
                <p className="text-sm text-neutral-600 mt-1">Receive email updates about your account</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  name="emailNotifications"
                  checked={formData.emailNotifications}
                  onChange={handleChange}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>

            <div className="p-4 rounded-lg border border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-neutral-900">Deployment Alerts</h3>
                <p className="text-sm text-neutral-600 mt-1">Get notified when deployments fail or succeed</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  name="deploymentAlerts"
                  checked={formData.deploymentAlerts}
                  onChange={handleChange}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>

            <div className="p-4 rounded-lg border border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-neutral-900">Billing Alerts</h3>
                <p className="text-sm text-neutral-600 mt-1">Get notified about billing and usage limits</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  name="billingAlerts"
                  checked={formData.billingAlerts}
                  onChange={handleChange}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>

            <div className="p-4 rounded-lg border border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-neutral-900">Weekly Reports</h3>
                <p className="text-sm text-neutral-600 mt-1">Receive weekly summary of your usage and performance</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  name="weeklyReports"
                  checked={formData.weeklyReports}
                  onChange={handleChange}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>
          </div>
        )}

        {/* API Tab */}
        {activeTab === 'api' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-neutral-900 mb-2">API Rate Limit</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  name="apiRateLimit"
                  value={formData.apiRateLimit}
                  onChange={handleChange}
                  className="flex-1 px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                />
                <span className="px-4 py-3 bg-neutral-100 rounded-lg text-neutral-600 font-medium">requests/hour</span>
              </div>
              <p className="text-sm text-neutral-500 mt-2">Maximum API requests per hour</p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-neutral-900 mb-2">IP Whitelist</label>
              <textarea
                name="ipWhitelist"
                value={formData.ipWhitelist}
                onChange={handleChange}
                placeholder="Enter IP addresses, one per line (e.g., 192.168.1.1)"
                rows={4}
                className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 font-mono text-sm"
              />
              <p className="text-sm text-neutral-500 mt-2">Leave empty to allow all IPs</p>
            </div>

            <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200">
              <h3 className="font-semibold text-neutral-900 mb-3">API Documentation</h3>
              <p className="text-sm text-neutral-600 mb-4">Learn how to integrate with our API</p>
              <button className="btn btn-sm btn-secondary">View Documentation</button>
            </div>
          </div>
        )}

        {/* Save Button */}
        <div className="mt-8 pt-6 border-t border-neutral-200 flex items-center justify-between">
          {saved && (
            <div className="flex items-center gap-2 text-emerald-600">
              <CheckCircle className="w-5 h-5" />
              <span className="text-sm font-medium">Changes saved successfully</span>
            </div>
          )}
          {!saved && <div></div>}
          <button onClick={handleSave} className="btn btn-primary flex items-center gap-2">
            <Save className="w-5 h-5" />
            Save Changes
          </button>
        </div>
      </div>
    </div>
  )
}
