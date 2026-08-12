import type { Job, APIKey, Member, UsageData, User, Org, Deployment, Integration, CustomDomain, DNSRecord, Nameserver, BillingPlan, Subscription, BillingTransaction, SystemStatus } from '../types'

type AuthResponse = { token: string; user: User; org: Org }

const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080'

function token(): string {
  return localStorage.getItem('sc_token') || ''
}

function headers(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
    ...extra,
  }
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: headers(),
    credentials: 'include', // send HttpOnly session cookie on every request
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  // Handle empty response bodies (e.g., 204 No Content from DELETE requests)
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (res.status === 401) {
    localStorage.removeItem('sc_token')
    window.location.href = '/login'
    throw new Error('Session expired')
  }
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`)
  return data as T
}

export const api = {
  // Auth
  register: (orgName: string, email: string, password: string) =>
    req<AuthResponse>('POST', '/auth/register', { org_name: orgName, email, password }),
  login: (email: string, password: string) =>
    req<AuthResponse>('POST', '/auth/login', { email, password }),
  logout: async () => {
    try { await fetch(`${BASE}/auth/logout`, { method: 'POST', credentials: 'include' }) } catch {}
    localStorage.removeItem('sc_token')
    window.location.href = '/login'
  },
  me: () =>
    req<{ user: User; org: Org }>('GET', '/auth/me'),
  // Exchange a Clerk session JWT for a Savannah Cloud JWT + session cookie
  clerkExchange: async (clerkToken: string): Promise<AuthResponse> => {
    const res = await fetch(`${BASE}/auth/clerk-exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${clerkToken}` },
      credentials: 'include',
    })
    const text = await res.text()
    const data = text ? JSON.parse(text) : null
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`)
    return data as AuthResponse
  },

  // System status (public)
  status: () => req<SystemStatus>('GET', '/status'),

  // Jobs
  listJobs: (status?: string) =>
    req<Job[]>('GET', `/jobs${status ? `?status=${status}` : ''}`),
  getJob: (id: string) => req<Job>('GET', `/jobs/${id}`),
  pushJob: (job: { type: string; payload: unknown }) =>
    req<Job>('POST', '/jobs', { id: (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`), ...job }),
  getJobLogs: (id: string) => req<{ logs: string[] }>('GET', `/jobs/${id}/logs`),

  // API Keys
  listAPIKeys: () => req<APIKey[]>('GET', '/api-keys'),
  createAPIKey: (name: string, scopes: string[] = ['*']) =>
    req<{ key: APIKey; raw_key: string }>('POST', '/api-keys', { name, scopes }),
  deleteAPIKey: (id: string) => req<void>('DELETE', `/api-keys/${id}`),

  // Usage
  usage: () => req<UsageData>('GET', '/usage'),

  // Team
  listMembers: () => req<Member[]>('GET', '/org/members'),
  removeMember: (id: string) => req<void>('DELETE', `/org/members/${id}`),
  inviteMember: (email: string, role = 'member') =>
    req<{ invite_url: string; email: string; expires_at: string }>('POST', '/org/invite', { email, role }),

  // Invites (public)
  getInvite: (t: string) =>
    req<{ email: string; org_name: string; role: string }>('GET', `/invite?token=${t}`),
  acceptInvite: (t: string, password: string) =>
    req<AuthResponse>('POST', '/invite/accept', { token: t, password }),

  // Health
  health: () => req<{ status: string }>('GET', '/health'),

  // Deployments
  listDeployments: () => req<Deployment[]>('GET', '/deployments'),
  getDeployment: (id: string) => req<Deployment>('GET', `/deployments/${id}`),
  createDeployment: (body: { name?: string; repo: string; branch?: string; slug?: string; framework?: string; env_vars?: Record<string, string> }) =>
    req<Deployment>('POST', '/deployments', body),
  updateDeployment: (id: string, body: { name?: string; framework?: string }) =>
    req<Deployment>('PUT', `/deployments/${id}`, body),
  deleteDeployment: (id: string) => req<void>('DELETE', `/deployments/${id}`),

  // Deployment env vars
  getDeploymentEnvVars: (id: string) => req<Record<string, string>>('GET', `/deployments/${id}/env-vars`),
  setDeploymentEnvVars: (id: string, vars: Record<string, string>) =>
    req<Record<string, string>>('PUT', `/deployments/${id}/env-vars`, vars),

  // Deployment custom domain
  setDeploymentDomain: (id: string, domain: string) =>
    req<{ domain: string; status: string }>('POST', `/deployments/${id}/domain`, { domain }),
  getDeploymentDomain: (id: string) =>
    req<{ domain: string; verified: boolean; ssl: boolean }>('GET', `/deployments/${id}/domain`),
  deleteDeploymentDomain: (id: string) =>
    req<void>('DELETE', `/deployments/${id}/domain`),
  verifyDeploymentDomain: (id: string) =>
    req<{ status: string }>('POST', `/deployments/${id}/domain/verify`),

  // Deployment history & rollback
  getDeploymentHistory: (id: string) => req<Deployment[]>('GET', `/deployments/${id}/history`),
  rollbackDeployment: (id: string, target_commit_sha: string) =>
    req<{ job_id: string; status: string }>('POST', `/deployments/${id}/rollback`, { target_commit_sha }),

  // Deployment metrics
  getDeploymentMetrics: (id: string) => req<any[]>('GET', `/deployments/${id}/metrics`),

  // SSE logs stream URL helper (used with native EventSource)
  deploymentLogsStreamUrl: (id: string) => `${BASE}/deployments/${id}/logs/stream`,

  // Integrations
  listIntegrations: () => req<Integration[]>('GET', '/integrations'),
  upsertIntegration: (body: { type: string; name?: string; config: Record<string, string> }) =>
    req<Integration>('POST', '/integrations', body),
  deleteIntegration: (id: string) => req<void>('DELETE', `/integrations/${id}`),

  // DNS
  getNameservers: () =>
    req<{ nameservers: Nameserver[]; app_ip: string }>('GET', '/dns/nameservers'),
  listDomains: () => req<CustomDomain[]>('GET', '/dns/zones'),
  addDomain: (hostname: string, dns_delegated: boolean) =>
    req<CustomDomain>('POST', '/dns/zones', { hostname, dns_delegated }),
  deleteDomain: (hostname: string) =>
    req<void>('DELETE', `/dns/zones/${encodeURIComponent(hostname)}`),
  listDNSRecords: (hostname: string) =>
    req<DNSRecord[]>('GET', `/dns/zones/${encodeURIComponent(hostname)}/records`),
  upsertDNSRecord: (hostname: string, record: { name: string; type: string; ttl: number; contents: string[] }) =>
    req<void>('POST', `/dns/zones/${encodeURIComponent(hostname)}/records`, record),
  deleteDNSRecord: (hostname: string, name: string, type: string) =>
    req<void>('DELETE', `/dns/zones/${encodeURIComponent(hostname)}/records`, { name, type }),

  // SMS
  sendSMS: (to: string, message: string, from?: string) =>
    req<{ status: string }>('POST', '/sms/send', { to, message, from }),

  // Email Domains
  getOrgEmailDomain: () =>
    req<{ domain: string; verified: boolean }>('GET', '/org/email-domain'),
  setOrgEmailDomain: (domain: string) =>
    req<{ domain: string; status: string }>('POST', '/org/email-domain', { domain }),
  verifyOrgEmailDomain: () =>
    req<{ status: string }>('POST', '/org/email-domain/verify'),

  // Billing
  getBillingPlans: () => req<BillingPlan[]>('GET', '/billing/plans'),
  getSubscription: () =>
    req<{ subscription: Subscription | null; plan: BillingPlan | null }>('GET', '/billing/subscription'),
  initializeBilling: (plan_id: string) =>
    req<{ authorization_url: string; reference: string }>('POST', '/billing/initialize', { plan_id }),
  getTransactions: () => req<BillingTransaction[]>('GET', '/billing/transactions'),
}
