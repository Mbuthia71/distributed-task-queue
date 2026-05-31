import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      })
      if (!res.ok) {
        const text = await res.text()
        console.error('Login error response:', text)
        try {
          const err = JSON.parse(text)
          throw new Error(err.error || 'Login failed')
        } catch {
          throw new Error(`Login failed: ${text}`)
        }
      }
      const { token, user, org } = await res.json()
      login(token, user, org)
      navigate('/dashboard', { replace: true })
    } catch (err: any) {
      toast(typeof err === 'string' ? err : err?.message || 'Login failed', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center gap-8 p-4">
      <img src="/sav.png" alt="Savannah Cloud" className="h-10 w-auto object-contain" />
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 rounded-lg border border-border bg-white p-8 shadow-card">
        <h1 className="text-2xl font-black text-ink">Sign In</h1>
        <Input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? 'Signing in...' : 'Sign In'}
        </Button>
      </form>
      <p className="text-xs text-ink-disabled">
        © {new Date().getFullYear()} Savannah Cloud · A Siohioma Group Company
      </p>
    </div>
  )
}
