import { useState, useEffect, useRef, useCallback } from 'react'

const _base = import.meta.env.VITE_API_BASE || 'http://localhost:8080'
const WS_URL = _base.replace(/^http/, 'ws') + '/ws'

export function useWebSocket() {
  const [events, setEvents] = useState([])
  const [connected, setConnected] = useState(false)
  const wsRef = useRef(null)
  const timerRef = useRef(null)

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      clearTimeout(timerRef.current)
    }

    ws.onclose = () => {
      setConnected(false)
      timerRef.current = setTimeout(connect, 3000)
    }

    ws.onerror = () => ws.close()

    ws.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data)
        setEvents((prev) => [{ ...ev, _ts: Date.now() }, ...prev].slice(0, 200))
      } catch {
        // ignore malformed frames
      }
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      clearTimeout(timerRef.current)
      wsRef.current?.close()
    }
  }, [connect])

  return { events, connected }
}
