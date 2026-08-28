// Backend-ready data layer.
// Every page reads through these async services, so wiring the real monorepo API
// is a one-file change: implement the `USE_REAL_API` branch of each function.
import { apiFetch, USE_REAL_API } from "./config";
import {
  apiKeys,
  billing,
  dashboard,
  deploymentApprovals,
  deployments,
  domains,
  infrastructure,
  monitoring,
  pipelines,
  workflows,
  type ApiKey,
  type Deployment,
  type DeploymentApproval,
  type Domain,
  type Pipeline,
  type Workflow,
} from "./api";

const mock = <T,>(value: T) => Promise.resolve(value);

export const listDeployments = async (): Promise<Deployment[]> => {
  if (USE_REAL_API) {
    const result = await apiFetch<Deployment[]>("/console/deployments");
    return result || [];
  }
  return mock(deployments);
};

export const createDeployment = (
  repo: string,
  branch: string,
  name: string,
  framework?: string,
  buildCommand?: string,
  outputDir?: string,
  envVars?: Record<string, string>
): Promise<Deployment> =>
  USE_REAL_API
    ? apiFetch<Deployment>("/deployments", {
        method: "POST",
        body: JSON.stringify({ repo, branch, name, framework, buildCommand, outputDir, env_vars: envVars }),
      })
    : mock({
        id: `dep_${Math.random().toString(36).slice(2, 8)}`,
        name,
        branch,
        status: "Deploying",
        framework: "Vite / React",
        commit: "abcdef1",
        author: repo.split("/")[0] || "unknown",
        region: "nbo1",
        buildSeconds: 0,
        deployedAt: new Date().toISOString(),
      } as Deployment);

export const listPipelines = async (): Promise<Pipeline[]> => {
  if (USE_REAL_API) {
    const result = await apiFetch<Pipeline[]>("/pipelines");
    return result || [];
  }
  return mock(pipelines);
};

export const listWorkflows = async (): Promise<Workflow[]> => {
  if (USE_REAL_API) {
    const result = await apiFetch<Workflow[]>("/workflows");
    return result || [];
  }
  return mock(workflows);
};

export const listDomains = async (): Promise<Domain[]> => {
  if (USE_REAL_API) {
    const result = await apiFetch<Domain[]>("/domains");
    return result || [];
  }
  return mock(domains);
};

export const addDomain = (domain: string): Promise<Domain> =>
  USE_REAL_API
    ? apiFetch<Domain>("/domains", { method: "POST", body: JSON.stringify({ domain }) })
    : mock({
        id: `dom_${Math.random().toString(36).slice(2, 8)}`,
        domain,
        status: "Pending",
        dnsStatus: "Pending",
        sslStatus: "Renewing",
        linkedProject: "—",
        addedAt: new Date().toISOString().slice(0, 10),
      } as Domain);

export const verifyDomain = (id: string): Promise<{ ok: boolean; verified?: boolean; expectedNameservers?: string[] }> =>
  USE_REAL_API ? apiFetch(`/domains/${id}/verify`, { method: "POST" }) : mock({ ok: true, verified: true });

export const listApiKeys = async (): Promise<ApiKey[]> => {
  if (USE_REAL_API) {
    const result = await apiFetch<ApiKey[]>("/console/api-keys");
    return result || [];
  }
  return mock(apiKeys);
};

export interface CreatedApiKey {
  key: { id: string; name: string; prefix: string; scopes: string[] };
  raw_key: string;
}

export const createApiKey = (name: string, scope: string = "*"): Promise<CreatedApiKey> =>
  USE_REAL_API
    ? apiFetch<CreatedApiKey>("/api-keys", { method: "POST", body: JSON.stringify({ name, scopes: [scope] }) })
    : mock({
        key: {
          id: `k_${Math.random().toString(36).slice(2, 8)}`,
          name,
          prefix: "sk_live_mock…",
          scopes: [scope],
        },
        raw_key: "sk_live_mock_" + Math.random().toString(36).slice(2, 18),
      });

export const deleteApiKey = (id: string): Promise<void> =>
  USE_REAL_API ? apiFetch(`/api-keys/${id}`, { method: "DELETE" }) : mock(undefined);

export const listApprovals = async (): Promise<DeploymentApproval[]> => {
  if (USE_REAL_API) {
    const result = await apiFetch<DeploymentApproval[]>("/approvals");
    return result || [];
  }
  return mock(deploymentApprovals);
};

export const getDashboard = (): Promise<typeof dashboard> =>
  USE_REAL_API ? apiFetch<typeof dashboard>("/dashboard") : mock(dashboard);

export const getInfrastructure = (): Promise<typeof infrastructure> =>
  USE_REAL_API ? apiFetch<typeof infrastructure>("/infrastructure") : mock(infrastructure);

