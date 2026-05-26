import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { useClerk } from '@clerk/clerk-react'
import type { User, Org } from '../types'

interface AuthContextValue {
  user: User | null
  org: Org | null
  token: string | null
  login: (token: string, user: User, org: Org) => void
  logout: () => void
  loading: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [org, setOrg] = useState<Org | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const t = localStorage.getItem('sc_token')
    const u = localStorage.getItem('sc_user')
    const o = localStorage.getItem('sc_org')
    if (t && u && o) {
      try {
        setToken(t)
        setUser(JSON.parse(u))
        setOrg(JSON.parse(o))
      } catch {
        localStorage.removeItem('sc_token')
        localStorage.removeItem('sc_user')
        localStorage.removeItem('sc_org')
      }
    }
    setLoading(false)
  }, [])

  function login(t: string, u: User, o: Org) {
    localStorage.setItem('sc_token', t)
    localStorage.setItem('sc_user', JSON.stringify(u))
    localStorage.setItem('sc_org', JSON.stringify(o))
    setToken(t)
    setUser(u)
    setOrg(o)
  }

  const { signOut: clerkSignOut } = useClerk()

  async function logout() {
    localStorage.removeItem('sc_token')
    localStorage.removeItem('sc_user')
    localStorage.removeItem('sc_org')
    setToken(null)
    setUser(null)
    setOrg(null)
    try { await fetch(`${import.meta.env.VITE_API_BASE || 'http://localhost:8080'}/auth/logout`, { method: 'POST', credentials: 'include' }) } catch {}
    try { await clerkSignOut() } catch {}
    window.location.href = '/login'
  }

  return (
    <AuthContext.Provider value={{ user, org, token, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
