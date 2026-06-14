import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth as useClerkAuth, AuthenticateWithRedirectCallback } from '@clerk/clerk-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

function AfterOAuth() {
  const clerkAuth = useClerkAuth()
  const { login } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!clerkAuth.isLoaded) return
    if (!clerkAuth.isSignedIn) {
      navigate('/login', { replace: true })
      return
    }
    const sync = async () => {
      try {
        const clerkToken = await clerkAuth.getToken()
        if (!clerkToken) throw new Error('No session token')
        const auth = await api.clerkExchange(clerkToken)
        login(auth.token, auth.user, auth.org)
        navigate('/dashboard', { replace: true })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Authentication failed')
        setTimeout(() => navigate('/login', { replace: true }), 2500)
      }
    }
    sync()
  }, [clerkAuth.isLoaded, clerkAuth.isSignedIn])

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <img src="/sav.png" alt="Savannah Cloud" className="h-10 w-auto object-contain animate-pulse" />
        {error ? (
          <>
            <p className="text-rose-600 text-sm font-semibold">{error}</p>
            <p className="text-ink-tertiary text-xs">Redirecting to login…</p>
          </>
        ) : (
          <p className="text-ink-secondary text-sm font-medium">Completing sign-in…</p>
        )}
      </div>
    </div>
  )
}

export default function ClerkCallback() {
  return (
    <AuthenticateWithRedirectCallback
      afterSignInUrl="/auth/callback/done"
      afterSignUpUrl="/auth/callback/done"
      signInFallbackRedirectUrl="/auth/callback/done"
      signUpFallbackRedirectUrl="/auth/callback/done"
    />
  )
}

export { AfterOAuth }
