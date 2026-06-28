import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UserPlus, MoreHorizontal, Mail, Trash2, Users, X } from "lucide-react";

type Tab = 'all' | 'owner' | 'admin' | 'member';

type Member = {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'member';
  status: 'active' | 'pending' | 'inactive';
  created_at: string;
};

export const Route = createFileRoute("/_app/organization/members")({ component: Members });

function Members() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('all');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [inviting, setInviting] = useState(false);
  const [showInvite, setShowInvite] = useState(false);

  useEffect(() => {
    // Mock data - replace with actual API call
    setMembers([
      {
        id: '1',
        name: 'User',
        email: 'user@savannahcloud.com',
        role: 'owner',
        status: 'active',
        created_at: new Date().toISOString(),
      },
    ]);
    setLoading(false);
  }, []);

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setInviting(true);
    // Implement API call to invite member
    setTimeout(() => {
      setInviting(false);
      setShowInvite(false);
      setEmail('');
    }, 1000);
  }

  async function handleRemove(m: Member) {
    // Implement API call to remove member
    setMembers(prev => prev.filter(x => x.id !== m.id));
  }

  const tabs = [
    { id: 'all' as Tab, label: 'All' },
    { id: 'owner' as Tab, label: 'Owners' },
    { id: 'admin' as Tab, label: 'Admins' },
    { id: 'member' as Tab, label: 'Members' },
  ];

  const filtered = tab === 'all' ? members : members.filter(m => m.role === tab);

  const roleVariant: Record<string, 'success' | 'warning' | 'danger'> = {
    owner: 'danger',
    admin: 'warning',
    member: 'success',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="display text-3xl font-bold text-foreground">Team</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage your organization members and roles</p>
        </div>
        <button
          onClick={() => setShowInvite(true)}
          className="btn-pill-frost"
        >
          <UserPlus className="size-4" /> Invite member +
        </button>
      </div>

      {/* Invite modal */}
      <AnimatePresence>
        {showInvite && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowInvite(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="card-elev w-full max-w-md p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="display text-xl font-bold text-foreground">Invite a team member</h2>
                <button onClick={() => setShowInvite(false)} className="p-1 rounded-md hover:bg-muted">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-muted-foreground text-sm mb-5">They'll receive an email with a signup link.</p>
              <form onSubmit={handleInvite} className="space-y-4">
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Email address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    placeholder="colleague@company.com"
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Role</label>
                  <select
                    value={role}
                    onChange={e => setRole(e.target.value)}
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="flex gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={inviting}
                    className="flex-1 btn-pill-frost"
                  >
                    {inviting ? 'Sending...' : 'Send invite'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInvite(false)}
                    className="flex-1 px-4 py-2 rounded-lg border border-border text-foreground text-sm hover:bg-muted transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-muted/60 p-1 rounded-xl">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all ${
                tab === t.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-muted-foreground text-sm font-medium">{filtered.length} member{filtered.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Table */}
      <div className="card-soft overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-muted-foreground text-sm">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <Users className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-foreground font-semibold mb-1">No members yet</p>
            <p className="text-muted-foreground text-sm">Invite your first team member to get started.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/6">
            {filtered.map(member => (
              <div key={member.id} className="grid grid-cols-[2fr_1fr_1fr_80px_40px] items-center px-6 py-4 hover:bg-muted/40 transition-colors">
                <div>
                  <p className="text-foreground font-semibold text-sm">{member.name}</p>
                  <p className="text-muted-foreground text-xs">{member.email}</p>
                </div>
                <div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded ${
                    roleVariant[member.role] === 'success' ? 'bg-success-soft text-success-foreground' :
                    roleVariant[member.role] === 'warning' ? 'bg-warning-soft text-warning-foreground' :
                    'bg-danger-soft text-danger-foreground'
                  }`}>
                    {member.role}
                  </span>
                </div>
                <div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded ${
                    member.status === 'active' ? 'bg-success-soft text-success-foreground' :
                    'bg-warning-soft text-warning-foreground'
                  }`}>
                    {member.status}
                  </span>
                </div>
                <div className="text-muted-foreground text-xs">
                  {new Date(member.created_at).toLocaleDateString()}
                </div>
                <div className="flex items-center justify-end">
                  {member.role !== 'owner' && (
                    <button
                      onClick={() => handleRemove(member)}
                      className="p-1.5 rounded-md hover:bg-danger-soft text-muted-foreground hover:text-danger transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
