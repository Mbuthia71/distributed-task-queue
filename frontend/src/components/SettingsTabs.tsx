import { useEffect, useState } from "react";
import {
  Bell,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  KeyRound,
  Plus,
  Save,
  ServerCog,
  Trash2,
  TriangleAlert,
  User,
  Users,
} from "lucide-react";
import { SurfaceCard } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { useApiData } from "@/hooks/useApiData";
import { type ApiKey } from "@/lib/api";
import {
  getConsoleOrg,
  getNameservers,
  updateConsoleOrg,
  listApiKeys,
  createApiKey,
  deleteApiKey,
  listMembers,
  inviteMember,
  removeMember,
  type ConsoleOrg,
  type OrgMember,
} from "@/lib/services";

export function GeneralSettings({ userRole }: { userRole?: string }) {
  const { data: org, refetch } = useApiData<ConsoleOrg>(getConsoleOrg, {
    id: "",
    name: "",
    slug: "",
    remove_branding: false,
    email_domain: "",
    email_domain_verified: false,
    ns1_host: "",
    ns2_host: "",
  }, []);
  const { data: nameserverData } = useApiData(getNameservers, { nameservers: [], app_ip: "" }, []);

  const [name, setName] = useState(org.name);
  const [emailDomain, setEmailDomain] = useState(org.email_domain);
  const [removeBranding, setRemoveBranding] = useState(org.remove_branding);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    setName(org.name);
    setEmailDomain(org.email_domain);
    setRemoveBranding(org.remove_branding);
  }, [org]);

  const isOwner = userRole === "owner";
  const dirty = name !== org.name || emailDomain !== org.email_domain || removeBranding !== org.remove_branding;

  async function handleSave() {
    if (!isOwner) return;
    setSaving(true);
    try {
      await updateConsoleOrg({ name, email_domain: emailDomain, remove_branding: removeBranding });
      await refetch();
    } catch (e: any) {
      alert(e.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  function copy(text: string, id: string) {
    void navigator.clipboard?.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 1600);
  }

  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-1 text-lg font-bold text-foreground">General</h3>
        <p className="mb-6 text-sm text-muted-foreground">Organization profile and public settings.</p>

        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Organization name</label>
            <input
              type="text"
              value={name}
              disabled={!isOwner}
              onChange={(e) => setName(e.target.value)}
              className="neu-inset h-12 w-full px-4 text-sm font-medium text-foreground disabled:opacity-60"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Slug</label>
            <input
              type="text"
              value={org.slug}
              disabled
              className="neu-inset h-12 w-full px-4 text-sm font-medium text-foreground opacity-60"
            />
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Custom email domain</label>
            <input
              type="text"
              value={emailDomain}
              disabled={!isOwner}
              onChange={(e) => setEmailDomain(e.target.value)}
              placeholder="yourcompany.com"
              className="neu-inset h-12 w-full px-4 text-sm font-medium text-foreground disabled:opacity-60"
            />
            {emailDomain && (
              <div className="mt-2 flex items-center gap-2 text-xs">
                <StatusPill
                  status={org.email_domain_verified ? "Verified" : "Unverified"}
                  tone={org.email_domain_verified ? "success" : "warning"}
                />
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between rounded-xl bg-muted/30 p-4">
          <div>
            <div className="text-sm font-semibold text-foreground">Remove Savannah Cloud branding</div>
            <div className="text-xs text-muted-foreground">Hide the "Powered by" badge on deployed pages.</div>
          </div>
          <button
            onClick={() => isOwner && setRemoveBranding(!removeBranding)}
            disabled={!isOwner}
            className={`neu-pressable relative h-6 w-11 rounded-full transition-colors ${removeBranding ? "bg-primary" : "bg-muted"} disabled:opacity-60`}
          >
            <span
              className={`absolute top-1 h-4 w-4 rounded-full bg-background transition-transform ${removeBranding ? "left-6" : "left-1"}`}
            />
          </button>
        </div>

        {isOwner && dirty && (
          <div className="mt-6 flex justify-end">
            <button
              onClick={handleSave}
              disabled={saving}
              className="neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              <Save className="size-4" /> {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        )}
      </SurfaceCard>

      <SurfaceCard className="p-6">
        <h3 className="mb-1 text-lg font-bold text-foreground flex items-center gap-2">
          <ServerCog className="size-5" /> Nameservers
        </h3>
        <p className="mb-6 text-sm text-muted-foreground">
          These are the per-org Savannah Cloud nameservers assigned to your organization.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {nameserverData.nameservers.length > 0 ? nameserverData.nameservers.map((ns) => (
            <div key={ns.host} className="neu-soft flex items-center justify-between rounded-xl p-4">
              <div>
                <code className="block text-sm font-semibold text-foreground">{ns.host}</code>
                <span className="text-xs text-muted-foreground">{ns.label} · {ns.ip}</span>
              </div>
              <button
                onClick={() => copy(ns.host, ns.host)}
                className="grid size-8 place-items-center rounded-lg hover:bg-muted"
              >
                {copied === ns.host ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
              </button>
            </div>
          )) : (
            <div className="col-span-2 text-sm text-muted-foreground">Could not load nameservers.</div>
          )}
        </div>
      </SurfaceCard>
    </div>
  );
}

export function MembersSettings({ userRole }: { userRole?: string }) {
  const { data: members, refetch } = useApiData<OrgMember[]>(listMembers, [], []);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [inviting, setInviting] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const isOwner = userRole === "owner";

  async function handleInvite() {
    if (!email.trim() || inviting) return;
    setInviting(true);
    try {
      const res = await inviteMember(email, role);
      setInviteUrl(res.invite_url);
      setEmail("");
      await refetch();
    } catch (e: any) {
      alert(e.message || "Failed to invite");
    } finally {
      setInviting(false);
    }
  }

  async function handleRemove(id: string, memberEmail: string) {
    if (!confirm(`Remove ${memberEmail}?`)) return;
    try {
      await removeMember(id);
      await refetch();
    } catch (e: any) {
      alert(e.message || "Failed to remove");
    }
  }

  function initials(email: string) {
    const parts = email.split("@")[0].split(/[._-]/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return email.slice(0, 2).toUpperCase();
  }

  function displayName(email: string) {
    const local = email.split("@")[0] || email;
    return local.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-1 text-lg font-bold text-foreground">Team members</h3>
        <p className="mb-6 text-sm text-muted-foreground">Invite colleagues and manage access.</p>

        {isOwner && (
          <div className="mb-6 flex flex-col gap-4 sm:flex-row">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@example.com"
              className="neu-inset h-12 flex-1 px-4 text-sm font-medium text-foreground"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="neu-inset h-12 px-4 text-sm font-medium text-foreground"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button
              onClick={handleInvite}
              disabled={inviting || !email.trim()}
              className="neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              <Plus className="size-4" /> {inviting ? "…" : "Invite"}
            </button>
          </div>
        )}

        {inviteUrl && (
          <div className="mb-6 rounded-xl bg-primary/10 p-4">
            <div className="mb-2 text-sm font-semibold text-foreground">Invite link generated</div>
            <div className="break-all text-xs text-muted-foreground">{inviteUrl}</div>
          </div>
        )}

        <div className="space-y-3">
          {members.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No team members yet.</p>}
          {members.map((member) => (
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
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">{member.role}</span>
                  {isOwner && (
                    <button
                      onClick={() => handleRemove(member.id, member.email)}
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

export function SecuritySettings() {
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
      await refetch();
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
      await refetch();
    } catch (e: any) {
      alert(e.message || "Failed to delete key");
    }
  }

  function handleCopy() {
    if (!raw) return;
    void navigator.clipboard.writeText(raw);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-1 text-lg font-bold text-foreground flex items-center gap-2">
          <KeyRound className="size-5" /> API Keys
        </h3>
        <p className="mb-6 text-sm text-muted-foreground">Create and manage access tokens for deployments and DNS.</p>

        <div className="mb-6 flex flex-col gap-4 sm:flex-row">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Key name"
            className="neu-inset h-12 flex-1 px-4 text-sm font-medium text-foreground"
          />
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="neu-inset h-12 px-4 text-sm font-medium text-foreground"
          >
            <option value="*">Admin</option>
            <option value="deployments">Write</option>
            <option value="read">Read</option>
          </select>
          <button
            onClick={handleCreate}
            disabled={creating || !name.trim()}
            className="neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            <Plus className="size-4" /> {creating ? "…" : "Generate"}
          </button>
        </div>

        {raw && (
          <div className="mb-6 rounded-xl bg-primary/10 p-4">
            <div className="mb-2 text-sm font-semibold text-foreground">Copy this key now — it won&apos;t be shown again</div>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all rounded bg-background/50 p-2 text-xs">{raw}</code>
              <button onClick={handleCopy} className="neu-soft rounded-full p-2">
                {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {keys.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No API keys yet.</p>}
          {keys.map((key) => (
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

export function BillingSettings() {
  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-1 text-lg font-bold text-foreground flex items-center gap-2">
          <CreditCard className="size-5" /> Billing
        </h3>
        <p className="mb-6 text-sm text-muted-foreground">Manage your plan, payment methods, and invoices.</p>

        <div className="rounded-xl bg-muted/30 p-4">
          <div className="text-sm font-semibold text-foreground">Current plan</div>
          <div className="mt-1 text-2xl font-bold text-foreground">Free</div>
          <div className="mt-1 text-xs text-muted-foreground">Usage-based upgrades coming soon.</div>
        </div>

        <div className="mt-6 flex items-center gap-4">
          <a
            href="/billing"
            className="neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            <ExternalLink className="size-4" /> Go to Billing
          </a>
        </div>
      </SurfaceCard>
    </div>
  );
}

export function NotificationsSettings() {
  const [email, setEmail] = useState(true);
  const [deployments, setDeployments] = useState(true);
  const [billing, setBilling] = useState(true);
  const [security, setSecurity] = useState(true);

  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-1 text-lg font-bold text-foreground flex items-center gap-2">
          <Bell className="size-5" /> Notifications
        </h3>
        <p className="mb-6 text-sm text-muted-foreground">Choose what Savannah Cloud emails you about.</p>

        {[
          { label: "Product updates", desc: "New features and roadmap announcements.", value: email, set: setEmail },
          { label: "Deployment events", desc: "Success, failure, and rollback alerts.", value: deployments, set: setDeployments },
          { label: "Billing alerts", desc: "Invoices, payment failures, and usage warnings.", value: billing, set: setBilling },
          { label: "Security alerts", desc: "New sign-ins and API key changes.", value: security, set: setSecurity },
        ].map((item) => (
          <div key={item.label} className="mt-4 flex items-center justify-between rounded-xl bg-muted/30 p-4 first:mt-0">
            <div>
              <div className="text-sm font-semibold text-foreground">{item.label}</div>
              <div className="text-xs text-muted-foreground">{item.desc}</div>
            </div>
            <button
              onClick={() => item.set(!item.value)}
              className={`neu-pressable relative h-6 w-11 rounded-full transition-colors ${item.value ? "bg-primary" : "bg-muted"}`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-full bg-background transition-transform ${item.value ? "left-6" : "left-1"}`}
              />
            </button>
          </div>
        ))}

        <div className="mt-6 rounded-xl bg-warning/10 p-4 text-sm text-warning">
          Notification preferences are currently local only. Backend persistence will be added in the next pass.
        </div>
      </SurfaceCard>
    </div>
  );
}

export function DangerZone({ userRole, org }: { userRole?: string; org?: ConsoleOrg }) {
  const [confirmSlug, setConfirmSlug] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isOwner = userRole === "owner";

  if (!isOwner) {
    return (
      <SurfaceCard className="p-6">
        <p className="text-sm text-muted-foreground">Only the organization owner can manage these settings.</p>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-6">
      <SurfaceCard className="border border-danger/20 p-6">
        <h3 className="mb-1 text-lg font-bold text-danger flex items-center gap-2">
          <TriangleAlert className="size-5" /> Danger Zone
        </h3>
        <p className="mb-6 text-sm text-muted-foreground">Destructive and irreversible actions.</p>

        <div className="rounded-xl bg-danger/5 p-4">
          <div className="text-sm font-semibold text-foreground">Delete organization</div>
          <p className="mt-1 text-xs text-muted-foreground">
            This will permanently delete {org?.name || "this organization"}, all members, domains, and deployments.
          </p>

          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="mt-4 rounded-lg border border-danger bg-danger/10 px-4 py-2 text-sm font-semibold text-danger hover:bg-danger/20"
            >
              Delete organization
            </button>
          ) : (
            <div className="mt-4 space-y-3">
              <p className="text-xs text-danger">Type the organization slug <strong>{org?.slug}</strong> to confirm.</p>
              <input
                type="text"
                value={confirmSlug}
                onChange={(e) => setConfirmSlug(e.target.value)}
                className="neu-inset h-10 w-full max-w-md px-3 text-sm"
              />
              <div className="flex items-center gap-3">
                <button
                  onClick={() => alert("Org deletion endpoint not implemented yet.")}
                  disabled={confirmSlug !== org?.slug}
                  className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-danger-foreground disabled:opacity-50"
                >
                  Permanently delete
                </button>
                <button onClick={() => setConfirmDelete(false)} className="text-sm text-muted-foreground hover:text-foreground">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </SurfaceCard>
    </div>
  );
}
