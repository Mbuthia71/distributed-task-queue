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
        if (clerkAuth.isSignedIn && clerkAuth.user) {
          // Get Clerk session token
          const token = await clerkAuth.session?.getToken()
          
          if (token) {
            // Try to sync with backend using Clerk token
            try {
              const response = await api.me()
              // Store JWT token from backend
              login(token, response.user, response.org)
              navigate('/dashboard', { replace: true })
            } catch (err) {
              // Fallback: create user session on backend if needed
              console.error('Failed to sync with backend:', err)
              // Still redirect to dashboard - Clerk is authenticated
              navigate('/dashboard', { replace: true })
            }
          }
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
  }, [clerkAuth.isLoaded, clerkAuth.isSignedIn, clerkAuth.user, clerkAuth.session, login, navigate])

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
