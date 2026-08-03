import { apiKeys, deployments, domains, pipelines, workflows } from "./api";
import { infrastructure } from "./api";

export interface SearchEntry {
  id: string;
  title: string;
  subtitle: string;
  group: string;
  to: string;
  keywords: string;
}

const staticPages: SearchEntry[] = [
  { id: "p-dash", title: "Dashboard", subtitle: "Platform overview", group: "Pages", to: "/", keywords: "home overview metrics" },
  { id: "p-dep", title: "Deployments", subtitle: "Builds and releases", group: "Pages", to: "/deployments", keywords: "builds releases" },
  { id: "p-pipe", title: "Pipelines", subtitle: "CI runs", group: "Pages", to: "/pipelines", keywords: "ci tests" },
  { id: "p-wf", title: "Workflows", subtitle: "Automations", group: "Pages", to: "/workflows", keywords: "automation triggers" },
  { id: "p-dom", title: "Domains", subtitle: "DNS, SSL, nameservers", group: "Pages", to: "/domains", keywords: "dns ssl nameservers ns1 ns2" },
  { id: "p-infra", title: "Infrastructure", subtitle: "Instances and regions", group: "Pages", to: "/infrastructure", keywords: "servers instances regions" },
  { id: "p-mon", title: "Monitoring", subtitle: "Latency and errors", group: "Pages", to: "/monitoring", keywords: "logs errors latency uptime" },
  { id: "p-keys", title: "API Keys", subtitle: "Tokens and scopes", group: "Pages", to: "/api-keys", keywords: "tokens secrets" },
  { id: "p-bill", title: "Billing", subtitle: "Plan, usage, invoices", group: "Pages", to: "/billing", keywords: "invoices payments plan card" },
  { id: "p-set", title: "Settings", subtitle: "Organization and account", group: "Pages", to: "/settings", keywords: "account org profile" },
];

export const searchIndex: SearchEntry[] = [
  ...staticPages,
  ...deployments.map((d) => ({
    id: d.id,
    title: d.name,
    subtitle: `${d.branch} · ${d.status} · ${d.region}`,
    group: "Deployments",
    to: "/deployments",
    keywords: `${d.framework} ${d.author} ${d.commit} ${d.status}`,
  })),
  ...pipelines.map((p) => ({
    id: p.id,
    title: p.name,
    subtitle: `${p.branch} · ${p.status}`,
    group: "Pipelines",
    to: "/pipelines",
    keywords: p.status,
  })),
  ...workflows.map((w) => ({
    id: w.id,
    title: w.name,
    subtitle: `${w.trigger} · ${w.target}`,
    group: "Workflows",
    to: "/workflows",
    keywords: `${w.status} ${w.trigger}`,
  })),
  ...domains.map((d) => ({
    id: d.id,
    title: d.domain,
    subtitle: `${d.status} · ${d.linkedProject}`,
    group: "Domains",
    to: "/domains",
    keywords: `${d.dnsStatus} ${d.sslStatus} dns ssl`,
  })),
  ...infrastructure.instances.map((i) => ({
    id: i.id,
    title: i.name,
    subtitle: `${i.region} · ${i.status}`,
    group: "Infrastructure",
    to: "/infrastructure",
    keywords: `${i.vcpu} vcpu ${i.ramGb}gb`,
  })),
  ...apiKeys.map((k) => ({
    id: k.id,
    title: k.name,
    subtitle: `${k.scope} · ${k.prefix}`,
    group: "API Keys",
    to: "/api-keys",
    keywords: `${k.createdBy} token`,
  })),
];

export function searchAll(query: string, limit = 8): SearchEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return searchIndex
    .filter((e) =>
      `${e.title} ${e.subtitle} ${e.group} ${e.keywords}`.toLowerCase().includes(q),
    )
    .slice(0, limit);
}
