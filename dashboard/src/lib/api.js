const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080'

function token() {
  return localStorage.getItem('rtq_token') || ''
}

function headers(extra = {}) {
  return {
    'Content-Type': 'application/json',
    ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
    ...extra,
  }
}

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: headers(),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`)
  return data
}

export const api = {
  // Auth
  register: (orgName, email, password) =>
    req('POST', '/auth/register', { org_name: orgName, email, password }),
  login: (email, password) =>
    req('POST', '/auth/login', { email, password }),
  me: () => req('GET', '/auth/me'),

  // Jobs
  listJobs: (status) =>
    req('GET', `/jobs${status ? `?status=${status}` : ''}`),
  getJob: (id) => req('GET', `/jobs/${id}`),
  pushJob: (job) => req('POST', '/jobs', job),

  // API Keys
  listAPIKeys: () => req('GET', '/api-keys'),
  createAPIKey: (name) => req('POST', '/api-keys', { name }),
  deleteAPIKey: (id) => req('DELETE', `/api-keys/${id}`),

  // Usage
  usage: () => req('GET', '/usage'),

  // Team
  listMembers: () => req('GET', '/org/members'),
  removeMember: (id) => req('DELETE', `/org/members/${id}`),
  inviteMember: (email, role = 'member') => req('POST', '/org/invite', { email, role }),

  // Invites (public)
  getInvite: (token) => req('GET', `/invite?token=${token}`),
  acceptInvite: (token, password) => req('POST', '/invite/accept', { token, password }),

  // Job logs
  getJobLogs: (id) => req('GET', `/jobs/${id}/logs`),

  // Health
  health: () => req('GET', '/health'),
  metrics: () =>
    fetch(`${BASE}/metrics`, { headers: headers() }).then((r) => r.text()),
}
