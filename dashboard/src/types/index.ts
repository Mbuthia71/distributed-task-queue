export interface User {
  id: string
  email: string
  role: 'owner' | 'admin' | 'member'
  org_id: string
  created_at: string
}

export interface Org {
  id: string
  name: string
  slug: string
  created_at: string
  email_domain?: string
  email_domain_verified?: boolean
}

export interface AuthState {
  user: User | null
  org: Org | null
  token: string | null
}

export interface Job {
  id: string
  type: string
  status: 'pending' | 'processing' | 'done' | 'failed'
  payload: unknown
  retries: number
  max_retries: number
  created_at: string
  updated_at: string
}

export interface APIKey {
  id: string
  name: string
  key?: string
  scopes: string[]
  prefix?: string
  created_at: string
  last_used_at?: string
}

export interface Member {
  id: string
  email: string
  role: 'owner' | 'admin' | 'member'
  created_at: string
}

export interface UsageData {
  jobs_total: number
  jobs_completed: number
  jobs_failed: number
  emails_sent: number
  api_calls: number
  storage_bytes: number
}

export interface Deployment {
  id: string
  org_id: string
  name: string
  repo: string
  branch: string
  slug: string
  status: 'queued' | 'building' | 'live' | 'failed'
  url: string
  build_logs: string
  commit_sha: string
  job_id: string
  created_at: string
  updated_at: string
  custom_domain?: string
  custom_domain_verified?: boolean
  custom_domain_ssl?: boolean
}

export interface Integration {
  id: string
  org_id: string
  type: string
  name: string
  config: Record<string, string>
  created_at: string
  updated_at: string
}

export interface WSEvent {
  type: string
  job_id?: string
  status?: string
  message?: string
  _ts: number
}

export interface Nameserver {
  host: string
  ip: string
  label: string
}

export interface CustomDomain {
  id: string
  org_id: string
  hostname: string
  zone: string
  type: string
  dns_delegated: boolean
  verified: boolean
  created_at: string
}

export interface DNSRecord {
  name: string
  type: string
  ttl: number
  records: { content: string; disabled: boolean }[]
}

export interface BillingPlan {
  id: string
  name: string
  amount: number
  currency: string
  interval: string
  features: string[]
}

export interface Subscription {
  id: string
  org_id: string
  plan_id: string
  status: 'active' | 'cancelled' | 'past_due'
  current_period_end?: string
  created_at: string
  updated_at: string
}

export interface BillingTransaction {
  id: string
  org_id: string
  plan_id: string
  amount: number
  currency: string
  status: 'pending' | 'success' | 'failed'
  ps_reference: string
  created_at: string
}

export interface StatusComponent {
  id: string
  name: string
  status: 'operational' | 'degraded_performance' | 'partial_outage' | 'major_outage'
  history: string[]
}

export interface SystemStatus {
  components: StatusComponent[]
}
