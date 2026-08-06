import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { SurfaceCard } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth";
import {
  User,
  Shield,
  Bell,
  KeyRound,
  Users,
  CreditCard,
  Globe,
  Lock,
  Mail,
  Phone,
  MapPin,
  Building2,
  Save,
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
  { id: "security", label: "Security", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "api-keys", label: "API Keys", icon: KeyRound },
  { id: "team", label: "Team", icon: Users },
  { id: "billing", label: "Billing", icon: CreditCard },
] as const;

function SettingsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"account" | "security" | "notifications" | "api-keys" | "team" | "billing">("account");

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Manage your account, security, notifications, and team settings."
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
          {activeTab === "security" && <SecuritySettings />}
          {activeTab === "notifications" && <NotificationSettings />}
          {activeTab === "api-keys" && <APIKeysSettings />}
          {activeTab === "team" && <TeamSettings />}
          {activeTab === "billing" && <BillingSettings />}
        </div>
      </div>
    </div>
  );
}

function AccountSettings({ user }: { user: any }) {
  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Profile Information</h3>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Full Name</label>
            <input
              type="text"
              defaultValue={user?.name || ""}
              className="neu-inset h-12 w-full px-4 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
              placeholder="John Doe"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Email</label>
            <input
              type="email"
              defaultValue={user?.email || ""}
              className="neu-inset h-12 w-full px-4 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
              placeholder="john@example.com"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Phone</label>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="tel"
                className="neu-inset h-12 w-full pl-11 pr-4 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
                placeholder="+1 (555) 000-0000"
              />
            </div>
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Location</label>
            <div className="relative">
              <MapPin className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                className="neu-inset h-12 w-full pl-11 pr-4 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
                placeholder="San Francisco, CA"
              />
            </div>
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Organization</h3>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Organization Name</label>
            <div className="relative">
              <Building2 className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                defaultValue={user?.org || ""}
                className="neu-inset h-12 w-full pl-11 pr-4 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
                placeholder="Acme Inc."
              />
            </div>
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Website</label>
            <div className="relative">
              <Globe className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="url"
                className="neu-inset h-12 w-full pl-11 pr-4 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
                placeholder="https://example.com"
              />
            </div>
          </div>
        </div>
      </SurfaceCard>

      <div className="flex justify-end">
        <button className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:brightness-110">
          <Save className="size-4" /> Save Changes
        </button>
      </div>
    </div>
  );
}

function SecuritySettings() {
  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Password</h3>
        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Current Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                className="neu-inset h-12 w-full pl-11 pr-4 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
                placeholder="••••••••"
              />
            </div>
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">New Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                className="neu-inset h-12 w-full pl-11 pr-4 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
                placeholder="••••••••"
              />
            </div>
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-muted-foreground">Confirm New Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                className="neu-inset h-12 w-full pl-11 pr-4 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
                placeholder="••••••••"
              />
            </div>
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Two-Factor Authentication</h3>
        <div className="flex items-center justify-between rounded-xl bg-muted/50 p-4">
          <div>
            <div className="font-semibold text-foreground">2FA Status</div>
            <div className="text-sm text-muted-foreground">Add an extra layer of security to your account</div>
          </div>
          <button className="neu-soft neu-pressable rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110">
            Enable 2FA
          </button>
        </div>
      </SurfaceCard>

      <div className="flex justify-end">
        <button className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:brightness-110">
          <Save className="size-4" /> Save Changes
        </button>
      </div>
    </div>
  );
}

function NotificationSettings() {
  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Email Notifications</h3>
        <div className="space-y-4">
          {[
            { label: "Deployment success", desc: "Get notified when deployments succeed" },
            { label: "Deployment failure", desc: "Get notified when deployments fail" },
            { label: "Security alerts", desc: "Important security notifications" },
            { label: "Billing reminders", desc: "Upcoming payment reminders" },
            { label: "Weekly digest", desc: "Weekly summary of your activity" },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between rounded-xl bg-muted/50 p-4">
              <div>
                <div className="font-semibold text-foreground">{item.label}</div>
                <div className="text-sm text-muted-foreground">{item.desc}</div>
              </div>
              <input type="checkbox" defaultChecked className="size-5 accent-primary" />
            </div>
          ))}
        </div>
      </SurfaceCard>

      <div className="flex justify-end">
        <button className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:brightness-110">
          <Save className="size-4" /> Save Changes
        </button>
      </div>
    </div>
  );
}

