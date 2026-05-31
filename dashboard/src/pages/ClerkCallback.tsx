import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ClerkCallback() {
  const { token } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (token) {
      navigate('/dashboard', { replace: true })
    } else {
      navigate('/login', { replace: true })
    }
  }, [token, navigate])

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <img src="/sav.png" alt="Savannah Cloud" className="h-10 w-auto object-contain" />
        <p className="text-ink-secondary text-sm">Signing you in…</p>
      </div>
    </div>
  )
}
