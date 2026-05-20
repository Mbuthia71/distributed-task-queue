import { useState, FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Mail, Lock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import SCLogo from '../components/SCLogo'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api.login(email, password)
      login(res.token, res.user, res.org)
      navigate('/dashboard')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] animate-scale-in">
        {/* Logo */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 rounded-[18px] bg-ink flex items-center justify-center shadow-card-md mb-5">
            <SCLogo />
          </div>
          <h1 className="text-ink text-3xl font-black tracking-tight">Welcome back</h1>
          <p className="text-ink-tertiary text-sm mt-1.5">Sign in to Savannah Cloud</p>
        </div>

        {/* Card */}
        <div className="bg-surface rounded-card shadow-card-md border border-border p-7">
          {error && (
            <div className="bg-[#FEE2E2] border border-danger/20 text-danger text-sm rounded-card px-4 py-3 mb-5 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email address"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoFocus
              placeholder="you@example.com"
              icon={<Mail className="w-4 h-4" />}
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              icon={<Lock className="w-4 h-4" />}
            />
            <Button type="submit" loading={loading} size="lg" className="w-full mt-2">
              Sign in
            </Button>
          </form>
        </div>

        <p className="text-center text-ink-tertiary text-sm mt-5">
          Have an invite?{' '}
          <Link to="/join" className="text-ink font-semibold hover:underline underline-offset-2">
            Accept here
          </Link>
        </p>
      </div>
    </div>
  )
}
