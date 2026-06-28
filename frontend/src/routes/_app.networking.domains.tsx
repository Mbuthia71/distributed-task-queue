import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Globe, Plus, Copy, Check, Server, ChevronRight, Trash2,
  ArrowRight, Search, Rocket, ExternalLink, AlertCircle, X,
} from "lucide-react";

type Tab = 'domains' | 'records' | 'nameservers';

type Nameserver = {
  host: string;
  ip: string;
  label: string;
};

type CustomDomain = {
  hostname: string;
  dns_delegated: boolean;
  status: 'verified' | 'pending' | 'failed';
  ssl_status: 'active' | 'pending' | 'none';
  created_at: string;
};

type DNSRecord = {
  name: string;
  type: string;
  ttl: number;
  contents: string[];
};

export const Route = createFileRoute("/_app/networking/domains")({ component: Domains });

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function NSCard({ ns }: { ns: Nameserver }) {
  return (
    <div className="card-soft p-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 bg-anchor rounded-lg flex items-center justify-center flex-shrink-0">
          <Server className="w-4 h-4 text-anchor-foreground" />
        </div>
        <div className="min-w-0">
          <p className="text-foreground font-bold text-sm">{ns.host}</p>
          <p className="text-muted-foreground text-xs font-mono">{ns.ip}</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <span className="chip-highlighter">{ns.label}</span>
        <CopyBtn text={ns.host} />
      </div>
    </div>
  );
}