export const getMonitoring = (): Promise<typeof monitoring> =>
  USE_REAL_API ? apiFetch<typeof monitoring>("/monitoring") : mock(monitoring);

export const getBilling = (): Promise<typeof billing> =>
  USE_REAL_API ? apiFetch<typeof billing>("/billing") : mock(billing);

export const getWallet = (): Promise<{
  wallet_cents: number;
  plan_id: string;
  plan_name: string;
  plan_price_cents: number;
  period_start: string;
  period_end: string;
  status: string;
}> =>
  USE_REAL_API
    ? apiFetch<{ wallet_cents: number; plan_id: string; plan_name: string; plan_price_cents: number; period_start: string; period_end: string; status: string }>("/billing/wallet")
    : mock({ wallet_cents: 450000, plan_id: "pro", plan_name: "Pro", plan_price_cents: 300000, period_start: "", period_end: "", status: "active" });

export const topUpWallet = (amount_kes: number, email?: string): Promise<{ authorization_url?: string; reference?: string }> =>
  apiFetch<{ authorization_url?: string; reference?: string }>("/billing/topup", {
    method: "POST",
    body: JSON.stringify({ amount_kes: Math.round(amount_kes), email }),
  });

export const setAutoRefill = (target_cents: number, top_up_cents: number): Promise<{ auto_refill_cents: number; target_cents: number }> =>
  apiFetch<{ auto_refill_cents: number; target_cents: number }>("/billing/auto-refill", {
    method: "POST",
    body: JSON.stringify({ target_cents, top_up_cents }),
  });

export interface ConsoleOrg {
  id: string;
  name: string;
  slug: string;
  remove_branding: boolean;
  email_domain: string;
  email_domain_verified: boolean;
  ns1_host: string;
  ns2_host: string;
}

export const getConsoleOrg = (): Promise<ConsoleOrg> =>
  USE_REAL_API
    ? apiFetch<ConsoleOrg>("/console/org")
    : mock({ id: "", name: "", slug: "", remove_branding: false, email_domain: "", email_domain_verified: false, ns1_host: "ns1-localhost.savannahcloud.com", ns2_host: "ns2-localhost.savannahcloud.com" });

export interface UpdateConsoleOrgPayload {
  name: string;
  email_domain: string;
  remove_branding: boolean;
}

export const updateConsoleOrg = (payload: UpdateConsoleOrgPayload): Promise<ConsoleOrg> =>
  USE_REAL_API
    ? apiFetch<ConsoleOrg>("/console/org", { method: "PATCH", body: JSON.stringify(payload) })
    : mock({ id: "", name: payload.name, slug: "", remove_branding: payload.remove_branding, email_domain: payload.email_domain, email_domain_verified: false, ns1_host: "ns1-localhost.savannahcloud.com", ns2_host: "ns2-localhost.savannahcloud.com" });

export const getNameservers = (): Promise<{ nameservers: { host: string; ip: string; label: string }[]; app_ip: string }> =>
  USE_REAL_API ? apiFetch("/dns/nameservers") : mock({ nameservers: [], app_ip: "" });

export const updateConsoleOrgBranding = (removeBranding: boolean): Promise<{ remove_branding: boolean }> =>
  apiFetch<{ remove_branding: boolean }>("/console/org/branding", {
    method: "PATCH",
    body: JSON.stringify({ remove_branding: removeBranding }),
  });

export const initializePayment = (planId: string, email?: string): Promise<{ status: string; plan?: string; authorization_url?: string; reference?: string }> =>
  apiFetch<{ status: string; plan?: string; authorization_url?: string; reference?: string }>("/billing/initialize", {
    method: "POST",
    body: JSON.stringify({ plan_id: planId, email }),
  });

export interface DNSAPIKey {
  id: string;
  zone: string;
  name: string;
  prefix: string;
  scopes: string[];
  created_at: string;
}

export const createDNSAPIKey = (zone: string, name: string, scopes: string[]): Promise<{ id: string; name: string; zone: string; prefix: string; scopes: string[]; token: string }> =>
  apiFetch<{ id: string; name: string; zone: string; prefix: string; scopes: string[]; token: string }>("/dns/api-keys", {
    method: "POST",
    body: JSON.stringify({ zone, name, scopes }),
  });

export const listDNSAPIKeys = (): Promise<DNSAPIKey[]> =>
  USE_REAL_API ? apiFetch<DNSAPIKey[]>("/dns/api-keys") : mock([]);

export const deleteDNSAPIKey = (id: string): Promise<{ status: string }> =>
  apiFetch<{ status: string }>("/dns/api-keys/" + id, { method: "DELETE" });

