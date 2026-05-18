import { useState, useEffect } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'

const ROLE_BADGE = {
  owner:  'bg-yellow-100 text-yellow-700',
  member: 'bg-gray-100 text-gray-600',
  admin:  'bg-indigo-100 text-indigo-700',
}

export default function Team() {
  const { user } = useAuth()
  const [members, setMembers]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole]   = useState('member')
  const [inviting, setInviting]       = useState(false)
  const [inviteResult, setInviteResult] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const data = await api.listMembers()
      setMembers(data || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function remove(id) {
    if (!confirm('Remove this member?')) return
    try {
      await api.removeMember(id)
      setMembers((m) => m.filter((u) => u.id !== id))
    } catch (e) {
      alert(e.message)
    }
  }

  async function invite(e) {
    e.preventDefault()
    setInviting(true)
    setInviteResult(null)
    try {
      const res = await api.inviteMember(inviteEmail, inviteRole)
      setInviteResult(res)
      setInviteEmail('')
    } catch (e) {
      setError(e.message)
    } finally {
      setInviting(false)
    }
  }

  const isOwner = user?.role === 'owner'

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Team</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage members and send invitations.</p>
      </div>

      {/* Members list */}
      <div className="bg-white rounded-xl border border-gray-200 mb-6">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700">Members</h2>
          {loading && <span className="text-xs text-gray-400">Loading…</span>}
        </div>
        {error && (
          <div className="px-5 py-3 text-sm text-red-600">{error}</div>
        )}
        <ul className="divide-y divide-gray-100">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between px-5 py-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-sm font-semibold text-indigo-600">
                  {(m.email || '?')[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-800">{m.email}</p>
                  <p className="text-xs text-gray-400">
                    Joined {new Date(m.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${ROLE_BADGE[m.role] || ROLE_BADGE.member}`}>
                  {m.role}
                </span>
                {isOwner && m.id !== user?.id && (
                  <button
                    onClick={() => remove(m.id)}
                    className="text-xs text-red-500 hover:text-red-700 hover:underline"
                  >
                    Remove
                  </button>
                )}
                {m.id === user?.id && (
                  <span className="text-xs text-gray-400 italic">you</span>
                )}
              </div>
            </li>
          ))}
          {!loading && members.length === 0 && (
            <li className="px-5 py-4 text-sm text-gray-400">No members found.</li>
          )}
        </ul>
      </div>

      {/* Invite form */}
      {isOwner && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Invite a member</h2>
          <form onSubmit={invite} className="flex gap-3 flex-wrap">
            <input
              type="email"
              required
              placeholder="colleague@company.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="flex-1 min-w-48 px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={inviting}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg"
            >
              {inviting ? 'Sending…' : 'Send invite'}
            </button>
          </form>

          {inviteResult && (
            <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
              <p className="text-sm font-semibold text-green-700 mb-2">✅ Invite link generated</p>
              <p className="text-xs text-gray-500 mb-1">Share this link with <strong>{inviteResult.email}</strong>:</p>
              <div className="flex gap-2 items-center">
                <code className="flex-1 text-xs bg-white border border-gray-200 rounded px-2 py-1.5 text-gray-700 break-all">
                  {inviteResult.invite_url}
                </code>
                <button
                  onClick={() => navigator.clipboard.writeText(inviteResult.invite_url)}
                  className="text-xs text-indigo-600 hover:underline shrink-0"
                >
                  Copy
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                Expires {new Date(inviteResult.expires_at).toLocaleString()}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
