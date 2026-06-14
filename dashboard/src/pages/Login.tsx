import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSignIn, useAuth as useClerkAuth } from '@clerk/clerk-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [oauthLoading, setOauthLoading] = useState<'google' | 'github' | null>(null)
  const navigate = useNavigate()
  const { login } = useAuth()
  const { signIn, isLoaded: clerkLoaded } = useSignIn()
  const { isSignedIn: clerkSignedIn, isLoaded: clerkAuthLoaded, getToken } = useClerkAuth()

  // If already signed into Clerk (stale session), auto-exchange for backend JWT
  useEffect(() => {
    if (!clerkAuthLoaded || !clerkSignedIn) return
    const autoLogin = async () => {
      try {
        const clerkToken = await getToken()
        if (!clerkToken) return
        const auth = await api.clerkExchange(clerkToken)
        login(auth.token, auth.user, auth.org)
        navigate('/dashboard', { replace: true })
      } catch {
        // Token exchange failed — stale session, let user sign in normally
      }
    }
    autoLogin()
  }, [clerkAuthLoaded, clerkSignedIn])

  const handleOAuth = async (provider: 'oauth_google' | 'oauth_github') => {
    if (!clerkLoaded || !signIn) return
    setOauthLoading(provider === 'oauth_google' ? 'google' : 'github')
    try {
      await signIn.authenticateWithRedirect({
        strategy: provider,
        redirectUrl: `${window.location.origin}/auth/callback`,
        redirectUrlComplete: `${window.location.origin}/auth/callback`,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OAuth sign-in failed')
      setOauthLoading(null)
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await api.login(email, password)
      login(response.token, response.user, response.org)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="h-screen w-full flex overflow-hidden">
      {/* ── LEFT: brand hero (fixed, full height) ── */}
      <div className="relative hidden lg:block lg:w-1/2 xl:w-[55%] flex-shrink-0">
        <img
          src="/login-hero.png"
          alt="Savannah Cloud — built for what's next, always on"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <p className="text-3xl font-black tracking-tight leading-tight drop-shadow-lg">Built for what's next.</p>
          <p className="text-3xl font-black tracking-tight leading-tight drop-shadow-lg opacity-80">Always on.</p>
        </div>
      </div>

      {/* ── RIGHT: sign-in (scrollable) ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-10 sm:px-10 overflow-y-auto">
        <div className="w-full max-w-sm">
          {/* compact brand for small screens */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <img src="/sav.png" alt="Savannah Cloud" className="h-9 w-auto object-contain" />
            <span className="text-xl font-black tracking-tight text-ink">Savannah Cloud</span>
          </div>

          <div className="glass-frosted rounded-card p-8 animate-scale-in">
            <h1 className="text-3xl font-black text-ink tracking-tight leading-tight">Welcome back</h1>
            <p className="text-ink-secondary text-sm mt-2 mb-7 font-medium">Sign in to your cloud workspace</p>

            {error && (
              <div className="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-400/30 animate-shake">
                <p className="text-sm text-red-700 font-medium">{error}</p>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-ink font-medium text-sm mb-2">Email address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full px-4 py-2.5 rounded-xl bg-white/70 border border-white/85 text-ink placeholder-ink-tertiary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-ink font-medium text-sm mb-2">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 rounded-xl bg-white/70 border border-white/85 text-ink placeholder-ink-tertiary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-accent to-orange-500 hover:-translate-y-0.5 text-white font-semibold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/70" />
              <span className="text-xs text-ink-tertiary uppercase tracking-wider">or</span>
              <div className="h-px flex-1 bg-white/70" />
            </div>

            {/* Google */}
            <button
              type="button"
              onClick={() => handleOAuth('oauth_google')}
              disabled={!!oauthLoading}
              className="w-full py-2.5 px-4 bg-white/60 hover:bg-white/85 border border-white/85 text-ink font-semibold rounded-xl transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed mb-3"
            >
              {oauthLoading === 'google' ? (
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
              )}
              Continue with Google
            </button>

            {/* GitHub */}
            <button
              type="button"
              onClick={() => handleOAuth('oauth_github')}
              disabled={!!oauthLoading}
              className="w-full py-2.5 px-4 bg-white/60 hover:bg-white/85 border border-white/85 text-ink font-semibold rounded-xl transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {oauthLoading === 'github' ? (
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
              )}
              Continue with GitHub
            </button>

            <div className="mt-6 pt-6 border-t border-white/70">
              <p className="text-center text-ink-tertiary text-xs">
                New here? Use Google or GitHub above to create your account.
              </p>
            </div>
          </div>

          <p className="text-xs text-ink-tertiary text-center mt-8">
            © {new Date().getFullYear()} Savannah Cloud · A Siohioma Group Company
          </p>
        </div>
      </div>
    </div>
  )
}
