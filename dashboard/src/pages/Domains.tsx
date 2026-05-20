import { useState } from 'react'
import { Globe, Plus, CheckCircle, Clock, XCircle, ExternalLink } from 'lucide-react'

interface Domain {
  id: string
  hostname: string
  type: 'managed' | 'custom'
  status: 'active' | 'pending' | 'error'
  ssl: boolean
}

const mockDomains: Domain[] = [
  { id: '1', hostname: 'myapp.savannahcloud.com', type: 'managed', status: 'active', ssl: true },
]

export default function Domains() {
  const [showAdd, setShowAdd] = useState(false)
  const [hostname, setHostname] = useState('')

  const statusIcon = { active: CheckCircle, pending: Clock, error: XCircle }
  const statusCls = { active: 'text-emerald-600 bg-emerald-50', pending: 'text-yellow-600 bg-yellow-50', error: 'text-red-600 bg-red-50' }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-gray-900 text-2xl font-bold">Domains</h1>
          <p className="text-gray-500 text-sm mt-1">Manage custom domains and free subdomains</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
          <Plus className="w-4 h-4" /> Add Domain
        </button>
      </div>

      {/* Free subdomain callout */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 mb-6">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <Globe className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <p className="text-emerald-900 font-medium text-sm">Free subdomains included</p>
            <p className="text-emerald-700 text-sm mt-0.5">Every project gets a free <code className="bg-emerald-100 px-1 rounded text-xs">*.savannahcloud.com</code> subdomain with SSL automatically provisioned.</p>
          </div>
        </div>
      </div>

      {showAdd && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 mb-6">
          <h2 className="text-gray-900 font-semibold mb-4">Add Custom Domain</h2>
          <div className="flex gap-3">
            <input
              type="text"
              value={hostname}
              onChange={e => setHostname(e.target.value)}
              placeholder="yourdomain.com"
              className="flex-1 border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button className="bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
              Add
            </button>
            <button onClick={() => setShowAdd(false)} className="text-gray-500 hover:text-gray-700 text-sm px-3">
              Cancel
            </button>
          </div>
          <p className="text-gray-400 text-xs mt-3">After adding, point an A record to <code className="bg-gray-100 px-1 rounded">178.105.152.34</code> in your DNS settings.</p>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left text-gray-500 text-xs font-medium px-5 py-3">Domain</th>
              <th className="text-left text-gray-500 text-xs font-medium px-5 py-3">Type</th>
              <th className="text-left text-gray-500 text-xs font-medium px-5 py-3">SSL</th>
              <th className="text-left text-gray-500 text-xs font-medium px-5 py-3">Status</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody>
            {mockDomains.map(d => {
              const Icon = statusIcon[d.status]
              return (
                <tr key={d.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-900 text-sm font-medium">{d.hostname}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${d.type === 'managed' ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-600'}`}>
                      {d.type}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`text-xs font-medium ${d.ssl ? 'text-emerald-600' : 'text-gray-400'}`}>
                      {d.ssl ? '✓ Active' : 'Pending'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`flex items-center gap-1.5 text-xs font-medium w-fit px-2.5 py-1 rounded-full ${statusCls[d.status]}`}>
                      <Icon className="w-3 h-3" /> {d.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <a href={`https://${d.hostname}`} target="_blank" rel="noreferrer" className="text-gray-400 hover:text-gray-600">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {mockDomains.length === 0 && (
          <div className="text-center py-16">
            <Globe className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 text-sm">No domains yet</p>
          </div>
        )}
      </div>
    </div>
  )
}
