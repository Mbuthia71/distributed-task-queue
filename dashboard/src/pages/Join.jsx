import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'

export default function Join() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const navigate = useNavigate()
  const { login } = useAuth()

  const [invite, setInvite]     = useState(null)
  const [org, setOrg]           = useState(null)
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!token) { setError('Missing invite token.'); setLoading(false); return }
    api.getInvite(token)
      .then((d) => { setInvite(d.invite); setOrg(d.org) })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [token])

  async function submit(e) {
    e.preventDefault()
    if (password !== confirm) { setError('Passwords do not match.'); return }
    if (password.length < 8)  { setError('Password must be at least 8 characters.'); return }
    setSubmitting(true)
    setError('')
    try {
      const { token: jwt, user } = await api.acceptInvite(token, password)
      login(jwt, user)
      navigate('/dashboard', { replace: true })
    } catch (e) {
      setError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 text-sm text-gray-400">
      Loading invite…
    </div>
  )

  if (error && !invite) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white rounded-2xl shadow border border-gray-200 p-8 max-w-sm w-full text-center">
        <div className="text-4xl mb-3">❌</div>
        <h2 className="font-semibold text-gray-900 mb-2">Invalid invite</h2>
        <p className="text-sm text-gray-500">{error}</p>
        <a href="/login" className="mt-4 inline-block text-sm text-indigo-600 hover:underline">
          Back to login
        </a>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src="/sav.png" alt="Savannah Cloud" className="h-12 mx-auto object-contain mb-2" />
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          <div className="text-center mb-6">
            <p className="text-sm text-gray-500">You've been invited to join</p>
            <h2 className="text-xl font-bold text-gray-900 mt-0.5">{org?.name}</h2>
            <p className="text-sm text-gray-500 mt-1">
              as <span className="font-medium capitalize">{invite?.role}</span> · {invite?.email}
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Set your password</label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Min. 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Confirm password</label>
              <input
                type="password"
                required
                placeholder="Repeat password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {error && (
              <p className="text-red-600 text-sm">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg text-sm"
            >
              {submitting ? 'Joining…' : 'Accept invite & sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
