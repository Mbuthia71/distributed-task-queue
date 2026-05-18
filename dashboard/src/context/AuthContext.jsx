import { createContext, useContext, useState, useEffect } from 'react'
import { api } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]   = useState(null)
  const [org, setOrg]     = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('rtq_token')
    if (!token) { setReady(true); return }
    api.me()
      .then((u) => setUser(u))
      .catch(() => localStorage.removeItem('rtq_token'))
      .finally(() => setReady(true))
  }, [])

  function login(token, userData, orgData) {
    localStorage.setItem('rtq_token', token)
    setUser(userData)
    if (orgData) setOrg(orgData)
  }

  function logout() {
    localStorage.removeItem('rtq_token')
    setUser(null)
    setOrg(null)
  }

  return (
    <AuthContext.Provider value={{ user, org, ready, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
