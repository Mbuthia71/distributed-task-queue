import { useState, useEffect } from 'react'
import { api } from '../lib/api'

function StatCard({ label, value, sub, color = 'text-gray-900' }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">{label}</p>
      <p className={`text-3xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  )
}

function Bar({ label, value, max, color }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-gray-500 w-20 shrink-0">{label}</span>
      <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-medium text-gray-700 w-8 text-right">{value}</span>
    </div>
  )
}

export default function Usage() {
  const [stats, setStats]   = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]   = useState('')

  useEffect(() => {
    api.usage()
      .then(setStats)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-400 text-sm">Loading…</div>
  )
  if (error) return (
    <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>
  )

  const s = stats || {}
  const rate = typeof s.success_rate === 'number' ? s.success_rate.toFixed(1) : '0.0'

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Usage</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your organisation's job execution metrics</p>
      </div>

      {/* Top stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total jobs" value={s.total ?? 0} sub="all time" />
        <StatCard label="This week" value={s.jobs_week ?? 0} sub="last 7 days" />
        <StatCard label="Today" value={s.jobs_today ?? 0} sub="last 24 hours" />
        <StatCard
          label="Success rate"
          value={`${rate}%`}
          sub={`${s.done ?? 0} completed`}
          color={parseFloat(rate) >= 90 ? 'text-green-600' : parseFloat(rate) >= 70 ? 'text-yellow-600' : 'text-red-600'}
        />
      </div>

      {/* Status breakdown */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Status breakdown</h2>
        <div className="space-y-3">
          <Bar label="Done"       value={s.done       ?? 0} max={s.total || 1} color="bg-green-400" />
          <Bar label="Pending"    value={s.pending    ?? 0} max={s.total || 1} color="bg-blue-400" />
          <Bar label="Processing" value={s.processing ?? 0} max={s.total || 1} color="bg-yellow-400" />
          <Bar label="Failed"     value={s.failed     ?? 0} max={s.total || 1} color="bg-red-400" />
        </div>
      </div>

      {/* Plan / quotas */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Plan — Developer (Free)</h2>
        <div className="space-y-4">
          {[
            { label: 'Jobs executed', used: s.total ?? 0, limit: 10000, unit: 'jobs' },
            { label: 'API keys',      used: 1,            limit: 5,     unit: 'keys' },
            { label: 'Team members',  used: 1,            limit: 3,     unit: 'members' },
          ].map(({ label, used, limit, unit }) => {
            const pct = Math.min(Math.round((used / limit) * 100), 100)
            return (
              <div key={label}>
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>{label}</span>
                  <span>{used.toLocaleString()} / {limit.toLocaleString()} {unit}</span>
                </div>
                <div className="bg-gray-100 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${pct > 80 ? 'bg-red-400' : 'bg-indigo-500'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
        <p className="text-xs text-gray-400 mt-4">
          Need more? Upgrade to <span className="font-semibold text-indigo-600">Pro</span> for unlimited jobs, 20 team members, and priority support.
        </p>
      </div>
    </div>
  )
}
