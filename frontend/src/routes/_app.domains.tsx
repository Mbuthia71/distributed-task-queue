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
} from "lucide-react";
import { SectionLabel } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { domains as mockDomains } from "@/lib/api";
import { listDomains, addDomain, verifyDomain } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { NAMESERVERS } from "@/lib/config";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_app/domains")({
  head: () => ({
    meta: [
      { title: "Domains & Nameservers · Savannah Cloud" },
      {
        name: "description",
        content:
          "Point your domain to Savannah Cloud nameservers, verify DNS and manage SSL for every project.",
      },
      { property: "og:title", content: "Domains & Nameservers · Savannah Cloud" },
      {
        property: "og:description",
        content: "Delegate your domain to ns1/ns2.savannahcloud.com and manage DNS and SSL.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DomainsPage,
});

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
  const [domains, setDomains] = useState(fetchedDomains);
  const [adding, setAdding] = useState(false);
  const [newDomain, setNewDomain] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setDomains(fetchedDomains), [fetchedDomains]);

  async function handleAdd() {
    if (!newDomain.trim()) return;
    setBusy(true);
    try {
      const d = await addDomain(newDomain.trim());
      setDomains((prev) => [d, ...prev]);
      setNewDomain("");
      setAdding(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(id: string) {
    await verifyDomain(id).catch(() => undefined);
    refetch();
  }

  return (
    <div>
      <PageHeader
        title="Domains"
        description="Delegate domains to Savannah Cloud nameservers, then manage DNS and SSL."
        actions={
          <button onClick={() => setAdding(true)} className="neu-pressable inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground">
            <Plus className="size-4" /> Add domain
          </button>
        }
      />

      {adding && (
        <div className="neu-raised mb-6 flex items-center gap-3 p-5">
          <input
            autoFocus
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="yourdomain.com"
            className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <button disabled={busy} onClick={handleAdd} className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
            {busy ? "Adding…" : "Add"}
          </button>
          <button onClick={() => setAdding(false)} className="text-xs font-medium text-muted-foreground hover:text-foreground">Cancel</button>
        </div>
      )}

      {/* Nameserver delegation */}
      <div className="mb-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="card-anchor p-7">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-2xl bg-white/10">
              <ServerCog className="size-5" />
            </div>
            <div>
              <div className="label-eyebrow text-anchor-foreground/60">Delegation</div>
              <div className="display text-2xl">Our nameservers</div>
            </div>
          </div>
          <p className="mt-4 text-sm text-anchor-foreground/70">
            Point your domain at both nameservers below. Once delegated, Savannah Cloud manages DNS
            records, SSL and edge routing for you.
          </p>
          <div className="mt-5 space-y-3">
            {NAMESERVERS.map((ns) => (
              <div
                key={ns}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 backdrop-blur"
              >
                <code className="num truncate text-sm">{ns}</code>
                <button
                  type="button"
                  onClick={() => void navigator.clipboard?.writeText(ns)}
                  aria-label={`Copy ${ns}`}
                  className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/10 hover:bg-white/20"
                >
                  <Copy className="size-3.5" />
                </button>
              </div>
            ))}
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
                  <div className="text-sm font-medium text-foreground">{s.title}</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {NAMESERVERS.map((ns) => (
              <CopyField key={ns} value={ns} />
            ))}
          </div>
        </div>
      </div>

      <div className="neu-raised overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5">
          <SectionLabel>Connected domains</SectionLabel>
          <span className="text-xs text-muted-foreground">{domains.length} total</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-medium">Domain</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Nameservers</th>
                <th className="px-6 py-3 font-medium">SSL</th>
                <th className="px-6 py-3 font-medium">Project</th>
                <th className="px-6 py-3 font-medium">Added</th>
                <th className="px-6 py-3 text-right font-medium" />
              </tr>
            </thead>
            <tbody>
              {domains.map((d) => (
                <tr key={d.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                  <td className="px-6 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="neu-soft grid size-9 shrink-0 place-items-center rounded-2xl text-primary">
                        <Globe className="size-4" />
                      </div>
                      <div className="truncate font-medium text-foreground">{d.domain}</div>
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
                      <span className="num text-[10px] text-muted-foreground">{NAMESERVERS[0]}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1.5 text-xs">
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
                        onClick={() => handleVerify(d.id)}
                        className="neu-soft neu-pressable rounded-xl px-3 py-1.5 text-xs font-medium text-foreground"
                      >
                        Verify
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
    </div>
  );
}
