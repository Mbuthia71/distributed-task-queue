import { useEffect, useState } from 'react'
import { Rocket, Mail, Zap, CheckCircle, XCircle, Clock, ArrowRight, Activity } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useWebSocket } from '../hooks/useWebSocket'
import type { Job, UsageData } from '../types'

function StatCard({ label, value, icon: Icon, color }: { label: string; value: string | number; icon: React.ElementType; color: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-gray-500 text-sm">{label}</p>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <p className="text-gray-900 text-2xl font-bold">{value}</p>
    </div>
  )
}

function JobRow({ job }: { job: Job }) {
  const statusColor: Record<string, string> = {
    completed: 'text-emerald-600 bg-emerald-50',
    failed: 'text-red-600 bg-red-50',
    running: 'text-blue-600 bg-blue-50',
    pending: 'text-gray-600 bg-gray-100',
  }
  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
          <Zap className="w-4 h-4 text-gray-500" />
        </div>
        <div>
          <p className="text-gray-900 text-sm font-medium">{job.type}</p>
          <p className="text-gray-400 text-xs">{new Date(job.created_at).toLocaleString()}</p>
        </div>
      </div>
      <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${statusColor[job.status] ?? 'text-gray-600 bg-gray-100'}`}>
        {job.status}
      </span>
    </div>
  )
}

export default function Dashboard() {
  const { user, org } = useAuth()
  const { events, connected } = useWebSocket()
  const [jobs, setJobs] = useState<Job[]>([])
  const [usage, setUsage] = useState<UsageData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.listJobs(), api.usage()])
      .then(([j, u]) => { setJobs(j ?? []); setUsage(u) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const completed = jobs.filter(j => j.status === 'completed').length
  const failed = jobs.filter(j => j.status === 'failed').length
  const running = jobs.filter(j => j.status === 'running' || j.status === 'pending').length

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-gray-900 text-2xl font-bold">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">
          Welcome back, <span className="text-gray-700">{user?.email}</span> · {org?.name}
        </p>
      </div>

      {/* WS status */}
      <div className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full mb-6 ${connected ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
        <Activity className="w-3 h-3" />
        {connected ? 'Live updates on' : 'Connecting…'}
      </div>

      {/* Stats */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Active Jobs" value={running} icon={Clock} color="bg-blue-50 text-blue-600" />
          <StatCard label="Completed" value={completed} icon={CheckCircle} color="bg-emerald-50 text-emerald-600" />
          <StatCard label="Failed" value={failed} icon={XCircle} color="bg-red-50 text-red-600" />
          <StatCard label="Emails Sent" value={usage?.emails_sent ?? 0} icon={Mail} color="bg-purple-50 text-purple-600" />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent jobs */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-gray-900 font-semibold">Recent Jobs</h2>
            <Link to="/deployments" className="text-emerald-600 text-sm hover:text-emerald-700 flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {jobs.slice(0, 6).map(j => <JobRow key={j.id} job={j} />)}
          {jobs.length === 0 && !loading && (
            <div className="text-center py-8 text-gray-400 text-sm">
              No jobs yet. <Link to="/deployments" className="text-emerald-600">Deploy your first project →</Link>
            </div>
          )}
        </div>

        {/* Quick actions */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-gray-900 font-semibold mb-4">Quick Actions</h2>
          <div className="space-y-2">
            {[
              { to: '/deployments', icon: Rocket, label: 'Deploy from GitHub', desc: 'Connect a repo and deploy' },
              { to: '/domains', icon: Zap, label: 'Add a domain', desc: 'Free *.savannahcloud.com' },
              { to: '/email', icon: Mail, label: 'Send emails', desc: 'Transactional via Resend' },
              { to: '/api-keys', icon: Zap, label: 'Create API key', desc: 'Programmatic access' },
            ].map(({ to, icon: Icon, label, desc }) => (
              <Link key={to} to={to} className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors group">
                <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <p className="text-gray-900 text-sm font-medium group-hover:text-emerald-600 transition-colors">{label}</p>
                  <p className="text-gray-400 text-xs">{desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Live event feed */}
        {events.length > 0 && (
          <div className="lg:col-span-3 bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-gray-900 font-semibold mb-4">Live Activity</h2>
            <div className="space-y-1 font-mono text-xs max-h-40 overflow-y-auto">
              {events.slice(0, 20).map((ev, i) => (
                <div key={i} className="text-gray-500">
                  <span className="text-gray-300">{new Date(ev._ts).toLocaleTimeString()} </span>
                  <span className={ev.status === 'failed' ? 'text-red-500' : ev.status === 'completed' ? 'text-emerald-500' : 'text-blue-400'}>
                    [{ev.type}]
                  </span>
                  {ev.job_id && <span> job:{ev.job_id.slice(0, 8)}</span>}
                  {ev.status && <span> → {ev.status}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
