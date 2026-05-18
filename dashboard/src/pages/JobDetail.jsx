import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api } from '../lib/api'
import StatusBadge from '../components/StatusBadge'

function fmt(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString()
}

const LOG_COLORS = {
  info:  'text-gray-300',
  warn:  'text-yellow-400',
  error: 'text-red-400',
  debug: 'text-blue-400',
}

export default function JobDetail() {
  const { id } = useParams()
  const [job, setJob]     = useState(null)
  const [logs, setLogs]   = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.getJob(id), api.getJobLogs(id)])
      .then(([j, l]) => { setJob(j); setLogs(l || []) })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-400 text-sm">Loading…</div>
  )
  if (error) return (
    <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>
  )
  if (!job) return null

  const timeline = [
    { label: 'Created',    time: job.CreatedAt ?? job.created_at, dot: 'bg-gray-400' },
    { label: 'Processing', time: job.Status === 'processing' || job.Status === 'done' || job.Status === 'failed' ? job.UpdatedAt ?? job.updated_at : null, dot: 'bg-yellow-400' },
    { label: 'Completed',  time: (job.Status ?? job.status) === 'done' ? job.UpdatedAt ?? job.updated_at : null, dot: 'bg-green-400' },
    { label: 'Failed',     time: (job.Status ?? job.status) === 'failed' ? job.UpdatedAt ?? job.updated_at : null, dot: 'bg-red-400' },
  ].filter((e) => e.time)

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Link to="/dashboard" className="text-sm text-gray-400 hover:text-gray-600">← Job Feed</Link>
        <span className="text-gray-300">/</span>
        <span className="font-mono text-sm text-gray-600">{id}</span>
      </div>

      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-5">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <StatusBadge status={job.Status ?? job.status} />
              <span className="text-sm font-medium text-gray-700">{job.Type ?? job.type}</span>
            </div>
            <p className="font-mono text-xs text-gray-400">{job.ID ?? job.id}</p>
          </div>
          <div className="text-right text-xs text-gray-400">
            <p>Retries: <span className="font-medium text-gray-700">{job.Retries ?? job.retries} / {job.MaxRetries ?? job.max_retries}</span></p>
            <p>Updated: {fmt(job.UpdatedAt ?? job.updated_at)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        {/* Timeline */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Timeline</h2>
          <ol className="relative border-l border-gray-200 space-y-4 ml-2">
            {timeline.map((e, i) => (
              <li key={i} className="ml-4">
                <span className={`absolute -left-1.5 mt-1 w-3 h-3 rounded-full ${e.dot}`} />
                <p className="text-xs font-semibold text-gray-700">{e.label}</p>
                <p className="text-xs text-gray-400">{fmt(e.time)}</p>
              </li>
            ))}
          </ol>
        </div>

        {/* Payload */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Payload</h2>
          <pre className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600 overflow-auto max-h-48 whitespace-pre-wrap">
            {job.Payload || job.payload
              ? JSON.stringify(job.Payload ?? job.payload, null, 2)
              : '(empty)'}
          </pre>
        </div>
      </div>

      {/* Execution logs */}
      <div className="bg-gray-950 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Execution Logs</h2>
        {logs.length === 0 ? (
          <p className="text-gray-600 text-xs font-mono">No logs recorded for this job.</p>
        ) : (
          <div className="space-y-1 font-mono text-xs max-h-72 overflow-y-auto">
            {logs.map((l) => (
              <div key={l.id} className="flex items-baseline gap-3">
                <span className="text-gray-600 shrink-0">{new Date(l.timestamp).toLocaleTimeString()}</span>
                <span className={`shrink-0 font-semibold uppercase ${LOG_COLORS[l.level] ?? 'text-gray-400'}`}>{l.level}</span>
                <span className="text-gray-300">{l.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
