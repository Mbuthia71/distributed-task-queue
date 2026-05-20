import { useState, useEffect, useRef, useCallback } from 'react'
import type { WSEvent } from '../types'

const _base = import.meta.env.VITE_API_BASE || 'http://localhost:8080'
const WS_URL = (_base as string).replace(/^http/, 'ws') + '/ws'

export function useWebSocket() {
  const [events, setEvents] = useState<WSEvent[]>([])
  const [connected, setConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      if (timerRef.current) clearTimeout(timerRef.current)
    }

    ws.onclose = () => {
      setConnected(false)
      timerRef.current = setTimeout(connect, 3000)
    }

    ws.onerror = () => ws.close()

    ws.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data as string) as Omit<WSEvent, '_ts'>
        setEvents((prev) => [{ ...ev, _ts: Date.now() }, ...prev].slice(0, 200))
      } catch {
        // ignore malformed frames
      }
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      wsRef.current?.close()
    }
  }, [connect])

  return { events, connected }
}
