// Savannah Cloud HTTP client.
// Mirrors the published backend contract at https://api.savannahcloud.com one-for-one
// so a frontend page can call e.g. `savannah.deployments.list()` and the request
// shape matches what windsurf expects.
//
// All endpoints return `{ data, error }`. The client unwraps `data` on success
// and throws an `Error(error)` on failure. Pass `getToken` (session token, JWT,
// or API key) at construction time so auth is centralized.

import { useAuth } from "@clerk/clerk-react";

export type ApiEnvelope<T> = { data: T; error?: string };

export type AuthScheme = "session" | "jwt" | "api_key";

export type ClientOptions = {
  baseUrl?: string;
  getToken?: () => string | null | Promise<string | null>;
  fetchImpl?: typeof fetch;
};

// ----- Domain models (subset, expand as the UI consumes more fields) -----

export type Framework =
  | "vite" | "next" | "next-ssr" | "cra" | "nuxt" | "sveltekit" | "remix"
  | "astro" | "python" | "django" | "fastapi" | "laravel" | "go" | "nestjs"
  | "springboot" | "rust";

export interface Deployment {
  id: string;
  name: string;
  repo: string;
  branch: string;
  slug: string;
  framework: Framework;
  status: "live" | "building" | "failed" | "queued";
  url?: string;
  created_at: string;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: Array<"email" | "sms" | "deploy" | "dns" | "full">;
  created_at: string;
  last_used_at?: string;
}

export interface Job {
  id: string;
  type: "send_email" | "send_sms" | "git_deploy" | "webhook";
  payload: Record<string, unknown>;
  status: "queued" | "running" | "done" | "failed";
  created_at: string;
}

export interface DnsZone {
  hostname: string;
  status: "active" | "pending" | "error";
  nameservers: string[];
}

export interface DnsRecord {
  id: string;
  type: "A" | "AAAA" | "CNAME" | "MX" | "TXT" | "NS";
  name: string;
  value: string;
  ttl: number;
}

export interface SupportTicket {
  id: string;
  subject: string;
  status: "open" | "pending" | "resolved";
  created_at: string;
}

export interface Plan {
  id: string;
  name: string;
  price_usd: number;
  features: string[];
}

export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  created_at: string;
}

export interface AuditEvent {
  id: string;
  action: string;
  actor: string;
  target: string;
  created_at: string;
}

export interface Usage {
  buildMinutes: { used: number; included: number };
  bandwidthGb: { used: number; included: number };
  edgeInvocationsMillions: { used: number; included: number };
  serverlessSecondsThousands: { used: number; included: number };
}

export interface Invoice {
  id: string;
  period: string;
  amount: number;
  status: string;
  issued_at: string;
}