function APIKeysSettings() {
  const [keys, setKeys] = useState([
    { id: "1", name: "Production API", key: "sk_live_1234567890abcdef", created: "2024-01-15" },
    { id: "2", name: "Development API", key: "sk_test_0987654321fedcba", created: "2024-02-20" },
  ]);

  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">API Keys</h3>
          <button className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110">
            <Plus className="size-4" /> Generate New Key
          </button>
        </div>
        <div className="space-y-3">
          {keys.map((key) => (
            <div key={key.id} className="neu-soft rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-foreground">{key.name}</div>
                  <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                    <code className="rounded bg-muted px-2 py-1 text-xs">{key.key}</code>
                    <button className="hover:text-foreground">
                      <Copy className="size-3" />
                    </button>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">Created: {key.created}</div>
                </div>
                <button className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger">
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

function TeamSettings() {
  const [members, setMembers] = useState([
    { id: "1", name: "John Doe", email: "john@example.com", role: "Owner" },
    { id: "2", name: "Jane Smith", email: "jane@example.com", role: "Admin" },
    { id: "3", name: "Bob Johnson", email: "bob@example.com", role: "Developer" },
  ]);

  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">Team Members</h3>
          <button className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110">
            <Plus className="size-4" /> Invite Member
          </button>
        </div>
        <div className="space-y-3">
          {members.map((member) => (
            <div key={member.id} className="neu-soft rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    {member.name.split(" ").map((n) => n[0]).join("")}
                  </div>
                  <div>
                    <div className="font-semibold text-foreground">{member.name}</div>
                    <div className="text-sm text-muted-foreground">{member.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                    {member.role}
                  </span>
                  {member.role !== "Owner" && (
                    <button className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger">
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

function BillingSettings() {
  return (
    <div className="space-y-6">
      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Current Plan</h3>
        <div className="neu-soft rounded-xl p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-foreground">Team Plan</div>
              <div className="mt-1 text-sm text-muted-foreground">$49/month · Billed annually</div>
            </div>
            <button className="neu-soft neu-pressable rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110">
              Upgrade Plan
            </button>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-4">
            <div className="rounded-lg bg-muted/50 p-4 text-center">
              <div className="text-2xl font-bold text-foreground">∞</div>
              <div className="text-xs text-muted-foreground">Deployments</div>
            </div>
            <div className="rounded-lg bg-muted/50 p-4 text-center">
              <div className="text-2xl font-bold text-foreground">5</div>
              <div className="text-xs text-muted-foreground">Team Members</div>
            </div>
            <div className="rounded-lg bg-muted/50 p-4 text-center">
              <div className="text-2xl font-bold text-foreground">12</div>
              <div className="text-xs text-muted-foreground">Regions</div>
            </div>
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Payment Method</h3>
        <div className="neu-soft rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CreditCard className="size-8 text-muted-foreground" />
              <div>
                <div className="font-semibold text-foreground">•••• •••• •••• 4242</div>
                <div className="text-sm text-muted-foreground">Expires 12/2025</div>
              </div>
            </div>
            <button className="text-sm font-semibold text-primary hover:underline">Update</button>
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard className="p-6">
        <h3 className="mb-6 text-lg font-bold text-foreground">Billing History</h3>
        <div className="space-y-3">
          {[
            { date: "Jan 15, 2024", amount: "$49.00", status: "Paid" },
            { date: "Dec 15, 2023", amount: "$49.00", status: "Paid" },
            { date: "Nov 15, 2023", amount: "$49.00", status: "Paid" },
          ].map((invoice) => (
            <div key={invoice.date} className="flex items-center justify-between rounded-xl bg-muted/50 p-4">
              <div>
                <div className="font-semibold text-foreground">{invoice.date}</div>
                <div className="text-sm text-muted-foreground">Team Plan - Monthly</div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-semibold text-foreground">{invoice.amount}</span>
                <span className="rounded-full bg-success/20 px-3 py-1 text-xs font-semibold text-success">
                  {invoice.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </SurfaceCard>
    </div>
  );
}
