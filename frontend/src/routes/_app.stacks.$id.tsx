import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, Globe, Server, Unlink, Link2 } from "lucide-react";
import { useApiData } from "@/hooks/useApiData";
import {
  getStack,
  attachStackDomain,
  detachStackDomain,
  listConsoleDomains,
  type StackData,
  type ConsoleDomain,
} from "@/lib/services";

export const Route = createFileRoute("/_app/stacks/$id")({
  component: StackDetailPage,
});

const emptyStack: StackData = {
  id: "",
  org_id: "",
  name: "",
  slug: "",
  network_name: "",
  status: "",
  job_id: "",
  custom_domain: "",
  custom_domain_verified: false,
  custom_domain_ssl: "",
  services: [],
  created_at: "",
  updated_at: "",
};

function StackDetailPage() {
  const { id } = Route.useParams();
  const { data: stack, refetch: refetchStack } = useApiData<StackData>(() => getStack(id), emptyStack, [id]);
  const { data: domains, refetch: refetchDomains } = useApiData<ConsoleDomain[]>(listConsoleDomains, [], []);
  const [attaching, setAttaching] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState("");

  async function handleAttach() {
    if (!selectedDomain) return;
    setAttaching(true);
    try {
      await attachStackDomain(id, selectedDomain);
      refetchStack();
      refetchDomains();
      setSelectedDomain("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Attach failed");
    } finally {
      setAttaching(false);
    }
  }

  async function handleDetach() {
    if (!confirm("Detach this custom domain?")) return;
    setAttaching(true);
    try {
      await detachStackDomain(id);
      refetchStack();
      refetchDomains();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Detach failed");
    } finally {
      setAttaching(false);
    }
  }

  const otherServices = stack.services?.filter((s) => s.name !== "web" && s.name !== "api") || [];

  return (
    <div>
      <h1 className="text-2xl font-semibold text-foreground">{stack.name || "Stack"}</h1>
      <p className="text-sm text-muted-foreground">
        {stack.slug} · {stack.network_name} · {stack.status}
      </p>

      <div className="neu-raised mt-6 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Custom domain</h2>
        <div className="mt-3 flex items-center gap-3">
          {stack.custom_domain ? (
            <div className="flex-1">
              <div className="font-medium text-foreground flex items-center gap-2">
                <Globe className="size-4" /> {stack.custom_domain}
              </div>
              <div className="text-xs text-muted-foreground">
                {stack.custom_domain_verified ? "Verified" : "Pending verification"} · SSL: {stack.custom_domain_ssl ? "Issued" : "Pending"}
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">No custom domain attached.</div>
          )}
          {stack.custom_domain && (
            <button
              onClick={handleDetach}
              disabled={attaching}
              className="neu-soft inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-foreground"
            >
              {attaching ? <Loader2 className="size-3 animate-spin" /> : <Unlink className="size-3" />} Detach
            </button>
          )}
        </div>
        <div className="mt-4 flex items-center gap-3">
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="neu-inset h-10 flex-1 rounded-xl px-3 text-sm text-foreground focus:outline-none"
          >
            <option value="">Select a verified domain…</option>
            {domains
              .filter((d) => d.status === "Active" || d.dnsStatus === "Verified")
              .map((d) => (
                <option key={d.id} value={d.domain}>
                  {d.domain}
                </option>
              ))}
          </select>
          <button
            onClick={handleAttach}
            disabled={attaching || !selectedDomain}
            className="neu-soft inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-foreground"
          >
            {attaching ? <Loader2 className="size-3 animate-spin" /> : <Link2 className="size-3" />} Attach
          </button>
        </div>
      </div>

      <div className="neu-raised mt-6 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Network topology</h2>
        <div className="mt-4 overflow-auto">
          <svg viewBox="0 0 300 180" className="mx-auto h-64 w-full max-w-2xl">
            <rect x="20" y="70" width="260" height="90" rx="12" className="fill-muted stroke-border" strokeWidth="1" />
            <text x="150" y="145" textAnchor="middle" className="fill-muted-foreground text-[10px]">
              {stack.network_name || "shared-network"}
            </text>

            <circle cx="150" cy="35" r="22" fill="currentColor" className="text-primary" />
            <text x="150" y="39" textAnchor="middle" fill="currentColor" className="text-primary-foreground text-[10px]">
              web
            </text>

            <circle cx="150" cy="90" r="18" fill="currentColor" className="text-secondary" />
            <text x="150" y="94" textAnchor="middle" fill="currentColor" className="text-secondary-foreground text-[9px]">
              api
            </text>

            <line x1="150" y1="57" x2="150" y2="72" className="stroke-border" strokeWidth="2" />

            {otherServices.map((svc, i) => {
              const cx = 60 + (i % 4) * 65;
              const cy = 105 + Math.floor(i / 4) * 35;
              return (
                <g key={svc.id}>
                  <circle cx={cx} cy={cy} r="15" fill="currentColor" className="text-muted" />
                  <text
                    x={cx}
                    y={cy + 3}
                    textAnchor="middle"
                    fill="currentColor"
                    className="text-foreground text-[8px]"
                  >
                    {svc.name}
                  </text>
                  <line x1={cx} y1={cy - 15} x2="150" y2="78" className="stroke-border" strokeWidth="1" />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="neu-raised mt-6 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Services</h2>
        <div className="mt-4 space-y-2">
          {stack.services?.map((svc) => (
            <div key={svc.id} className="flex items-center justify-between rounded-2xl px-3 py-2 hover:bg-muted/60">
              <div className="flex items-center gap-3">
                <Server className="size-4 text-foreground" />
                <div>
                  <div className="text-sm font-medium text-foreground">{svc.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {svc.repo} · {svc.branch} · {svc.framework}
                  </div>
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="text-foreground">{svc.status}</div>
                {svc.url && (
                  <a href={svc.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    {svc.url}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
