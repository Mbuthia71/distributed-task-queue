import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Check,
  Copy,
  Globe,
  MoreHorizontal,
  Plus,
  ServerCog,
  ShieldCheck,
  Trash2,
  Edit,
  ExternalLink,
  RefreshCw,
  Lock,
  Unlock,
  AlertTriangle,
} from "lucide-react";
import { SectionLabel } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { domains as mockDomains } from "@/lib/api";
import { listDomains, addDomain, verifyDomain, getNameservers, listDNSAPIKeys, createDNSAPIKey, deleteDNSAPIKey, type DNSAPIKey as DNSAPIKeyType } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_app/domains")({
  head: () => ({
    meta: [
      { title: "Domains & DNS · Savannah Cloud" },
      {
        name: "description",
        content:
          "Manage custom domains, configure DNS records, and handle SSL certificates for your deployments.",
      },
      { property: "og:title", content: "Domains & DNS · Savannah Cloud" },
      {
        property: "og:description",
        content: "Connect custom domains, manage DNS records, and configure SSL certificates.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DomainsPage,
});

interface DNSRecord {
  id: string;
  type: "A" | "AAAA" | "CNAME" | "MX" | "TXT" | "SRV" | "NS";
  name: string;
  value: string;
  ttl: number;
  proxy: boolean;
}

interface Subdomain {
  id: string;
  name: string;
  deploymentId: string;
  status: "active" | "pending" | "error";
  sslStatus: "issued" | "pending" | "failed";
}

function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="neu-inset grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
      <code className="num truncate text-sm text-foreground">{value}</code>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
        aria-label={`Copy ${value}`}
        className="neu-soft neu-pressable grid size-8 shrink-0 place-items-center rounded-xl text-muted-foreground hover:text-foreground"
      >
        {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  );
}

const steps = [
  {
    title: "Add your domain",
    body: "Register the apex domain here so we can provision a DNS zone and SSL certificate for it.",
  },
  {
    title: "Update nameservers at your registrar",
    body: "In your registrar's dashboard replace the existing nameservers with the two Savannah Cloud nameservers.",
  },
  {
    title: "Wait for delegation",
    body: "Propagation usually completes in 15 minutes and can take up to 24 hours. We verify automatically.",
  },
  {
    title: "SSL is issued",
    body: "Once delegation is verified we issue and auto-renew a certificate covering the apex and www.",
  },
];

function DomainsPage() {
  const { data: fetchedDomains, refetch } = useApiData(listDomains, mockDomains, []);
  const { data: nameserverData } = useApiData(getNameservers, { nameservers: [], app_ip: "" }, []);
  const [domains, setDomains] = useState(fetchedDomains);
  const [adding, setAdding] = useState(false);
  const [newDomain, setNewDomain] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "dns" | "subdomains" | "api">("overview");
  const [notice, setNotice] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  useEffect(() => setDomains(fetchedDomains), [fetchedDomains]);

  async function handleAdd() {
    if (!newDomain.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const d = await addDomain(newDomain.trim());
      setDomains((prev) => [d, ...prev]);
      setNewDomain("");
      setAdding(false);
      if (d.warning) {
        setNotice(d.warning + (d.expectedNameservers?.length ? ` (${d.expectedNameservers.join(", ")})` : ""));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(id: string) {
    setVerifyingId(id);
    setNotice(null);
    try {
      const result = await verifyDomain(id).catch(() => undefined);
      if (result && result.ok === false) {
        setNotice(
          result.expectedNameservers?.length
            ? `Nameservers still don't match. Point this domain at ${result.expectedNameservers.join(", ")} and try again.`
            : "Nameservers still don't match Savannah Cloud's. Double-check your registrar settings and try again."
        );
      }
      await refetch();
    } finally {
      setVerifyingId(null);
    }
  }

  const selectedDomainData = domains.find((d) => d.id === selectedDomain);

  return (
    <div>
      <PageHeader
        title="Domains"
        description="Connect custom domains, manage DNS records, and configure SSL certificates."
        actions={
          <button onClick={() => setAdding(true)} className="neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            <Plus className="size-4" /> Add Domain
          </button>
        }
      />

      {adding && (
        <div className="neu-raised mb-6 flex flex-col gap-3 p-5">
          <div className="flex items-center gap-3">
            <input
              autoFocus
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              placeholder="yourdomain.com"
              className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium outline-none focus:border-primary"
            />
            <button disabled={busy} onClick={handleAdd} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              {busy ? "Adding…" : "Add"}
            </button>
            <button onClick={() => { setAdding(false); setNotice(null); }} className="text-xs font-semibold text-muted-foreground hover:text-foreground">Cancel</button>
          </div>
        </div>
      )}

      {notice && (
        <div className="neu-raised mb-6 flex items-center gap-2 rounded-xl bg-warning/10 p-3 text-xs text-warning">
          <AlertTriangle className="size-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* Domain List */}
      <div className="neu-raised overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5">
          <SectionLabel>Connected Domains</SectionLabel>
          <span className="text-xs text-muted-foreground">{domains.length} total</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-semibold">Domain</th>
                <th className="px-6 py-3 font-semibold">Status</th>
                <th className="px-6 py-3 font-semibold">Nameservers</th>
                <th className="px-6 py-3 font-semibold">SSL</th>
                <th className="px-6 py-3 font-semibold">Project</th>
                <th className="px-6 py-3 font-semibold">Added</th>
                <th className="px-6 py-3 text-right font-semibold" />
              </tr>
            </thead>
            <tbody>
              {domains.map((d) => (
                <tr
                  key={d.id}
                  className={`border-b border-border/60 last:border-0 cursor-pointer transition-colors ${selectedDomain === d.id ? "bg-primary/10" : "hover:bg-muted/40"}`}
                  onClick={() => setSelectedDomain(d.id)}
                >
                  <td className="px-6 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="neu-soft grid size-9 shrink-0 place-items-center rounded-2xl text-primary">
                        <Globe className="size-4" />
                      </div>
                      <div className="truncate font-semibold text-foreground">{d.domain}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <StatusPill
                      status={d.status}
                      tone={d.status === "Active" ? "success" : d.status === "Error" ? "danger" : "warning"}
                    />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      <StatusPill
                        status={d.dnsStatus === "Verified" ? "Delegated" : d.dnsStatus}
                        tone={
                          d.dnsStatus === "Verified"
                            ? "success"
                            : d.dnsStatus === "Misconfigured"
                              ? "danger"
                              : "warning"
                        }
                      />
                      <span className="num text-[10px] text-muted-foreground">
                        {nameserverData.nameservers.map((n) => n.host).join(", ") || "—"}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <ShieldCheck
                        className={`size-3.5 ${d.sslStatus === "Issued" ? "text-success" : d.sslStatus === "Failed" ? "text-danger" : "text-warning"}`}
                      />
                      <span className="text-muted-foreground">{d.sslStatus}</span>
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{d.linkedProject}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{formatDate(d.addedAt)}</td>
                  <td className="px-6 py-4 text-right">
                    {d.status !== "Active" ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleVerify(d.id);
                        }}
                        disabled={verifyingId === d.id}
                        className="neu-soft neu-pressable rounded-xl px-3 py-1.5 text-xs font-semibold text-foreground disabled:opacity-50"
                      >
                        {verifyingId === d.id ? "Checking…" : "Verify"}
                      </button>
                    ) : (
                      <button
                        aria-label="Domain actions"
                        className="neu-soft neu-pressable grid size-8 place-items-center rounded-xl text-muted-foreground"
                      >
                        <MoreHorizontal className="size-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Domain Detail Panel */}
      {selectedDomain && selectedDomainData && (
        <div className="mt-6 neu-raised overflow-hidden">
          <div className="border-b border-border/50">
            <div className="flex items-center gap-6 px-6">
              {["overview", "dns", "subdomains", "api"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab as any)}
                  className={`py-4 text-sm font-semibold capitalize transition-colors ${
                    activeTab === tab
                      ? "border-b-2 border-primary text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab === "api" ? "API Keys" : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6">
            {activeTab === "overview" && (
              <DomainOverview
                domain={selectedDomainData}
                nameservers={nameserverData.nameservers.map((n) => n.host)}
                onVerify={() => handleVerify(selectedDomainData.id)}
                verifying={verifyingId === selectedDomainData.id}
              />
            )}
            {activeTab === "dns" && <DNSRecords domain={selectedDomainData} />}
            {activeTab === "subdomains" && <Subdomains domain={selectedDomainData} />}
            {activeTab === "api" && <DNSAPIKeys domain={selectedDomainData} />}
          </div>
        </div>
      )}

      {/* Nameserver Info */}
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="card-anchor p-7">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-2xl bg-white/10">
              <ServerCog className="size-5" />
            </div>
            <div>
              <div className="label-eyebrow text-anchor-foreground/60">Delegation</div>
              <div className="display text-2xl font-bold">Our nameservers</div>
            </div>
          </div>
          <p className="mt-4 text-sm text-anchor-foreground/70">
            Point your domain at both nameservers below. Once delegated, Savannah Cloud manages DNS
            records, SSL and edge routing for you.
          </p>
          <div className="mt-5 space-y-3">
            {nameserverData.nameservers.length > 0 ? nameserverData.nameservers.map((ns) => (
              <div
                key={ns.host}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 backdrop-blur"
              >
                <div className="min-w-0">
                  <code className="num block truncate text-sm font-medium">{ns.host}</code>
                  <span className="num block truncate text-[10px] text-white/50">{ns.ip} · {ns.label}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void navigator.clipboard?.writeText(ns.host)}
                  aria-label={`Copy ${ns.host}`}
                  className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/10 hover:bg-white/20"
                >
                  <Copy className="size-3.5" />
                </button>
              </div>
            )) : (
              <div className="text-sm text-anchor-foreground/70">Loading nameservers…</div>
            )}
          </div>
          <div className="mt-5 text-[11px] text-anchor-foreground/50">
            Keep both nameservers in place — removing one breaks resolution redundancy.
          </div>
        </div>

        <div className="neu-raised p-7">
          <SectionLabel>How to point your domain</SectionLabel>
          <ol className="mt-4 space-y-4">
            {steps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
                <span className="neu-soft num grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold text-foreground">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground">{s.title}</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {nameserverData.nameservers.length > 0 ? nameserverData.nameservers.map((ns) => (
              <CopyField key={ns.host} value={ns.host} />
            )) : (
              <div className="text-sm text-muted-foreground">Loading nameservers…</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DomainOverview({
  domain,
  nameservers,
  onVerify,
  verifying,
}: {
  domain: any;
  nameservers: string[];
  onVerify: () => void;
  verifying: boolean;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-foreground">{domain.domain}</h3>
          <p className="text-sm text-muted-foreground">Domain overview and configuration</p>
        </div>
        <button
          onClick={onVerify}
          disabled={verifying}
          className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-50"
        >
          <RefreshCw className={`size-4 ${verifying ? "animate-spin" : ""}`} /> {verifying ? "Checking…" : "Verify DNS"}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="neu-soft rounded-xl p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Globe className="size-4" />
            Status
          </div>
          <div className="mt-2 text-lg font-bold text-foreground">{domain.status}</div>
        </div>
        <div className="neu-soft rounded-xl p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="size-4" />
            SSL
          </div>
          <div className="mt-2 text-lg font-bold text-foreground">{domain.sslStatus}</div>
        </div>
        <div className="neu-soft rounded-xl p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ServerCog className="size-4" />
            DNS
          </div>
          <div className="mt-2 text-lg font-bold text-foreground">{domain.dnsStatus}</div>
        </div>
      </div>

      <div className="neu-soft rounded-xl p-4">
        <h4 className="mb-3 text-sm font-semibold text-foreground">Nameservers</h4>
        <div className="space-y-2">
          {nameservers.length > 0 ? nameservers.map((ns) => (
            <div key={ns} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
              <code className="text-sm font-medium text-foreground">{ns}</code>
              <CopyField value={ns} />
            </div>
          )) : (
            <div className="text-sm text-muted-foreground">Loading nameservers…</div>
          )}
        </div>
      </div>
    </div>
  );
}

function DNSRecords({ domain }: { domain: any }) {
  const [records, setRecords] = useState<DNSRecord[]>([
    { id: "1", type: "A", name: "@", value: "178.105.152.34", ttl: 3600, proxy: true },
    { id: "2", type: "CNAME", name: "www", value: domain.domain, ttl: 3600, proxy: true },
    { id: "3", type: "TXT", name: "@", value: "v=spf1 include:_spf.google.com ~all", ttl: 3600, proxy: false },
  ]);
  const [adding, setAdding] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-foreground">DNS Records</h3>
          <p className="text-sm text-muted-foreground">Manage DNS records for {domain.domain}</p>
        </div>
        <button onClick={() => setAdding(true)} className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110">
          <Plus className="size-4" /> Add Record
        </button>
      </div>

      {adding && (
        <div className="neu-raised p-4">
          <div className="grid gap-4 md:grid-cols-5">
            <select className="neu-inset h-10 w-full px-3 text-sm font-medium text-foreground focus:outline-none">
              <option value="A">A</option>
              <option value="AAAA">AAAA</option>
              <option value="CNAME">CNAME</option>
              <option value="MX">MX</option>
              <option value="TXT">TXT</option>
              <option value="SRV">SRV</option>
              <option value="NS">NS</option>
            </select>
            <input type="text" placeholder="Name" className="neu-inset h-10 w-full px-3 text-sm font-medium text-foreground focus:outline-none" />
            <input type="text" placeholder="Value" className="neu-inset h-10 w-full px-3 text-sm font-medium text-foreground focus:outline-none" />
            <input type="number" placeholder="TTL" defaultValue={3600} className="neu-inset h-10 w-full px-3 text-sm font-medium text-foreground focus:outline-none" />
            <div className="flex gap-2">
              <button className="flex-1 rounded-full bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Add</button>
              <button onClick={() => setAdding(false)} className="rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground">Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="neu-raised overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-3 font-semibold">Type</th>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Value</th>
              <th className="px-4 py-3 font-semibold">TTL</th>
              <th className="px-4 py-3 font-semibold">Proxy</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.id} className="border-b border-border/60 last:border-0">
                <td className="px-4 py-3">
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                    {record.type}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-foreground">{record.name}</td>
                <td className="px-4 py-3">
                  <code className="rounded bg-muted/50 px-2 py-1 text-xs text-foreground">{record.value}</code>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{record.ttl}s</td>
                <td className="px-4 py-3">
                  {record.proxy ? (
                    <Lock className="size-4 text-success" />
                  ) : (
                    <Unlock className="size-4 text-muted-foreground" />
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <button className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Edit className="size-4" />
                    </button>
                    <button className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Subdomains({ domain }: { domain: any }) {
  const [subdomains, setSubdomains] = useState<Subdomain[]>([
    { id: "1", name: "app", deploymentId: "dep-123", status: "active", sslStatus: "issued" },
    { id: "2", name: "api", deploymentId: "dep-456", status: "pending", sslStatus: "pending" },
  ]);
  const [adding, setAdding] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-foreground">Subdomains</h3>
          <p className="text-sm text-muted-foreground">Configure subdomains for {domain.domain}</p>
        </div>
        <button onClick={() => setAdding(true)} className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110">
          <Plus className="size-4" /> Add Subdomain
        </button>
      </div>

      {adding && (
        <div className="neu-raised p-4">
          <div className="grid gap-4 md:grid-cols-3">
            <input type="text" placeholder="Subdomain (e.g., app)" className="neu-inset h-10 w-full px-3 text-sm font-medium text-foreground focus:outline-none" />
            <select className="neu-inset h-10 w-full px-3 text-sm font-medium text-foreground focus:outline-none">
              <option value="">Select deployment</option>
              <option value="dep-123">banking-frontend</option>
              <option value="dep-456">mpesa-bridge</option>
            </select>
            <div className="flex gap-2">
              <button className="flex-1 rounded-full bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Add</button>
              <button onClick={() => setAdding(false)} className="rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground">Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {subdomains.map((sub) => (
          <div key={sub.id} className="neu-soft rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="neu-soft grid size-10 place-items-center rounded-xl text-primary">
                  <Globe className="size-5" />
                </div>
                <div>
                  <div className="font-semibold text-foreground">{sub.name}.{domain.domain}</div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <StatusPill status={sub.status} tone={sub.status === "active" ? "success" : "warning"} />
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <ShieldCheck className={`size-3 ${sub.sslStatus === "issued" ? "text-success" : "text-warning"}`} />
                      {sub.sslStatus}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <a href={`https://${sub.name}.${domain.domain}`} target="_blank" rel="noreferrer" className="neu-soft neu-pressable grid size-8 place-items-center rounded-full text-muted-foreground hover:text-foreground">
                  <ExternalLink className="size-4" />
                </a>
                <button className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                  <Edit className="size-4" />
                </button>
                <button className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger">
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DNSAPIKeys({ domain }: { domain: any }) {
  const { data: keys, refetch } = useApiData(listDNSAPIKeys, [], []);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>(["records:read", "records:write"]);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleCreate() {
    setBusy(true);
    try {
      const res = await createDNSAPIKey(domain.domain, name, scopes);
      setNewToken(res.token);
      setName("");
      refetch();
    } catch (e: any) {
      alert(e?.message || "Failed to create key");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this DNS API key?")) return;
    try {
      await deleteDNSAPIKey(id);
      refetch();
    } catch (e: any) {
      alert(e?.message || "Failed to delete key");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-foreground">DNS API Keys</h3>
        <p className="text-sm text-muted-foreground">Generate scoped keys to let third-party services manage records for {domain.domain}.</p>
      </div>

      {newToken && (
        <div className="rounded-lg border border-success/30 bg-success-soft p-4">
          <div className="text-sm font-medium text-success">DNS API key created</div>
          <p className="mt-1 text-xs text-muted-foreground">Copy it now — it won’t be shown again.</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="neu-inset flex-1 truncate rounded-md px-3 py-2 text-xs">{newToken}</code>
            <button onClick={() => { void navigator.clipboard?.writeText(newToken); }} className="neu-soft rounded-md px-3 py-2 text-xs hover:bg-muted">Copy</button>
          </div>
        </div>
      )}

      <div className="neu-raised p-4">
        <div className="grid gap-4 md:grid-cols-3">
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name" className="neu-inset h-10 w-full px-3 text-sm" />
          <select multiple value={scopes} onChange={(e) => setScopes(Array.from(e.target.selectedOptions, o => o.value))} className="neu-inset h-10 w-full px-3 text-sm">
            <option value="records:read">records:read</option>
            <option value="records:write">records:write</option>
            <option value="zones:read">zones:read</option>
          </select>
          <button onClick={handleCreate} disabled={!name.trim() || busy} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50 hover:brightness-110">
            {busy ? "Creating…" : "Generate Key"}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {keys.map((k: DNSAPIKeyType) => (
          <div key={k.id} className="neu-soft rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-foreground">{k.name}</div>
                <div className="text-xs text-muted-foreground">{k.zone} · {k.prefix}… · {k.scopes.join(", ")}</div>
              </div>
              <button onClick={() => handleDelete(k.id)} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger">
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
