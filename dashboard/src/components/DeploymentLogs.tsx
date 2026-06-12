import { useEffect, useRef, useState } from 'react'
import { Loader2, Wifi, WifiOff } from 'lucide-react'
import { api } from '../lib/api'

interface LogLine {
  timestamp: string
  level: string
  message: string
}

interface Props {
  deploymentId: string
  isActive: boolean
  staticLogs?: string
}

function classifyLine(msg: string) {
  if (/error|fatal/i.test(msg) && !/warning|warn/i.test(msg)) return 'text-red-400'
  if (/warn/i.test(msg)) return 'text-yellow-400/80'
  if (/✓|built in|live at|deployed to|upload complete/i.test(msg)) return 'text-emerald-400'
  return 'text-gray-300'
}

export default function DeploymentLogs({ deploymentId, isActive, staticLogs }: Props) {
  const [lines, setLines] = useState<LogLine[]>([])
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const esRef = useRef<EventSource | null>(null)

  useEffect(() => {
    // Seed with static logs already stored in the DB
    if (staticLogs?.trim()) {
      setLines(
        staticLogs.split('\n').filter(Boolean).map(m => ({
          timestamp: '',
          level: 'info',
          message: m,
        }))
      )
    } else {
      setLines([])
    }
  }, [deploymentId])

  useEffect(() => {
    if (!isActive) return

    const url = api.deploymentLogsStreamUrl(deploymentId)
    const token = localStorage.getItem('sc_token') || ''
    // EventSource doesn't support custom headers; pass token via query param
    const es = new EventSource(`${url}?token=${encodeURIComponent(token)}`)
    esRef.current = es

    es.onopen = () => { setConnected(true); setError(false) }
    es.onerror = () => { setConnected(false); setError(true) }
    es.onmessage = (e) => {
      try {
        const msg: LogLine = JSON.parse(e.data)
        setLines(prev => [...prev, msg])
      } catch {}
    }

    return () => {
      es.close()
      esRef.current = null
      setConnected(false)
    }
  }, [deploymentId, isActive])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lines])

  const empty = lines.length === 0

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Status bar */}
      {isActive && (
        <div className="flex items-center gap-2 px-5 py-1.5 bg-black/30 border-b border-white/5 flex-shrink-0">
          {connected ? (
            <>
              <Wifi className="w-3 h-3 text-emerald-400" />
              <span className="text-[10px] text-emerald-400 font-mono">Live stream connected</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse ml-1" />
            </>
          ) : error ? (
            <>
              <WifiOff className="w-3 h-3 text-red-400" />
              <span className="text-[10px] text-red-400 font-mono">Stream disconnected — logs may be delayed</span>
            </>
          ) : (
            <>
              <Loader2 className="w-3 h-3 text-amber-400 animate-spin" />
              <span className="text-[10px] text-amber-400 font-mono">Connecting to log stream…</span>
            </>
          )}
        </div>
      )}

      {/* Terminal body */}
      <div className="flex-1 overflow-y-auto bg-[#0d1117] p-5 min-h-0">
        {empty ? (
          <div className="flex items-center gap-2 text-gray-500 text-xs font-mono">
            {isActive
              ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Waiting for build output…</>
              : 'No build output captured.'}
          </div>
        ) : (
          <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed">
            {lines.map((l, i) => (
              <span key={i} className={classifyLine(l.message)}>
                {l.timestamp ? (
                  <span className="text-gray-600 select-none mr-2">
                    {new Date(l.timestamp).toLocaleTimeString('en-US', { hour12: false })}
                  </span>
                ) : null}
                {l.message}{'\n'}
              </span>
            ))}
            {isActive && <span className="text-amber-400 animate-pulse">▋</span>}
          </pre>
        )}
        <div ref={endRef} />
      </div>
    </div>
  )
}
