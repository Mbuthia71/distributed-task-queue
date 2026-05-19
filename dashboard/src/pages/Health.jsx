import { useState, useEffect } from 'react'
import { useWebSocket } from '../hooks/useWebSocket'

const API = import.meta.env.VITE_API_BASE || 'http://localhost:8080'

function Check({ label, status, detail }) {
  const dot = {
    ok:      'bg-green-500',
    error:   'bg-red-500',
    loading: 'bg-yellow-400 animate-pulse',
  }[status] ?? 'bg-gray-300'

  const text = {
    ok:      'text-green-700',
    error:   'text-red-600',
    loading: 'text-yellow-600',
  }[status] ?? 'text-gray-500'

  return (
    <div className="flex items-start gap-4 p-5 bg-white rounded-xl border border-gray-200">
      <span className={`mt-1 w-3 h-3 rounded-full shrink-0 ${dot}`} />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-800">{label}</p>
        <p className={`text-xs mt-0.5 ${text}`}>
          {status === 'loading' ? 'Checking…' : detail}
        </p>
      </div>
    </div>
  )
}

export default function Health() {
  const [api, setApi] = useState({ status: 'loading', detail: '' })
  const [jobCount, setJobCount] = useState(null)
  const { connected } = useWebSocket()

  useEffect(() => {
    fetch(`${API}/health`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((data) => setApi({ status: 'ok', detail: `status: ${data.status}` }))
      .catch((e) => setApi({ status: 'error', detail: e.message }))
  }, [])

  useEffect(() => {
    fetch(`${API}/jobs`)
      .then((r) => r.json())
      .then((list) => setJobCount((list || []).length))
      .catch(() => {})
  }, [])

  const wsStatus = connected ? 'ok' : 'error'
  const wsHost = (import.meta.env.VITE_API_BASE || 'http://localhost:8080').replace(/^http/, 'ws')
  const wsDetail = connected ? `Connected to ${wsHost}/ws` : 'Not connected — check that the Go server is running'

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">System Health</h1>
        <p className="text-sm text-gray-500 mt-0.5">Live status of all Rift Cloud components</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <Check
          label="REST API"
          status={api.status}
          detail={api.status === 'ok' ? `Reachable at localhost:8080 · ${api.detail}` : api.detail}
        />
        <Check
          label="WebSocket Hub"
          status={wsStatus}
          detail={wsDetail}
        />
        <Check
          label="Redis Queue"
          status={api.status === 'ok' ? 'ok' : 'error'}
          detail={api.status === 'ok' ? 'Inferred healthy — API is responding' : 'Cannot verify without API'}
        />
        <Check
          label="PostgreSQL Store"
          status={api.status === 'ok' ? 'ok' : 'error'}
          detail={api.status === 'ok' ? 'Inferred healthy — API is responding' : 'Cannot verify without API'}
        />
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'API Endpoint', value: (import.meta.env.VITE_API_BASE || 'localhost:8080').replace('http://', '') },
          { label: 'WebSocket', value: (import.meta.env.VITE_API_BASE || 'localhost:8080').replace('http://', '') + '/ws' },
          { label: 'Dashboard', value: window.location.host },
          { label: 'Jobs in Store', value: jobCount !== null ? jobCount : '…' },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
            <p className="mt-1 text-lg font-semibold text-gray-800 font-mono">{value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
