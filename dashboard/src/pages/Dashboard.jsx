import { useState, useEffect } from 'react'
import { useWebSocket } from '../hooks/useWebSocket'
import StatusBadge from '../components/StatusBadge'

const API = 'http://localhost:8080'

const EVENT_COLORS = {
  'job.queued':    'text-blue-400',
  'job.started':   'text-yellow-400',
  'job.completed': 'text-green-400',
  'job.failed':    'text-red-400',
}

function fmt(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString()
}

export default function Dashboard() {
  const [jobs, setJobs] = useState({})
  const [loading, setLoading] = useState(true)
  const { events, connected } = useWebSocket()

  // Initial load from REST API
  useEffect(() => {
    fetch(`${API}/jobs`)
      .then((r) => r.json())
      .then((list) => {
        const map = {}
        ;(list || []).forEach((j) => (map[j.id] = j))
        setJobs(map)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  // Merge incoming WS events into the jobs map
  useEffect(() => {
    if (!events.length) return
    const { job } = events[0]
    if (job) setJobs((prev) => ({ ...prev, [job.id]: job }))
  }, [events])

  const sorted = Object.values(jobs).sort(
    (a, b) => new Date(b.updated_at) - new Date(a.updated_at)
  )

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Job Feed</h1>
          <p className="text-sm text-gray-500 mt-0.5">{sorted.length} jobs tracked</p>
        </div>
        <div className={`flex items-center gap-2 text-sm font-medium ${connected ? 'text-green-600' : 'text-gray-400'}`}>
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500 animate-pulse' : 'bg-gray-300'}`} />
          {connected ? 'Live' : 'Connecting…'}
        </div>
      </div>

      {/* Job table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-8">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100">
            <thead className="bg-gray-50">
              <tr>
                {['Job ID', 'Type', 'Status', 'Retries', 'Updated'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-sm">
                    Loading…
                  </td>
                </tr>
              ) : sorted.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-sm">
                    No jobs yet. Push one via <code className="bg-gray-100 px-1 rounded">POST /jobs</code>
                  </td>
                </tr>
              ) : (
                sorted.map((job) => (
                  <tr key={job.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-gray-600 max-w-xs truncate">{job.id}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{job.type}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={job.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500 tabular-nums">
                      {job.retries}/{job.max_retries}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-400">{fmt(job.updated_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Real-time event log */}
      <div>
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3">
          Event Log
        </h2>
        <div className="bg-gray-950 rounded-xl p-4 font-mono text-xs space-y-1.5 max-h-72 overflow-y-auto">
          {events.length === 0 ? (
            <p className="text-gray-600">Waiting for events…</p>
          ) : (
            events.map((e, i) => (
              <div key={i} className="flex items-baseline gap-2">
                <span className="text-gray-600 shrink-0">
                  {new Date(e._ts).toLocaleTimeString()}
                </span>
                <span className={`font-semibold shrink-0 ${EVENT_COLORS[e.type] ?? 'text-gray-400'}`}>
                  {e.type}
                </span>
                <span className="text-gray-500 truncate">{e.job?.id}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
