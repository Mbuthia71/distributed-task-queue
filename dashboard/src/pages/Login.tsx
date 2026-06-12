import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useClerk } from '@clerk/clerk-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { login } = useAuth()
  const clerk = useClerk()

  const handleClerkSignIn = () => {
    clerk.redirectToSignIn({ signInFallbackRedirectUrl: '/auth/callback' })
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
    <div className="min-h-screen flex flex-col items-center justify-center gap-8 p-4">
      <div className="text-center mb-8">
        <img src="/sav.png" alt="Savannah Cloud" className="h-12 w-auto object-contain mx-auto mb-4" />
        <h1 className="text-3xl font-black text-ink">Savannah Cloud</h1>
        <p className="text-ink-secondary mt-2">Enterprise Cloud Platform</p>
      </div>

      <div className="w-full max-w-md">
        <div className="glass-frosted rounded-card p-8 animate-scale-in">
          <h2 className="text-2xl font-bold text-ink mb-2">Sign In</h2>
          <p className="text-ink-secondary text-sm mb-6">Access your cloud infrastructure</p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-400/30 animate-shake">
              <p className="text-sm text-red-700 font-medium">{error}</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-ink font-medium text-sm mb-2">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 rounded-lg bg-white/60 border border-white/80 text-ink placeholder-ink-tertiary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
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
                className="w-full px-4 py-2.5 rounded-lg bg-white/60 border border-white/80 text-ink placeholder-ink-tertiary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-accent to-orange-500 hover:-translate-y-0.5 text-white font-semibold rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/70" />
            <span className="text-xs text-ink-tertiary uppercase tracking-wider">or</span>
            <div className="h-px flex-1 bg-white/70" />
          </div>

          <button
            type="button"
            onClick={handleClerkSignIn}
            className="w-full py-2.5 px-4 bg-white/55 hover:bg-white/80 border border-white/80 text-ink font-semibold rounded-lg transition-all flex items-center justify-center gap-2"
          >
            Continue with Single Sign-On
          </button>

          <div className="mt-6 pt-6 border-t border-white/70">
            <p className="text-center text-ink-secondary text-sm">
              Don't have an account?{' '}
              <a href="/join" className="text-accent hover:text-accent-light font-semibold">
                Sign up
              </a>
            </p>
          </div>
        </div>
      </div>

      <p className="text-xs text-ink-tertiary mt-8">
        © {new Date().getFullYear()} Savannah Cloud · A Siohioma Group Company
      </p>
    </div>
  )
}