function Domains() {
  const [tab, setTab] = useState<Tab>('domains');
  const [nameservers, setNameservers] = useState<Nameserver[]>([]);
  const [appIP, setAppIP] = useState('178.105.152.34');
  const [domains, setDomains] = useState<CustomDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Add domain form
  const [showAdd, setShowAdd] = useState(false);
  const [newHostname, setNewHostname] = useState('');
  const [newDelegated, setNewDelegated] = useState(false);
  const [adding, setAdding] = useState(false);

  // DNS records panel
  const [selectedDomain, setSelectedDomain] = useState<CustomDomain | null>(null);
  const [records, setRecords] = useState<DNSRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);

  // Add record form
  const [showAddRecord, setShowAddRecord] = useState(false);
  const [recName, setRecName] = useState('');
  const [recType, setRecType] = useState('A');
  const [recTTL, setRecTTL] = useState('300');
  const [recContent, setRecContent] = useState('');
  const [addingRecord, setAddingRecord] = useState(false);

  // Mock data - replace with actual API calls
  useEffect(() => {
    setNameservers([
      { host: 'ns1.savannahcloud.com', ip: '178.105.152.34', label: 'Primary' },
      { host: 'ns2.savannahcloud.com', ip: '178.105.152.35', label: 'Secondary' },
    ]);
    setDomains([]);
    setLoading(false);
  }, []);

  const filteredDomains = domains.filter(d =>
    d.hostname.toLowerCase().includes(search.toLowerCase())
  );

  const tabs = [
    { key: 'domains' as Tab, label: 'Domains' },
    { key: 'records' as Tab, label: selectedDomain ? `Records · ${selectedDomain.hostname}` : 'DNS Records' },
    { key: 'nameservers' as Tab, label: 'Nameservers' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="display text-3xl font-bold text-foreground">Domains</h1>
          <p className="text-muted-foreground text-sm mt-1">Custom domains, nameservers and DNS records</p>
        </div>
        {tab === 'domains' && (
          <button
            onClick={() => setShowAdd(true)}
            className="btn-pill-frost"
          >
            <Plus className="size-4" /> Add domain
          </button>
        )}
        {tab === 'records' && selectedDomain?.dns_delegated && (
          <button
            onClick={() => setShowAddRecord(true)}
            className="btn-pill-frost"
          >
            <Plus className="size-4" /> Add record
          </button>
        )}
      </div>

      {/* Nameserver quick strip */}
      {nameservers.length > 0 && (
        <div className="card-soft px-4 py-3 flex flex-wrap items-center gap-4">
          <span className="label-caps text-muted-foreground">Nameservers</span>
          {nameservers.map(ns => (
            <div key={ns.host} className="flex items-center gap-1.5">
              <span className="text-foreground text-sm font-mono font-semibold">{ns.host}</span>
              <CopyBtn text={ns.host} />
            </div>
          ))}
          <button
            onClick={() => setTab('nameservers')}
            className="ml-auto text-primary text-xs font-semibold flex items-center gap-1 hover:underline"
          >
            Setup guide <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-muted/60 p-1 rounded-xl w-fit">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              tab === t.key
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* DOMAINS TAB */}
      {tab === 'domains' && (
        <div className="space-y-4">
          {/* Callout */}
          <div className="card-elev p-4 flex items-start gap-3">
            <Globe className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-foreground font-semibold text-sm">Free subdomains included</p>
              <p className="text-muted-foreground text-sm mt-0.5">
                Every deployment gets a free <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">*.savannahcloud.com</code> subdomain.
                Add a custom domain below and point it to <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">{appIP}</code> or use our nameservers for full DNS control.
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search domains…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-card border border-border rounded-xl pl-9 pr-4 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div className="card-soft overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-muted-foreground text-sm">Loading…</div>
            ) : domains.length === 0 ? (
              <div className="p-10 text-center">
                <Globe className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                <p className="text-foreground font-semibold mb-1">No custom domains yet</p>
                <p className="text-muted-foreground text-sm">Add your first domain to get started.</p>
              </div>
            ) : (
              <div className="divide-y divide-border/6">
                {filteredDomains.map(domain => (
                  <div key={domain.hostname} className="px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors">
                    <div className="flex items-center gap-3">
                      <Globe className="w-4 h-4 text-muted-foreground" />
                      <div>
                        <p className="text-foreground font-semibold text-sm">{domain.hostname}</p>
                        <p className="text-muted-foreground text-xs">Delegated: {domain.dns_delegated ? 'Yes' : 'No'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold px-2 py-1 rounded ${
                        domain.status === 'verified' ? 'bg-success-soft text-success-foreground' :
                        domain.status === 'pending' ? 'bg-warning-soft text-warning-foreground' :
                        'bg-danger-soft text-danger-foreground'
                      }`}>
                        {domain.status}
                      </span>
                      <button
                        onClick={() => loadRecords(domain)}
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* RECORDS TAB */}
      {tab === 'records' && (
        <div className="space-y-4">
          {!selectedDomain ? (
            <div className="card-soft p-10 text-center">
              <AlertCircle className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-foreground font-semibold mb-1">No domain selected</p>
              <p className="text-muted-foreground text-sm">Select a domain from the Domains tab to manage its DNS records.</p>
            </div>
          ) : (
            <>
              <div className="card-elev p-4 flex items-center justify-between">
                <div>
                  <p className="text-foreground font-semibold">{selectedDomain.hostname}</p>
                  <p className="text-muted-foreground text-xs">DNS Records</p>
                </div>
                {selectedDomain.dns_delegated && (
                  <button
                    onClick={() => setShowAddRecord(true)}
                    className="btn-pill-frost"
                  >
                    <Plus className="size-4" /> Add record
                  </button>
                )}
              </div>

              {!selectedDomain.dns_delegated && (
                <div className="card-elev p-4 flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-warning mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-foreground font-semibold text-sm">DNS not delegated</p>
                    <p className="text-muted-foreground text-sm mt-0.5">
                      This domain is not using Savannah Cloud nameservers. Switch to our nameservers to manage DNS records here.
                    </p>
                  </div>
                </div>
              )}

              <div className="card-soft overflow-hidden">
                {recordsLoading ? (
                  <div className="p-10 text-center text-muted-foreground text-sm">Loading records…</div>
                ) : records.length === 0 ? (
                  <div className="p-10 text-center">
                    <Database className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-foreground font-semibold mb-1">No DNS records</p>
                    <p className="text-muted-foreground text-sm">Add your first DNS record.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/6">
                    {records.map((record, i) => (
                      <div key={i} className="px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors">
                        <div className="flex items-center gap-4">
                          <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-1 rounded">{record.type}</span>
                          <div>
                            <p className="text-foreground font-semibold text-sm">{record.name}</p>
                            <p className="text-muted-foreground text-xs font-mono">{record.contents.join(', ')}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground text-xs">TTL: {record.ttl}s</span>
                          <button
                            onClick={() => {/* Delete record */}}
                            className="p-1.5 rounded-md hover:bg-danger-soft text-muted-foreground hover:text-danger transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* NAMESERVERS TAB */}
      {tab === 'nameservers' && (
        <div className="space-y-4">
          <div className="card-elev p-6">
            <h2 className="display text-xl font-bold text-foreground mb-4">Your Nameservers</h2>
            <p className="text-muted-foreground text-sm mb-6">
              Point your domain's nameservers to these addresses for full DNS management through Savannah Cloud.
            </p>
            <div className="grid gap-3">
              {nameservers.map(ns => <NSCard key={ns.host} ns={ns} />)}
            </div>
          </div>

          <div className="card-soft p-6">
            <h3 className="display text-lg font-bold text-foreground mb-3">Setup Instructions</h3>
            <ol className="space-y-3 text-sm text-muted-foreground">
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
                <span>Go to your domain registrar's DNS settings</span>
              </li>
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
                <span>Replace the existing nameservers with the ones above</span>
              </li>
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
                <span>Wait for DNS propagation (can take up to 48 hours)</span>
              </li>
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">4</span>
                <span>Your domain will automatically be verified once DNS propagates</span>
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* ADD DOMAIN MODAL */}
      <AnimatePresence>
        {showAdd && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowAdd(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="card-elev w-full max-w-md p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="display text-xl font-bold text-foreground">Add Domain</h2>
                <button onClick={() => setShowAdd(false)} className="p-1 rounded-md hover:bg-muted">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={e => { e.preventDefault(); setShowAdd(false); }} className="space-y-4">
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Domain</label>
                  <input
                    type="text"
                    value={newHostname}
                    onChange={e => setNewHostname(e.target.value)}
                    placeholder="example.com"
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newDelegated}
                    onChange={e => setNewDelegated(e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-sm text-foreground">Use Savannah Cloud nameservers</span>
                </label>
                <button
                  type="submit"
                  disabled={adding}
                  className="w-full btn-pill-frost"
                >
                  {adding ? 'Adding...' : 'Add Domain'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ADD DNS RECORD MODAL */}
      <AnimatePresence>
        {showAddRecord && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowAddRecord(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="card-elev w-full max-w-md p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="display text-xl font-bold text-foreground">Add DNS Record</h2>
                <button onClick={() => setShowAddRecord(false)} className="p-1 rounded-md hover:bg-muted">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={e => { e.preventDefault(); setShowAddRecord(false); }} className="space-y-4">
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Name</label>
                  <input
                    type="text"
                    value={recName}
                    onChange={e => setRecName(e.target.value)}
                    placeholder="@ or subdomain"
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Type</label>
                  <select
                    value={recType}
                    onChange={e => setRecType(e.target.value)}
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    <option value="A">A</option>
                    <option value="AAAA">AAAA</option>
                    <option value="CNAME">CNAME</option>
                    <option value="MX">MX</option>
                    <option value="TXT">TXT</option>
                    <option value="NS">NS</option>
                  </select>
                </div>
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">TTL</label>
                  <input
                    type="text"
                    value={recTTL}
                    onChange={e => setRecTTL(e.target.value)}
                    placeholder="300"
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Value</label>
                  <textarea
                    value={recContent}
                    onChange={e => setRecContent(e.target.value)}
                    placeholder="IP address or hostname"
                    rows={3}
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingRecord}
                  className="w-full btn-pill-frost"
                >
                  {addingRecord ? 'Adding...' : 'Add Record'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  function loadRecords(domain: CustomDomain) {
    setSelectedDomain(domain);
    setTab('records');
    // Load DNS records - implement API call
  }
}
