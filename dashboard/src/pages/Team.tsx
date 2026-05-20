import { useState, useEffect, FormEvent } from 'react'
import { Users, UserPlus, Trash2, Loader2, CheckCircle, Crown, Shield, User } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import type { Member } from '../types'

const roleIcon: Record<string, React.ElementType> = { owner: Crown, admin: Shield, member: User }
const roleCls: Record<string, string> = {
  owner: 'text-yellow-600 bg-yellow-50',
  admin: 'text-blue-600 bg-blue-50',
  member: 'text-gray-600 bg-gray-100',
}

export default function Team() {
  const { user } = useAuth()
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('member')
  const [inviting, setInviting] = useState(false)
  const [inviteSuccess, setInviteSuccess] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api.listMembers().then(setMembers).catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function handleInvite(e: FormEvent) {
    e.preventDefault()
    setError('')
    setInviting(true)
    try {
      await api.inviteMember(email, role)
      setInviteSuccess(`Invite sent to ${email}`)
      setEmail('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setInviting(false)
    }
  }

  async function handleRemove(id: string) {
    if (!confirm('Remove this member?')) return
    await api.removeMember(id).catch(() => {})
    setMembers(m => m.filter(x => x.id !== id))
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-gray-900 text-2xl font-bold">Team</h1>
        <p className="text-gray-500 text-sm mt-1">Manage your organization's members</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Members list */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-gray-900 font-semibold flex items-center gap-2">
              <Users className="w-4 h-4 text-gray-500" /> Members ({members.length})
            </h2>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
            </div>
          ) : (
            <div>
              {members.map(m => {
                const RoleIcon = roleIcon[m.role] ?? User
                return (
                  <div key={m.id} className="flex items-center justify-between px-5 py-4 border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-emerald-100 rounded-full flex items-center justify-center flex-shrink-0">
                        <span className="text-emerald-700 text-sm font-semibold">{m.email[0].toUpperCase()}</span>
                      </div>
                      <div>
                        <p className="text-gray-900 text-sm font-medium">{m.email}</p>
                        <p className="text-gray-400 text-xs">Joined {new Date(m.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${roleCls[m.role] ?? roleCls.member}`}>
                        <RoleIcon className="w-3 h-3" /> {m.role}
                      </span>
                      {user?.id !== m.id && user?.role === 'owner' && (
                        <button onClick={() => handleRemove(m.id)} className="text-gray-300 hover:text-red-500 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
              {members.length === 0 && (
                <div className="text-center py-12 text-gray-400 text-sm">No members yet</div>
              )}
            </div>
          )}
        </div>

        {/* Invite form */}
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-gray-900 font-semibold mb-4 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-gray-500" /> Invite Member
          </h2>
          {inviteSuccess && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg px-4 py-3 mb-4 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 flex-shrink-0" /> {inviteSuccess}
            </div>
          )}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg px-4 py-3 mb-4">{error}</div>
          )}
          <form onSubmit={handleInvite} className="space-y-4">
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1.5">Email address</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="colleague@example.com"
                className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1.5">Role</label>
              <select value={role} onChange={e => setRole(e.target.value)}
                className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button type="submit" disabled={inviting}
              className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors">
              {inviting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              Send invite
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
