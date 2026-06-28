import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { User, Building2, Bell, Shield, Puzzle, CheckCircle2 } from "lucide-react";

type Tab = 'profile' | 'organization' | 'email-domain' | 'notifications' | 'security' | 'integrations';

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const [tab, setTab] = useState<Tab>('profile');
  const [saving, setSaving] = useState(false);
  const [emailDomain, setEmailDomain] = useState('');
  const [emailDomainVerified, setEmailDomainVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [notifs, setNotifs] = useState({
    deploy_success: true,
    deploy_fail: true,
    team_invite: true,
    billing: false,
  });

  const tabs = [
    { id: 'profile' as Tab, label: 'Profile', icon: User },
    { id: 'organization' as Tab, label: 'Organization', icon: Building2 },
    { id: 'email-domain' as Tab, label: 'Email Domain', icon: Bell },
    { id: 'notifications' as Tab, label: 'Notifications', icon: Bell },
    { id: 'security' as Tab, label: 'Security', icon: Shield },
    { id: 'integrations' as Tab, label: 'Integrations', icon: Puzzle },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-3xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your account and organization preferences</p>
      </div>

      <div className="flex gap-5">
        {/* Sidebar nav */}
        <nav className="hidden sm:block w-40 flex-shrink-0">
          <ul className="space-y-0.5">
            {tabs.map(t => {
              const Icon = t.icon;
              return (
                <li key={t.id}>
                  <button
                    onClick={() => setTab(t.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                      tab === t.id
                        ? 'bg-card shadow-sm border border-border text-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    {t.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Content panel */}
        <div className="flex-1 card-elev p-6 sm:p-8">
          {tab === 'profile' && (
            <div className="space-y-5 max-w-sm">
              <div>
                <h2 className="display text-lg font-bold text-foreground mb-5">Profile</h2>
                <div className="w-12 h-12 rounded-full bg-anchor flex items-center justify-center mb-5">
                  <span className="text-anchor-foreground font-black text-lg">U</span>
                </div>
              </div>
              <div>
                <label className="label-caps text-muted-foreground block mb-2">Email address</label>
                <input
                  type="email"
                  defaultValue="user@savannahcloud.com"
                  disabled
                  className="w-full bg-muted/40 border border-border rounded-lg px-3 py-2 text-foreground text-sm opacity-60"
                />
                <p className="text-muted-foreground text-xs mt-1">Email address cannot be changed</p>
              </div>
              <div>
                <label className="label-caps text-muted-foreground block mb-2">Role</label>
                <input
                  type="text"
                  defaultValue="Admin"
                  disabled
                  className="w-full bg-muted/40 border border-border rounded-lg px-3 py-2 text-foreground text-sm opacity-60 capitalize"
                />
              </div>
            </div>
          )}

          {tab === 'organization' && (
            <div className="space-y-5 max-w-sm">
              <h2 className="display text-lg font-bold text-foreground mb-5">Organization</h2>
              <div>
                <label className="label-caps text-muted-foreground block mb-2">Organization name</label>
                <input
                  type="text"
                  defaultValue="Savannah Cloud"
                  className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
              <div>
                <label className="label-caps text-muted-foreground block mb-2">Slug</label>
                <div className="flex items-center rounded-lg border border-border overflow-hidden focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/40">
                  <span className="bg-muted px-3 py-2.5 text-sm text-muted-foreground border-r border-border flex-shrink-0">console.savannahcloud.com/</span>
                  <input
                    type="text"
                    defaultValue="savannah-cloud"
                    className="flex-1 bg-card text-foreground text-sm px-3 py-2.5 focus:outline-none"
                  />
                </div>
              </div>
              <button
                onClick={() => setSaving(true)}
                className="btn-pill-frost"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          )}

          {tab === 'email-domain' && (
            <div className="space-y-6 max-w-sm">
              <div>
                <h2 className="display text-lg font-bold text-foreground mb-5">Email Sender Domain</h2>
                <p className="text-muted-foreground text-sm mb-4">
                  Configure the domain used for sending emails from your organization. Each user will send emails from this domain.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Sender domain</label>
                  <input
                    type="text"
                    value={emailDomain}
                    onChange={e => setEmailDomain(e.target.value)}
                    placeholder="savannahcloud.com"
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                {emailDomain && !emailDomainVerified && (
                  <div className="card-soft p-4">
                    <p className="text-foreground text-sm font-semibold mb-2">Verify your domain</p>
                    <p className="text-muted-foreground text-xs mb-3">
                      Add the following TXT record to your domain's DNS configuration:
                    </p>
                    <code className="block bg-muted px-3 py-2 rounded text-xs font-mono mb-3">
                      savannah-verification=your-verification-token
                    </code>
                    <button
                      onClick={() => setVerifying(true)}
                      className="btn-pill-frost"
                    >
                      {verifying ? 'Verifying...' : 'Verify domain'}
                    </button>
                  </div>
                )}

                {emailDomainVerified && (
                  <div className="card-soft p-4 flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-success" />
                    <div>
                      <p className="text-foreground text-sm font-semibold">Domain verified</p>
                      <p className="text-muted-foreground text-xs">{emailDomain}</p>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => setSaving(true)}
                  className="btn-pill-frost"
                >
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-6 max-w-sm">
              <h2 className="display text-lg font-bold text-foreground mb-5">Notifications</h2>
              <div className="space-y-4">
                {[
                  { key: 'deploy_success', label: 'Deployment success' },
                  { key: 'deploy_fail', label: 'Deployment failure' },
                  { key: 'team_invite', label: 'Team invitations' },
                  { key: 'billing', label: 'Billing alerts' },
                ].map(({ key, label }) => (
                  <div key={key} className="flex items-center justify-between">
                    <span className="text-foreground text-sm">{label}</span>
                    <button
                      onClick={() => setNotifs(prev => ({ ...prev, [key]: !prev[key as keyof typeof prev] }))}
                      className={`w-11 h-6 rounded-full transition-colors ${
                        notifs[key as keyof typeof notifs] ? 'bg-primary' : 'bg-muted'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        notifs[key as keyof typeof notifs] ? 'translate-x-5' : 'translate-x-0.5'
                      }`} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-6 max-w-sm">
              <h2 className="display text-lg font-bold text-foreground mb-5">Security</h2>
              <div className="card-soft p-4">
                <p className="text-foreground text-sm font-semibold mb-2">Two-factor authentication</p>
                <p className="text-muted-foreground text-xs mb-3">
                  Add an extra layer of security to your account with 2FA.
                </p>
                <button className="btn-pill-frost">Enable 2FA</button>
              </div>
              <div className="card-soft p-4">
                <p className="text-foreground text-sm font-semibold mb-2">API Keys</p>
                <p className="text-muted-foreground text-xs mb-3">
                  Manage your API keys for programmatic access.
                </p>
                <button className="btn-pill-frost">Manage API Keys</button>
              </div>
            </div>
          )}

          {tab === 'integrations' && (
            <div className="space-y-6 max-w-sm">
              <h2 className="display text-lg font-bold text-foreground mb-5">Integrations</h2>
              <div className="card-soft p-4">
                <p className="text-foreground text-sm font-semibold mb-2">GitHub</p>
                <p className="text-muted-foreground text-xs mb-3">
                  Connect your GitHub account to deploy repositories.
                </p>
                <button className="btn-pill-frost">Connect GitHub</button>
              </div>
              <div className="card-soft p-4">
                <p className="text-foreground text-sm font-semibold mb-2">Slack</p>
                <p className="text-muted-foreground text-xs mb-3">
                  Get notifications in your Slack workspace.
                </p>
                <button className="btn-pill-frost">Connect Slack</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
