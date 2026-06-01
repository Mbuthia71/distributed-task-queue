import { useState, useEffect, FormEvent } from 'react'
import { UserPlus, MoreHorizontal, Mail, Edit, Trash2, KeyRound, Users } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import type { Member } from '../types'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'
import Toggle from '../components/ui/Toggle'
import DropdownMenu from '../components/ui/DropdownMenu'
import { SkeletonRow } from '../components/ui/Skeleton'

type Tab = 'all' | 'owner' | 'admin' | 'member'

export default function Team() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('all')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('member')
  const [inviting, setInviting] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [activeMap, setActiveMap] = useState<Record<string, boolean>>({})

  useEffect(() => {
    api.listMembers()
      .then(m => {
        setMembers(m ?? [])
        const map: Record<string, boolean> = {}
        m?.forEach(x => { map[x.id] = true })
        setActiveMap(map)
      })
      .catch((err: any) => {
        const msg = typeof err === 'string' ? err : err?.message || 'Failed to load team members'
        console.error(msg)
      })
      .finally(() => setLoading(false))
  }, [])

  async function handleInvite(e: FormEvent) {
    e.preventDefault()
    setInviting(true)
    try {
      await api.inviteMember(email, role)
      toast(`Invite sent to ${email}`, 'success')
      setEmail('')
      setShowInvite(false)
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setInviting(false)
    }
  }

  async function handleRemove(m: Member) {
    if (!confirm(`Remove ${m.email} from the team?`)) return
    try {
      await api.removeMember(m.id)
      setMembers(prev => prev.filter(x => x.id !== m.id))
      toast(`${m.email} removed`, 'info')
    } catch (err: any) {
      const msg = typeof err === 'string' ? err : err?.message || 'Failed to remove member'
      toast(msg, 'error')
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'owner', label: 'Owners' },
    { id: 'admin', label: 'Admins' },
    { id: 'member', label: 'Members' },
  ]

  const filtered = tab === 'all' ? members : members.filter(m => m.role === tab)

  const roleVariant: Record<string, 'active' | 'pending' | 'building' | 'neutral'> = {
    owner: 'active', admin: 'building', member: 'neutral',
  }

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 sm:mb-8 gap-3">
        <div>
          <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Team</h1>
          <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Manage your organization members and roles</p>
        </div>
        <Button icon={<UserPlus className="w-3.5 h-3.5" />} onClick={() => setShowInvite(true)}>
          Invite member +
        </Button>
      </div>

      {/* Invite modal overlay */}
      {showInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/20 backdrop-blur-sm" onClick={e => { if (e.target === e.currentTarget) setShowInvite(false) }}>
          <div className="bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-lg border border-border w-full max-w-md p-6 animate-bounce-in">
            <h2 className="text-ink font-black text-lg mb-1">Invite a team member</h2>
            <p className="text-ink-tertiary text-sm mb-5">They'll receive an email with a signup link.</p>
            <form onSubmit={handleInvite} className="space-y-4">
              <Input label="Email address" type="email" value={email} onChange={e => setEmail(e.target.value)}
                required placeholder="colleague@company.com" icon={<Mail className="w-4 h-4" />} />
              <div>
                <label className="block text-ink text-sm font-semibold mb-1.5">Role</label>
                <select value={role} onChange={e => setRole(e.target.value)}
                  className="w-full h-10 rounded-pill border border-border bg-surface text-ink text-sm px-4 focus:outline-none focus:border-border-strong focus:ring-2 focus:ring-ink/8">
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex gap-2.5 pt-1">
                <Button type="submit" loading={inviting} className="flex-1">Send invite</Button>
                <Button type="button" variant="secondary" onClick={() => setShowInvite(false)} className="flex-1">Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tabs + search row */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-1 bg-surface rounded-pill border border-border p-1">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-pill text-sm font-semibold transition-all duration-150 ${
                tab === t.id ? 'bg-ink text-surface shadow-card' : 'text-ink-tertiary hover:text-ink'
              }`}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-ink-tertiary text-sm font-medium">{filtered.length} member{filtered.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Table */}
      <div className="bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border overflow-hidden">
        {/* Column headers */}
        <div className="grid grid-cols-[2fr_1fr_1fr_80px_40px] items-center px-6 py-4 border-b border-border/50 bg-gradient-to-r from-transparent to-accent/5">
          {['Name', 'Role', 'Status', 'Joined', ''].map((h, i) => (
            <p key={i} className="text-ink-tertiary text-xs font-bold uppercase tracking-wider">{h}</p>
          ))}
        </div>

        {loading ? (
          <div>{[...Array(4)].map((_, i) => <SkeletonRow key={i} />)}</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <Users className="w-8 h-8 text-ink-disabled mb-3" />
            <p className="text-ink-secondary font-semibold text-sm">No {tab === 'all' ? '' : tab + ' '}members</p>
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {filtered.map(m => (
              <div key={m.id} className="grid grid-cols-[2fr_1fr_1fr_80px_40px] items-center px-6 py-4 hover:bg-accent/5 transition-colors">
                {/* Name */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-ink flex items-center justify-center flex-shrink-0">
                    <span className="text-surface text-xs font-black">{m.email[0].toUpperCase()}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-ink text-sm font-semibold truncate">{m.email}</p>
                    {user?.id === m.id && <span className="text-ink-tertiary text-xs">You</span>}
                  </div>
                </div>

                {/* Role */}
                <Badge variant={roleVariant[m.role] ?? 'neutral'} className="capitalize w-fit">{m.role}</Badge>

                {/* Status toggle */}
                <Toggle
                  checked={activeMap[m.id] ?? true}
                  onChange={v => setActiveMap(prev => ({ ...prev, [m.id]: v }))}
                  disabled={user?.id === m.id}
                />

                {/* Joined */}
                <p className="text-ink-tertiary text-xs">{new Date(m.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric', year: '2-digit' })}</p>

                {/* Actions */}
                {user?.id !== m.id && user?.role === 'owner' ? (
                  <DropdownMenu
                    trigger={
                      <button className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-canvas text-ink-tertiary hover:text-ink transition-colors">
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    }
                    items={[
                      { label: 'Active', toggle: { checked: activeMap[m.id] ?? true, onChange: v => setActiveMap(p => ({ ...p, [m.id]: v })) } },
                      { separator: true },
                      { label: 'Edit role', icon: <Edit className="w-4 h-4" />, onClick: () => {} },
                      { label: 'Reset password', icon: <KeyRound className="w-4 h-4" />, onClick: () => {} },
                      { separator: true },
                      { label: 'Remove member', icon: <Trash2 className="w-4 h-4" />, variant: 'danger', onClick: () => handleRemove(m) },
                    ]}
                  />
                ) : (
                  <div className="w-7 h-7" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