export const autoconfigureDNS = (hostname: string, service: string, payload: { subdomain: string; records: { txt?: string[]; dkim?: Record<string, string> } }): Promise<{ status: string }> =>
  apiFetch<{ status: string }>("/dns/v1/zones/" + encodeURIComponent(hostname) + "/autoconfigure/" + service, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const getWhoisHosted = (domain: string): Promise<{ domain: string; nameservers: string[]; is_savannah: boolean }> =>
  apiFetch<{ domain: string; nameservers: string[]; is_savannah: boolean }>("/dns/whois-hosted?domain=" + encodeURIComponent(domain));

export const getGitHubInstall = (): Promise<{ url: string; state: string }> =>
  USE_REAL_API
    ? apiFetch<{ url: string; state: string }>("/auth/github/install")
    : mock({ url: "https://github.com/apps/savannah-cloud/installations/new", state: "" });

export const getGitHubRepos = (): Promise<{ connected: boolean; account?: string; repos: { full_name: string; name: string; html_url: string; default_branch: string }[] }> =>
  USE_REAL_API
    ? apiFetch<{ connected: boolean; account?: string; repos: { full_name: string; name: string; html_url: string; default_branch: string }[] }>("/github/repos")
    : mock({ connected: false, repos: [] });

export const getGitHubBranches = (repo: string): Promise<{ branches: { name: string }[] }> =>
  USE_REAL_API
    ? apiFetch<{ branches: { name: string }[] }>("/github/branches?repo=" + encodeURIComponent(repo))
    : mock({ branches: [{ name: "main" }, { name: "master" }] });

export const chargeInvoice = (invoiceId: string): Promise<{ status: string; reference?: string }> =>
  apiFetch<{ status: string; reference?: string }>("/billing/charge", {
    method: "POST",
    body: JSON.stringify({ invoice_id: invoiceId }),
  });

// ---- Console/terminal-only helpers (hit the raw core API directly) ----
export interface StatusComponent {
  id: string;
  name: string;
  status: string;
  history: string[];
}

export const getStatus = (): Promise<{ components: StatusComponent[] }> =>
  apiFetch<{ components: StatusComponent[] }>("/status");

export interface UsageStats {
  total: number;
  pending: number;
  processing: number;
  done: number;
  failed: number;
  success_rate: number;
  jobs_today: number;
  jobs_week: number;
}

export const getUsage = (): Promise<UsageStats> => apiFetch<UsageStats>("/usage");

export interface OrgMember {
  id: string;
  email: string;
  role: string;
}

export const listMembers = async (): Promise<OrgMember[]> => {
  const result = await apiFetch<OrgMember[]>("/org/members");
  return result || [];
};

export const inviteMember = (email: string, role = "member"): Promise<{ invite_url: string }> =>
  apiFetch<{ invite_url: string }>("/org/invite", {
    method: "POST",
    body: JSON.stringify({ email, role }),
  });

export const removeMember = (id: string): Promise<void> =>
  apiFetch<void>(`/org/members/${id}`, { method: "DELETE" });

export interface RawApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
}

export const listRawApiKeys = async (): Promise<RawApiKey[]> => {
  const result = await apiFetch<RawApiKey[]>("/api-keys");
  return result || [];
};

export const getDeploymentLogs = (id: string): Promise<string> =>
  apiFetch<string>(`/deployments/${id}/logs`);

export const getDeploymentEnvVars = (id: string): Promise<Record<string, string>> =>
  apiFetch<Record<string, string>>(`/deployments/${id}/env-vars`);

export const retryDeployment = (id: string): Promise<{ status: string; job_id: string }> =>
  apiFetch<{ status: string; job_id: string }>(`/console/deployments/${id}/retry`, {
    method: "POST",
  });

export const deleteDeployment = (id: string): Promise<{ status: string }> =>
  apiFetch<{ status: string }>(`/console/deployments/${id}`, {
    method: "DELETE",
  });

export const setDeploymentEnvVars = (id: string, envVars: Record<string, string>): Promise<void> =>
  apiFetch<void>(`/deployments/${id}/env-vars`, { method: "PUT", body: JSON.stringify(envVars) });

export const getDeploymentDomain = (id: string): Promise<{ domain: string; verified: boolean } | null> =>
  apiFetch<{ domain: string; verified: boolean } | null>(`/deployments/${id}/domain`);

export const setDeploymentDomain = (id: string, domain: string): Promise<void> =>
  apiFetch<void>(`/deployments/${id}/domain`, { method: "POST", body: JSON.stringify({ domain }) });

export const deleteDeploymentDomain = (id: string): Promise<void> =>
  apiFetch<void>(`/deployments/${id}/domain`, { method: "DELETE" });

export const verifyDeploymentDomain = (id: string): Promise<{ status: string }> =>
  apiFetch<{ status: string }>(`/deployments/${id}/domain/verify`, { method: "POST" });

