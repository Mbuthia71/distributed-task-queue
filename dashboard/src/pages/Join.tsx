import { useState, useEffect, FormEvent } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Lock, Mail, AlertCircle } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import type { User, Org } from '../types'
import SCLogo from '../components/SCLogo'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'

export default function Join() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const { login } = useAuth()
  const navigate = useNavigate()
  const [invite, setInvite] = useState<{ email: string; org_name: string; role: string } | null>(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    if (!token) { setChecking(false); return }
    api.getInvite(token)
      .then(setInvite)
      .catch(() => setError('Invalid or expired invite link.'))
      .finally(() => setChecking(false))
  }, [token])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (password !== confirm) { setError('Passwords do not match'); return }
    setError('')
    setLoading(true)
    try {
      const data = await api.acceptInvite(token, password)
      const meData = await api.me()
      login(data.token, meData.user as User, meData.org as Org)
      navigate('/dashboard')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <SCLogo size={36} showWordmark />
        </div>

        <div className="bg-surface rounded-card shadow-card border border-border p-8">
          {checking ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-6 h-6 border-2 border-ink/20 border-t-ink rounded-full animate-spin" />
            </div>
          ) : (
            <>
              <h1 className="text-ink text-2xl font-black tracking-tight mb-1">Accept invite</h1>
              {invite ? (
                <div className="flex items-center gap-2 mb-6">
                  <p className="text-ink-tertiary text-sm">Join <span className="text-ink font-semibold">{invite.org_name}</span> as</p>
                  <Badge variant={invite.role === 'admin' ? 'building' : 'neutral'} className="capitalize">{invite.role}</Badge>
                </div>
              ) : (
                <p className="text-ink-tertiary text-sm mb-6">Complete your account setup below.</p>
              )}

              {error && (
                <div className="flex items-start gap-2.5 bg-danger/8 border border-danger/20 text-danger text-sm rounded-card px-4 py-3 mb-5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{error}
                </div>
              )}

              {(invite || !checking) && (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {invite && (
                    <Input
                      label="Email"
                      type="email"
                      value={invite.email}
                      disabled
                      icon={<Mail className="w-4 h-4" />}
                    />
                  )}
                  <Input
                    label="Set a password"
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    placeholder="Min. 8 characters"
                    icon={<Lock className="w-4 h-4" />}
                  />
                  <Input
                    label="Confirm password"
                    type="password"
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    required
                    placeholder="Repeat password"
                    icon={<Lock className="w-4 h-4" />}
                  />
                  <Button type="submit" loading={loading} className="w-full" size="lg">
                    Join team
                  </Button>
                </form>
              )}
            </>
          )}
        </div>

        <p className="text-center text-ink-tertiary text-sm mt-5">
          Already have an account?{' '}
          <Link to="/login" className="text-ink font-semibold hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
