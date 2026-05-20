import type { Job, APIKey, Member, UsageData } from '../types'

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
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`)
  return data as T
}

export const api = {
  // Auth
  register: (orgName: string, email: string, password: string) =>
    req<{ token: string; user: { id: string; email: string; role: string; org_id: string; created_at: string }; org: { id: string; name: string; slug: string; created_at: string } }>('POST', '/auth/register', { org_name: orgName, email, password }),
  login: (email: string, password: string) =>
    req<{ token: string; user: { id: string; email: string; role: string; org_id: string; created_at: string }; org: { id: string; name: string; slug: string; created_at: string } }>('POST', '/auth/login', { email, password }),
  me: () =>
    req<{ user: { id: string; email: string; role: string; org_id: string; created_at: string }; org: { id: string; name: string; slug: string; created_at: string } }>('GET', '/auth/me'),

  // Jobs
  listJobs: (status?: string) =>
    req<Job[]>('GET', `/jobs${status ? `?status=${status}` : ''}`),
  getJob: (id: string) => req<Job>('GET', `/jobs/${id}`),
  pushJob: (job: { type: string; payload: unknown }) => req<Job>('POST', '/jobs', job),
  getJobLogs: (id: string) => req<{ logs: string[] }>('GET', `/jobs/${id}/logs`),

  // API Keys
  listAPIKeys: () => req<APIKey[]>('GET', '/api-keys'),
  createAPIKey: (name: string) => req<APIKey>('POST', '/api-keys', { name }),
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
    req<{ token: string; user: { id: string; email: string; role: string; org_id: string; created_at: string } }>('POST', '/invite/accept', { token: t, password }),

  // Health
  health: () => req<{ status: string }>('GET', '/health'),
}