// ----- Core HTTP layer -----

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function createClient(opts: ClientOptions = {}) {
  const baseUrl = opts.baseUrl ?? "https://api.savannahcloud.com";
  const fx = opts.fetchImpl ?? (typeof fetch !== "undefined" ? fetch : undefined);

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (!fx) throw new Error("No fetch implementation available");
    const token = opts.getToken ? await opts.getToken() : null;
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (token) headers.authorization = `Bearer ${token}`;

    const res = await fx(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const envelope = (await res.json().catch(() => ({}))) as ApiEnvelope<T>;
    if (!res.ok || envelope.error) {
      throw new HttpError(res.status, envelope.error ?? `Request failed (${res.status})`);
    }
    return envelope.data;
  }

  return {
    // raw escape hatch
    request,

    auth: {
      register: (body: { email: string; password: string; org_name?: string }) =>
        request<{ user: unknown; token: string }>("POST", "/auth/register", body),
      login: (body: { email: string; password: string }) =>
        request<{ token: string }>("POST", "/auth/login", body),
      logout: () => request<{ ok: true }>("POST", "/auth/logout"),
      clerkExchange: (body: { clerk_token: string }) =>
        request<{ token: string }>("POST", "/auth/clerk-exchange", body),
      me: () => request<{ user: unknown; org: unknown }>("GET", "/auth/me"),
    },

    apiKeys: {
      list: () => request<ApiKey[]>("GET", "/api-keys"),
      create: (body: { name: string; scopes: ApiKey["scopes"] }) =>
        request<ApiKey & { secret: string }>("POST", "/api-keys", body),
      remove: (id: string) => request<{ ok: true }>("DELETE", `/api-keys/${id}`),
    },

    jobs: {
      push: (body: { type: Job["type"]; payload: Record<string, unknown> }) =>
        request<Job>("POST", "/jobs", body),
      list: () => request<Job[]>("GET", "/jobs"),
      get: (id: string) => request<Job>("GET", `/jobs/${id}`),
      logs: (id: string) => request<{ lines: string[] }>("GET", `/jobs/${id}/logs`),
    },

    deployments: {
      list: () => request<Deployment[]>("GET", "/deployments"),
      create: (body: Partial<Deployment> & { name: string; repo: string; framework: Framework }) =>
        request<Deployment>("POST", "/deployments", body),
      get: (id: string) => request<Deployment>("GET", `/deployments/${id}`),
      remove: (id: string) => request<{ ok: true }>("DELETE", `/deployments/${id}`),
      envVars: {
        get: (id: string) => request<Record<string, string>>("GET", `/deployments/${id}/env-vars`),
        set: (id: string, vars: Record<string, string>) =>
          request<{ ok: true }>("PUT", `/deployments/${id}/env-vars`, vars),
      },
      domain: {
        set: (id: string, body: { hostname: string }) =>
          request<{ ok: true }>("POST", `/deployments/${id}/domain`, body),
        get: (id: string) => request<{ hostname: string }>("GET", `/deployments/${id}/domain`),
        remove: (id: string) => request<{ ok: true }>("DELETE", `/deployments/${id}/domain`),
        verify: (id: string) => request<{ verified: boolean }>("POST", `/deployments/${id}/domain/verify`),
      },
      streamLogsUrl: (id: string) => `${baseUrl}/deployments/${id}/logs/stream`,
      history: (id: string) => request<Array<{ id: string; created_at: string }>>("GET", `/deployments/${id}/history`),
      rollback: (id: string, body: { to: string }) =>
        request<{ ok: true }>("POST", `/deployments/${id}/rollback`, body),
    },

    dns: {
      list: () => request<DnsRecord[]>("GET", "/dns"),
      nameservers: () => request<{ nameservers: string[] }>("GET", "/dns/nameservers"),
      listZones: () => request<DnsZone[]>("GET", "/dns/zones"),
      createZone: (body: { hostname: string }) => request<DnsZone>("POST", "/dns/zones", body),
      removeZone: (hostname: string) => request<{ ok: true }>("DELETE", `/dns/zones/${hostname}`),
      listRecords: (hostname: string) => request<DnsRecord[]>("GET", `/dns/zones/${hostname}/records`),
      upsertRecord: (hostname: string, body: Partial<DnsRecord>) =>
        request<DnsRecord>("POST", `/dns/zones/${hostname}/records`, body),
      removeRecord: (hostname: string, body: { id: string }) =>
        request<{ ok: true }>("DELETE", `/dns/zones/${hostname}/records`, body),
    },

    email: {
      send: (body: { to: string; from: string; subject: string; body: string; html?: string }) =>
        request<{ id: string }>("POST", "/email/send", body),
      getDomain: () => request<{ domain: string; verified: boolean }>("GET", "/org/email-domain"),
      setDomain: (body: { domain: string }) =>
        request<{ ok: true }>("POST", "/org/email-domain", body),
      verifyDomain: () => request<{ verified: boolean }>("POST", "/org/email-domain/verify"),
    },

    sms: {
      send: (body: { to: string; message: string }) =>
        request<{ id: string }>("POST", "/sms/send", body),
    },

    team: {
      members: () => request<TeamMember[]>("GET", "/org/members"),
      remove: (id: string) => request<{ ok: true }>("DELETE", `/org/members/${id}`),
      invite: (body: { email: string; role: string }) =>
        request<{ id: string }>("POST", "/org/invite", body),
      getInvite: () => request<{ org: string; role: string }>("GET", "/invite"),
      acceptInvite: (body: { token: string }) =>
        request<{ ok: true }>("POST", "/invite/accept", body),
      auditLog: () => request<AuditEvent[]>("GET", "/org/audit"),
    },

    integrations: {
      list: () => request<Array<{ id: string; type: string }>>("GET", "/integrations"),
      upsert: (body: { type: string; config: Record<string, unknown> }) =>
        request<{ id: string }>("POST", "/integrations", body),
      remove: (id: string) => request<{ ok: true }>("DELETE", `/integrations/${id}`),
    },

    support: {
      createTicket: (body: { subject: string; message: string }) =>
        request<SupportTicket>("POST", "/support/tickets", body),
      listTickets: () => request<SupportTicket[]>("GET", "/support/tickets"),
      getTicket: (id: string) => request<SupportTicket>("GET", `/support/tickets/${id}`),
      updateStatus: (id: string, body: { status: SupportTicket["status"] }) =>
        request<SupportTicket>("PATCH", `/support/tickets/${id}/status`, body),
      addMessage: (id: string, body: { message: string }) =>
        request<{ id: string }>("POST", `/support/tickets/${id}/messages`, body),
      messages: (id: string) =>
        request<Array<{ id: string; message: string; created_at: string }>>(
          "GET",
          `/support/tickets/${id}/messages`,
        ),
    },

    billing: {
      plans: () => request<Plan[]>("GET", "/billing/plans"),
      subscription: () => request<{ plan: Plan; status: string }>("GET", "/billing/subscription"),
      get: () => request<{ plan: string; seats: number; renewalDate: string; usage: Usage; invoices: Invoice[] }>("GET", "/billing"),
      initialize: (body: { plan_id: string }) =>
        request<{ authorization_url: string }>("POST", "/billing/initialize", body),
      transactions: () =>
        request<Array<{ id: string; amount: number; status: string; created_at: string }>>(
          "GET",
          "/billing/transactions",
        ),
    },

    ai: {
      overview: () => request<{ models: number; agents: number; requests: number }>("GET", "/ai"),
      models: () => request<Array<{ id: string; name: string; provider: string; status: string; created_at: string }>>("GET", "/ai/models"),
      agents: () => request<Array<{ id: string; name: string; model: string; status: string; created_at: string }>>("GET", "/ai/agents"),
      gateway: () => request<{ total_requests: number; provider_mix: Array<{ provider: string; percentage: number }> }>("GET", "/ai/gateway"),
      inferenceLogs: () => request<Array<{ id: string; model: string; prompt_tokens: number; completion_tokens: number; latency_ms: number; created_at: string }>>("GET", "/ai/inference-logs"),
      vectorStore: () => request<Array<{ id: string; name: string; dimensions: number; vector_count: number; created_at: string }>>("GET", "/ai/vector-store"),
    },

    compute: {
      overview: () => request<{ applications: number; containers: number; functions: number }>("GET", "/compute"),
      applications: () => request<Array<{ id: string; name: string; status: string; cpu: string; memory: string; created_at: string }>>("GET", "/compute/applications"),
      containers: () => request<Array<{ id: string; name: string; image: string; status: string; created_at: string }>>("GET", "/compute/containers"),
      functions: () => request<Array<{ id: string; name: string; runtime: string; invocations: number; created_at: string }>>("GET", "/compute/functions"),
      schedules: () => request<Array<{ id: string; name: string; cron: string; status: string; created_at: string }>>("GET", "/compute/schedules"),
      workers: () => request<Array<{ id: string; name: string; region: string; status: string; created_at: string }>>("GET", "/compute/workers"),
    },

    developer: {
      overview: () => request<{ pipelines: number; workflows: number; webhooks: number }>("GET", "/developer"),
      pipelines: () => request<Array<{ id: string; name: string; status: string; last_run: string; created_at: string }>>("GET", "/developer/pipelines"),
      workflows: () => request<Array<{ id: string; name: string; trigger: string; status: string; created_at: string }>>("GET", "/developer/workflows"),
      webhooks: () => request<Array<{ id: string; name: string; url: string; status: string; created_at: string }>>("GET", "/developer/webhooks"),
      mcp: () => request<Array<{ id: string; name: string; status: string; created_at: string }>>("GET", "/developer/mcp"),
      sdks: () => request<Array<{ id: string; name: string; version: string; downloads: number; created_at: string }>>("GET", "/developer/sdks"),
      cli: () => request<Array<{ id: string; command: string; usage: number; created_at: string }>>("GET", "/developer/cli"),
    },

    networking: {
      overview: () => request<{ api_gateways: number; load_balancers: number; domains: number }>("GET", "/networking"),
      apiGateway: () => request<Array<{ id: string; name: string; endpoint: string; status: string; created_at: string }>>("GET", "/networking/api-gateway"),
      loadBalancers: () => request<Array<{ id: string; name: string; type: string; status: string; created_at: string }>>("GET", "/networking/load-balancers"),
      tunnels: () => request<Array<{ id: string; name: string; status: string; created_at: string }>>("GET", "/networking/tunnels"),
      domains: () => request<Array<{ id: string; domain: string; status: string; ssl: string; created_at: string }>>("GET", "/networking/domains"),
    },

    observability: {
      overview: () => request<{ metrics: number; logs: number; alerts: number }>("GET", "/observability"),
      metrics: () => request<Array<{ id: string; name: string; value: number; unit: string; created_at: string }>>("GET", "/observability/metrics"),
      logs: () => request<Array<{ id: string; level: string; message: string; created_at: string }>>("GET", "/observability/logs"),
      traces: () => request<Array<{ id: string; trace_id: string; duration_ms: number; created_at: string }>>("GET", "/observability/traces"),
      alerts: () => request<Array<{ id: string; name: string; status: string; created_at: string }>>("GET", "/observability/alerts"),
      incidents: () => request<Array<{ id: string; title: string; status: string; created_at: string }>>("GET", "/observability/incidents"),
      status: () => request<Array<{ id: string; name: string; status: string }>>("GET", "/observability/status"),
    },

    security: {
      overview: () => request<{ firewall_rules: number; rate_limits: number; blocked_bots: number }>("GET", "/security"),
      firewall: () => request<Array<{ id: string; name: string; status: string; created_at: string }>>("GET", "/security/firewall"),
      rateLimits: () => request<Array<{ id: string; endpoint: string; limit: number; window: string; created_at: string }>>("GET", "/security/rate-limits"),
      bots: () => request<Array<{ id: string; ip: string; type: string; blocked: boolean; created_at: string }>>("GET", "/security/bots"),
      ssl: () => request<Array<{ id: string; domain: string; issuer: string; expires: string; created_at: string }>>("GET", "/security/ssl"),
    },

    storage: {
      overview: () => request<{ databases: number; buckets: number; kv_namespaces: number }>("GET", "/storage"),
      databases: () => request<Array<{ id: string; name: string; type: string; size: string; status: string; created_at: string }>>("GET", "/storage/databases"),
      buckets: () => request<Array<{ id: string; name: string; region: string; size: string; created_at: string }>>("GET", "/storage/buckets"),
      kv: () => request<Array<{ id: string; name: string; keys: number; size: string; created_at: string }>>("GET", "/storage/kv"),
      backups: () => request<Array<{ id: string; name: string; size: string; status: string; created_at: string }>>("GET", "/storage/backups"),
    },

    organization: {
      permissions: () => request<Array<{ id: string; name: string; permissions: string[] }>>("GET", "/organization/permissions"),
      sso: () => request<Array<{ id: string; provider: string; status: string; created_at: string }>>("GET", "/organization/sso"),
      teams: () => request<Array<{ id: string; name: string; members: number; created_at: string }>>("GET", "/organization/teams"),
    },

    usage: () =>
      request<{ build_minutes: number; egress_gb: number; requests: number }>("GET", "/usage"),

    system: {
      health: () => request<{ ok: true }>("GET", "/health"),
      status: () =>
        request<{ components: Array<{ name: string; status: string }> }>("GET", "/status"),
    },

    wsUrl: () => `${baseUrl.replace(/^http/, "ws")}/ws`,
  };
}

export type SavannahClient = ReturnType<typeof createClient>;

// Default singleton — production callers should re-create with auth.
export const savannah = createClient({
  baseUrl:
    (typeof window !== "undefined" &&
      (window as unknown as { __SAVANNAH_API__?: string }).__SAVANNAH_API__) ||
    "https://api.savannahcloud.com",
  getToken: () => {
    if (typeof window === "undefined") return null;
    // Try to get Clerk token from localStorage (set by Clerk)
    return window.localStorage.getItem("__clerk_session_jwt") || null;
  },
});

export { createClient };
