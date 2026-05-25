import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth as useClerkAuth } from '@clerk/clerk-react'
import { useAuth } from '../context/AuthContext'

const API = import.meta.env.VITE_API_BASE || 'http://localhost:8080'

export default function ClerkCallback() {
  const { getToken, isLoaded, isSignedIn } = useClerkAuth()
  const { login } = useAuth()
  const navigate = useNavigate()
  const ran = useRef(false)

  useEffect(() => {
    if (!isLoaded || ran.current) return
    if (!isSignedIn) { navigate('/login', { replace: true }); return }

    ran.current = true
    ;(async () => {
      try {
        const clerkToken = await getToken()
        const res = await fetch(`${API}/auth/clerk-exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${clerkToken}` },
          credentials: 'include',
        })
        if (!res.ok) throw new Error(await res.text())
        const { token, user, org } = await res.json()
        login(token, user, org)
        navigate('/dashboard', { replace: true })
      } catch (err) {
        console.error('clerk exchange failed', err)
        navigate('/login?error=exchange_failed', { replace: true })
      }
    })()
  }, [isLoaded, isSignedIn, getToken, login, navigate])

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <img src="/sav.png" alt="Savannah Cloud" className="h-10 w-auto object-contain" />
        <p className="text-ink-secondary text-sm">Signing you in…</p>
      </div>
    </div>
  )
}
