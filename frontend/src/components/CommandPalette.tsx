import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { Search, CornerDownLeft, ArrowUp, ArrowDown, Command as CmdIcon } from "lucide-react";

export type PaletteEntry = {
  to: string;
  label: string;
  group: string;
  hint?: string;
  keywords?: string;
};

export const PALETTE_ENTRIES: PaletteEntry[] = [
  { to: "/", label: "Overview", group: "Workspace", hint: "Cross-department summary" },
  { to: "/billing", label: "Billing", group: "Workspace" },
  { to: "/settings", label: "Settings", group: "Workspace" },

  { to: "/compute", label: "Compute · Home", group: "Compute" },
  { to: "/compute/applications", label: "Applications", group: "Compute" },
  { to: "/compute/functions", label: "Functions", group: "Compute" },
  { to: "/compute/containers", label: "Containers", group: "Compute" },
  { to: "/compute/workers", label: "Workers", group: "Compute" },
  { to: "/compute/schedules", label: "Schedules", group: "Compute" },
  { to: "/compute/deployments", label: "Deployments", group: "Compute", keywords: "deploy build ci" },

  { to: "/networking", label: "Networking · Home", group: "Networking" },
  { to: "/networking/domains", label: "Domains", group: "Networking" },
  { to: "/networking/dns", label: "DNS", group: "Networking", keywords: "zones records nameservers" },
  { to: "/networking/load-balancers", label: "Load Balancers", group: "Networking" },
  { to: "/networking/api-gateway", label: "API Gateway", group: "Networking" },
  { to: "/networking/tunnels", label: "Tunnels", group: "Networking" },

  { to: "/security", label: "Security · Home", group: "Security" },
  { to: "/security/firewall", label: "Firewall", group: "Security" },
  { to: "/security/ssl", label: "SSL / TLS", group: "Security" },
  { to: "/security/ddos", label: "DDoS", group: "Security" },
  { to: "/security/rate-limits", label: "Rate Limits", group: "Security" },
  { to: "/security/bots", label: "Bot Protection", group: "Security" },
  { to: "/security/threats", label: "Threat Center", group: "Security", keywords: "incidents siem" },

  { to: "/storage", label: "Storage · Home", group: "Storage" },
  { to: "/storage/databases", label: "Databases", group: "Storage" },
  { to: "/storage/buckets", label: "Object Storage", group: "Storage", keywords: "buckets s3" },
  { to: "/storage/kv", label: "KV Store", group: "Storage" },
  { to: "/storage/backups", label: "Backups", group: "Storage" },

  { to: "/observability", label: "Observability · Home", group: "Observability" },
  { to: "/observability/metrics", label: "Metrics", group: "Observability" },
  { to: "/observability/logs", label: "Logs", group: "Observability" },
  { to: "/observability/traces", label: "Traces", group: "Observability" },
  { to: "/observability/alerts", label: "Alerts", group: "Observability" },
  { to: "/observability/incidents", label: "Incidents", group: "Observability" },
  { to: "/observability/status", label: "Status Pages", group: "Observability" },

  { to: "/ai", label: "AI · Home", group: "AI" },
  { to: "/ai/models", label: "Models", group: "AI" },
  { to: "/ai/gateway", label: "AI Gateway", group: "AI" },
  { to: "/ai/agents", label: "Agents", group: "AI" },
  { to: "/ai/vector-store", label: "Vector Store", group: "AI" },
  { to: "/ai/inference-logs", label: "Inference Logs", group: "AI" },

  { to: "/developer", label: "Developer · Home", group: "Developer" },
  { to: "/developer/pipelines", label: "Pipelines", group: "Developer" },
  { to: "/developer/workflows", label: "Workflows", group: "Developer" },
  { to: "/developer/api-keys", label: "API Keys", group: "Developer", keywords: "tokens secrets" },
  { to: "/developer/webhooks", label: "Webhooks", group: "Developer" },
  { to: "/developer/cli", label: "CLI", group: "Developer" },
  { to: "/developer/sdks", label: "SDKs", group: "Developer" },
  { to: "/developer/mcp", label: "MCP Servers", group: "Developer" },

  { to: "/organization", label: "Organization · Home", group: "Organization" },
  { to: "/organization/members", label: "Members", group: "Organization" },
  { to: "/organization/teams", label: "Teams", group: "Organization" },
  { to: "/organization/permissions", label: "Permissions", group: "Organization" },
  { to: "/organization/audit", label: "Audit Logs", group: "Organization" },
  { to: "/organization/sso", label: "SSO", group: "Organization" },
];

function fuzzyScore(entry: PaletteEntry, q: string): number {
  if (!q) return 1;
  const hay = `${entry.label} ${entry.group} ${entry.keywords ?? ""}`.toLowerCase();
  const needle = q.toLowerCase().trim();
  if (hay.includes(needle)) return 100 - hay.indexOf(needle);
  // subsequence
  let i = 0;
  for (const c of hay) {
    if (c === needle[i]) i++;
    if (i === needle.length) return 10;
  }
  return 0;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    return PALETTE_ENTRIES.map((e) => ({ e, s: fuzzyScore(e, q) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 30)
      .map((r) => r.e);
  }, [q]);

  useEffect(() => setCursor(0), [q]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setCursor((c) => Math.min(results.length - 1, c + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setCursor((c) => Math.max(0, c - 1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        const pick = results[cursor];
        if (pick) {
          navigate({ to: pick.to });
          onClose();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, cursor, results, navigate, onClose]);

  // group results
  const grouped = useMemo(() => {
    const m = new Map<string, PaletteEntry[]>();
    for (const e of results) {
      const arr = m.get(e.group) ?? [];
      arr.push(e);
      m.set(e.group, arr);
    }
    return Array.from(m.entries());
  }, [results]);

  let runningIndex = -1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[200] grid place-items-start justify-center bg-anchor/40 px-4 pt-[12vh] backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: -8, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -8, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-border px-5">
              <Search className="size-4 text-muted-foreground" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Jump to DNS, Threat Center, API Keys, Incidents…"
                className="h-14 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              <kbd className="hidden items-center gap-1 rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground sm:inline-flex">
                Esc
              </kbd>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {grouped.length === 0 && (
                <div className="px-4 py-12 text-center text-sm text-muted-foreground">
                  No matches. Try “dns”, “threats”, “api keys”…
                </div>
              )}
              {grouped.map(([group, items]) => (
                <div key={group} className="mb-1">
                  <div className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {group}
                  </div>
                  {items.map((it) => {
                    runningIndex++;
                    const active = runningIndex === cursor;
                    return (
                      <button
                        key={it.to}
                        onClick={() => {
                          navigate({ to: it.to });
                          onClose();
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                          active ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <span className="font-medium">{it.label}</span>
                          {it.hint && (
                            <span
                              className={`text-xs ${
                                active ? "text-primary-foreground/70" : "text-muted-foreground"
                              }`}
                            >
                              · {it.hint}
                            </span>
                          )}
                        </span>
                        <span
                          className={`font-mono text-[10px] ${
                            active ? "text-primary-foreground/70" : "text-muted-foreground"
                          }`}
                        >
                          {it.to}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-muted/40 px-5 py-2.5 text-[10px] uppercase tracking-widest text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <ArrowUp className="size-3" />
                  <ArrowDown className="size-3" />
                  Move
                </span>
                <span className="flex items-center gap-1">
                  <CornerDownLeft className="size-3" />
                  Open
                </span>
              </div>
              <span className="flex items-center gap-1">
                <CmdIcon className="size-3" />K to summon
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
