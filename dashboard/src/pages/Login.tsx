import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

type Tab = 'login' | 'signup'

const fieldCls = "w-full bg-surface rounded-xl border border-border px-4 py-3 text-ink placeholder-ink-disabled text-sm font-medium focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent/40 transition"

export default function Login() {
  const [tab, setTab]           = useState<Tab>('login')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [orgName, setOrgName]   = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const { login }               = useAuth()
  const navigate                = useNavigate()

  function switchTab(t: Tab) { setTab(t); setError('') }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      if (tab === 'login') {
        const res = await api.login(email, password)
        login(res.token, res.user, res.org)
        navigate('/dashboard')
      } else {
        if (!orgName.trim()) { setError('Organization name is required'); setLoading(false); return }
        const res = await api.register(orgName.trim(), email, password)
        login(res.token, res.user, res.org)
        navigate('/dashboard')
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <img src="/sav.png" alt="Savannah Cloud" className="h-10 w-auto object-contain" />
        </div>

        {/* Card */}
        <div className="bg-surface rounded-2xl border border-border shadow-card p-8">
          <h1 className="text-ink text-2xl font-black mb-1">
            {tab === 'login' ? 'Welcome back' : 'Create account'}
          </h1>
          <p className="text-ink-secondary text-sm mb-6">
            {tab === 'login' ? 'Sign in to your workspace' : 'Set up your organization'}
          </p>

          {/* Tabs */}
          <div className="flex gap-1 mb-6 bg-canvas rounded-xl p-1">
            {(['login', 'signup'] as Tab[]).map(t => (
              <button key={t} onClick={() => switchTab(t)}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                  tab === t ? 'bg-surface text-ink shadow-sm' : 'text-ink-secondary hover:text-ink'
                }`}
              >{t === 'login' ? 'Log in' : 'Sign up'}</button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Organization name</label>
                <input type="text" value={orgName} onChange={e => setOrgName(e.target.value)}
                  required placeholder="Acme Corp" className={fieldCls} />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Email</label>
              <input type="email" value={email} onChange={e => { setEmail(e.target.value); setError('') }}
                required autoFocus placeholder="you@example.com" className={fieldCls} />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-semibold text-ink-secondary">Password</label>
                {tab === 'login' && (
                  <a href="#" className="text-xs text-accent hover:underline">Forgot password?</a>
                )}
              </div>
              <input type="password" value={password} onChange={e => { setPassword(e.target.value); setError('') }}
                required placeholder="••••••••" className={fieldCls} />
            </div>

            {error && (
              <p className="text-xs text-danger font-medium">{error}</p>
            )}

            <button type="submit" disabled={loading}
              className="w-full py-3 rounded-xl bg-ink hover:bg-ink/85 active:scale-[0.98] text-surface font-semibold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-1"
            >
              {loading
                ? (tab === 'login' ? 'Signing in…' : 'Creating account…')
                : (tab === 'login' ? 'Sign in' : 'Create account')}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-ink-disabled mt-6">
          © {new Date().getFullYear()} Savannah Cloud · A Siohioma Group Company
        </p>
      </div>
    </div>
  )
}