// Raw deployment shape as returned directly by the Go API (snake_case, lowercase
// status), distinct from the mock `Deployment` type used by the list view.
export interface RawDeployment {
  id: string;
  org_id: string;
  name: string;
  repo: string;
  branch: string;
  slug: string;
  framework?: string;
  status: "queued" | "building" | "live" | "failed";
  url: string;
  build_logs?: string;
  commit_sha: string;
  job_id: string;
  env_vars?: Record<string, string>;
  custom_domain?: string;
  custom_domain_verified: boolean;
  custom_domain_ssl: boolean;
  created_at: string;
  updated_at: string;
}

export const getDeployment = (id: string): Promise<RawDeployment> =>
  apiFetch<RawDeployment>(`/deployments/${id}`);

export const updateDeployment = (
  id: string,
  updates: {
    name?: string;
    framework?: string;
    repo?: string;
    branch?: string;
    build_command?: string;
    output_dir?: string;
    env_vars?: Record<string, string>;
  }
): Promise<RawDeployment> =>
  apiFetch<RawDeployment>(`/deployments/${id}`, {
    method: "PUT",
    body: JSON.stringify(updates),
  });

export const getDeploymentHistory = async (id: string): Promise<RawDeployment[]> => {
  const result = await apiFetch<RawDeployment[]>(`/deployments/${id}/history`);
  return result || [];
};

export const rollbackDeployment = (id: string, targetCommitSHA: string): Promise<{ status: string; job_id: string }> =>
  apiFetch<{ status: string; job_id: string }>(`/deployments/${id}/rollback`, {
    method: "POST",
    body: JSON.stringify({ target_commit_sha: targetCommitSHA }),
  });

export interface DeploymentMetricsPoint {
  id: string;
  deployment_id: string;
  org_id: string;
  cpu_percent: number;
  memory_mb: number;
  memory_percent: number;
  disk_mb: number;
  network_in_mb: number;
  network_out_mb: number;
  timestamp: string;
}

export const getDeploymentMetrics = async (id: string): Promise<DeploymentMetricsPoint[]> => {
  const result = await apiFetch<DeploymentMetricsPoint[]>(`/deployments/${id}/metrics`);
  return result || [];
};

// ---- Stacks (multi-service deployments sharing a Docker network) ----
export interface StackServiceInput {
  name: string;
  repo: string;
  branch?: string;
  subdirectory?: string;
  framework?: string;
  container_port?: number;
  expose?: boolean;
  env_vars?: Record<string, string>;
}

export interface StackService {
  id: string;
  stack_id: string;
  name: string;
  repo: string;
  branch: string;
  subdirectory?: string;
  framework?: string;
  container_port: number;
  expose: boolean;
  env_vars?: Record<string, string>;
  status: string;
  url?: string;
  port?: number;
  created_at: string;
  updated_at: string;
}

export interface StackData {
  id: string;
  org_id: string;
  name: string;
  slug: string;
  network_name: string;
  status: string;
  job_id: string;
  custom_domain?: string;
  custom_domain_verified?: boolean;
  custom_domain_ssl?: string;
  services?: StackService[];
  created_at: string;
  updated_at: string;
}

export const listStacks = async (): Promise<StackData[]> => {
  const result = await apiFetch<StackData[]>("/stacks");
  return result || [];
};

export const createStack = (name: string, services: StackServiceInput[]): Promise<StackData> =>
  apiFetch<StackData>("/stacks", {
    method: "POST",
    body: JSON.stringify({ name, services }),
  });

export const getStack = (id: string): Promise<StackData> => apiFetch<StackData>(`/stacks/${id}`);

export const attachStackDomain = (id: string, domain: string): Promise<{ domain: string; status: string }> =>
  apiFetch<{ domain: string; status: string }>(`/stacks/${id}/domain`, {
    method: "POST",
    body: JSON.stringify({ domain }),
  });

export const detachStackDomain = (id: string): Promise<void> =>
  apiFetch<void>(`/stacks/${id}/domain`, { method: "DELETE" });

export const updateStack = (
  id: string,
  name: string,
  services: StackServiceInput[]
): Promise<StackData> =>
  apiFetch<StackData>(`/stacks/${id}`, {
    method: "PUT",
    body: JSON.stringify({ name, services }),
  });

export const deleteStack = (id: string): Promise<{ status: string }> =>
  apiFetch<{ status: string }>(`/stacks/${id}`, { method: "DELETE" });

export interface ConsoleDomain {
  id: string;
  domain: string;
  status: string;
  dnsStatus: string;
  sslStatus: string;
  linkedProject: string;
  addedAt: string;
}

export const listConsoleDomains = async (): Promise<ConsoleDomain[]> => {
  const result = await apiFetch<ConsoleDomain[]>("/domains");
  return result || [];
};
