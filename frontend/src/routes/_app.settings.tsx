import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/hooks/useApiData";
import { listApiKeys, createApiKey, deleteApiKey, listMembers, inviteMember, removeMember } from "@/lib/services";
import {
  User,
  KeyRound,
  Users,
  Plus,
  Trash2,
  Copy,
  Check,
} from "lucide-react";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

const tabs = [
  { id: "account", label: "Account", icon: User },
  { id: "api-keys", label: "API Keys", icon: KeyRound },
  { id: "team", label: "Team", icon: Users },
] as const;

function SettingsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"account" | "api-keys" | "team">("account");

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Manage your account, API keys, and team."
      />

      <div className="flex gap-6">
        {/* Sidebar Tabs */}
        <div className="w-64 shrink-0">
          <div className="neu-raised rounded-2xl p-2 space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${
                    activeTab === tab.id
                      ? "bg-primary text-primary-foreground shadow-lg"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  }`}
                >
                  <Icon className="size-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 min-w-0">
          {activeTab === "account" && <AccountSettings user={user} />}
          {activeTab === "api-keys" && <APIKeysSettings />}
          {activeTab === "team" && <TeamSettings />}
        </div>
      </div>
    </div>
  );
}

function AccountSettings({ user }: { user: { name: string; email: string; org: string } | null }) {
  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Profile Information</h3>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Full Name</label>
            <input
              type="text"
              value={user?.name || ""}
              disabled
              className="neu-inset h-12 w-full px-4 text-sm font-medium text-foreground opacity-60"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Email</label>
            <input
              type="email"
              value={user?.email || ""}
              disabled
              className="neu-inset h-12 w-full px-4 text-sm font-medium text-foreground opacity-60"
            />
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Organization</h3>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Organization Name</label>
            <input
              type="text"
              value={user?.org || ""}
              disabled
              className="neu-inset h-12 w-full px-4 text-sm font-medium text-foreground opacity-60"
            />
          </div>
        </div>
      </SurfaceCard>
    </div>
  );
}

interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scope: string;
  createdAt: string;
}

function APIKeysSettings() {
  const { data: keys, refetch } = useApiData<ApiKey[]>(listApiKeys, [], []);
  const [name, setName] = useState("");
  const [scope, setScope] = useState("*");
  const [raw, setRaw] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCreate() {
    if (!name.trim() || creating) return;
    setCreating(true);
    try {
      const res = await createApiKey(name, scope);
      setRaw(res.raw_key);
      setName("");
      refetch();
    } catch (e: any) {
      alert(e.message || "Failed to create key");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this API key?")) return;
    try {
      await deleteApiKey(id);
      refetch();
    } catch (e: any) {
      alert(e.message || "Failed to delete key");
    }
  }

  function handleCopy() {
    if (!raw) return;
    navigator.clipboard.writeText(raw);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">API Keys</h3>
        </div>

        <div className="mb-6 flex flex-col gap-4 sm:flex-row">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Key name"
            className="neu-inset h-12 flex-1 px-4 text-sm text-foreground"
          />
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="neu-inset h-12 px-4 text-sm text-foreground"
          >
            <option value="*">Admin</option>
            <option value="deployments">Write</option>
            <option value="read">Read</option>
          </select>
          <button
            onClick={handleCreate}
            disabled={creating || !name.trim()}
            className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-50"
          >
            <Plus className="size-4" /> {creating ? "..." : "Generate Key"}
          </button>
        </div>

        {raw && (
          <div className="mb-6 rounded-xl bg-primary/10 p-4">
            <div className="mb-2 text-sm font-semibold text-foreground">Copy this key now — it won&apos;t be shown again</div>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all rounded bg-background/50 p-2 text-xs">{raw}</code>
              <button onClick={handleCopy} className="neu-soft rounded-full p-2">
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {keys && keys.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-6">No API keys yet.</p>
          )}
          {keys?.map((key) => (
            <div key={key.id} className="neu-soft rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-foreground">{key.name}</div>
                  <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                    <code className="rounded bg-muted px-2 py-1 text-xs">{key.prefix}…</code>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{key.scope}</span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Created: {key.createdAt ? new Date(key.createdAt).toLocaleDateString() : "—"}
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(key.id)}
                  className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </SurfaceCard>
    </div>
  );
}

interface TeamMember {
  id: string;
  email: string;
  role: string;
}

function TeamSettings() {
  const { data: members, refetch } = useApiData<TeamMember[]>(listMembers, [], []);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [inviting, setInviting] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const { user } = useAuth();

  async function handleInvite() {
    if (!email.trim() || inviting) return;
    setInviting(true);
    try {
      const res = await inviteMember(email, role);
      setInviteUrl(res.invite_url);
      setEmail("");
      refetch();
    } catch (e: any) {
      alert(e.message || "Failed to invite");
    } finally {
      setInviting(false);
    }
  }

  async function handleRemove(id: string) {
    if (!confirm("Remove this team member?")) return;
    try {
      await removeMember(id);
      refetch();
    } catch (e: any) {
      alert(e.message || "Failed to remove member");
    }
  }

  function displayName(email: string) {
    const local = email.split("@")[0] || email;
    return local.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function initials(email: string) {
    const parts = email.split("@")[0].split(/[._-]/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return email.slice(0, 2).toUpperCase();
  }

  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">Team Members</h3>
        </div>

        <div className="mb-6 flex flex-col gap-4 sm:flex-row">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="colleague@example.com"
            className="neu-inset h-12 flex-1 px-4 text-sm text-foreground"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="neu-inset h-12 px-4 text-sm text-foreground"
          >
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </select>
          <button
            onClick={handleInvite}
            disabled={inviting || !email.trim()}
            className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-50"
          >
            <Plus className="size-4" /> {inviting ? "..." : "Invite"}
          </button>
        </div>

        {inviteUrl && (
          <div className="mb-6 rounded-xl bg-primary/10 p-4">
            <div className="mb-2 text-sm font-semibold text-foreground">Invite link generated</div>
            <div className="break-all text-xs text-muted-foreground">{inviteUrl}</div>
          </div>
        )}

        <div className="space-y-3">
          {members && members.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-6">No team members yet.</p>
          )}
          {members?.map((member) => (
            <div key={member.id} className="neu-soft rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    {initials(member.email)}
                  </div>
                  <div>
                    <div className="font-semibold text-foreground">{displayName(member.email)}</div>
                    <div className="text-sm text-muted-foreground">{member.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                    {member.role}
                  </span>
                  {member.email !== user?.email && member.role !== "owner" && user?.role === "owner" && (
                    <button
                      onClick={() => handleRemove(member.id)}
                      className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </SurfaceCard>
    </div>
  );
}
