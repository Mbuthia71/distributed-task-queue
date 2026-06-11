import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth as useClerkAuth } from '@clerk/clerk-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

export default function ClerkCallback() {
  const clerkAuth = useClerkAuth()
  const { login } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const syncClerkWithBackend = async () => {
      try {
        // Wait for Clerk to load
        if (!clerkAuth.isLoaded) {
          return
        }

        // If user is signed in with Clerk
        if (clerkAuth.isSignedIn && clerkAuth.userId) {
          // Get Clerk session token
          const clerkToken = await clerkAuth.getToken()

          if (!clerkToken) {
            setError('Could not retrieve Clerk session token')
            setTimeout(() => navigate('/login', { replace: true }), 2000)
            return
          }

          // Exchange the Clerk JWT for a Savannah Cloud JWT + session cookie.
          // This finds-or-creates the user/org on the backend.
          const auth = await api.clerkExchange(clerkToken)
          login(auth.token, auth.user, auth.org)
          navigate('/dashboard', { replace: true })
        } else {
          // User not signed in, redirect to login
          navigate('/login', { replace: true })
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Authentication failed')
        setTimeout(() => navigate('/login', { replace: true }), 2000)
      }
    }

    syncClerkWithBackend()
  }, [clerkAuth.isLoaded, clerkAuth.isSignedIn, clerkAuth.userId, login, navigate])

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <img src="/sav.png" alt="Savannah Cloud" className="h-10 w-auto object-contain" />
        {error ? (
          <>
            <p className="text-rose-600 text-sm font-medium">{error}</p>
            <p className="text-ink-secondary text-xs">Redirecting to login...</p>
          </>
        ) : (
          <p className="text-ink-secondary text-sm">Signing you in…</p>
        )}
      </div>
    </div>
  )
}
