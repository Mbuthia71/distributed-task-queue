// Central mock API for Savannah Cloud (developer platform).
// Every screen imports from this module — never inline hardcoded data.
// Swap the exported constants for `fetch()` calls when wiring the real backend.

export type DeploymentStatus = "Live" | "Deploying" | "Failed" | "Queued";
export type PipelineStatus = "Passing" | "Failing" | "Running";
export type WorkflowTrigger = "On Push" | "On PR" | "Manual" | "Scheduled";
export type DomainStatus = "Active" | "Pending" | "Error";
export type InstanceStatus = "Healthy" | "Degraded" | "Offline";
export type KeyScope = "Read" | "Write" | "Admin";
export type ApprovalStatus = "Pending" | "Approved" | "Rejected";
export type Framework =
  | "Next.js"
  | "Vite / React"
  | "SvelteKit"
  | "Node API"
  | "Python"
  | "Rust"
  | "Go";

export interface Deployment {
  id: string;
  name: string;
  branch: string;
  status: DeploymentStatus;
  framework: Framework;
  commit: string;
  author: string;
  region: string;
  buildSeconds: number;
  deployedAt: string;
  buildLogs?: string;
  services?: DeploymentService[];
}

export interface DeploymentService {
  id: string;
  name: string;
  path: string;
  framework: string;
  port: number;
  status: string;
  url?: string;
}

export interface Pipeline {
  id: string;
  name: string;
  branch: string;
  status: PipelineStatus;
  runs: number;
  passingRate: number;
  lastRunAt: string;
  durationSeconds: number;
}

export interface Workflow {
  id: string;
  name: string;
  trigger: WorkflowTrigger;
  target: string;
  lastRunAt: string;
  status: "Active" | "Paused" | "Failing";
  runsThisWeek: number;
}

export interface Domain {
  id: string;
  domain: string;
  status: DomainStatus;
  dnsStatus: "Verified" | "Pending" | "Misconfigured";
  sslStatus: "Issued" | "Renewing" | "Failed";
  linkedProject: string;
  addedAt: string;
}

export interface Instance {
  id: string;
  name: string;
  region: string;
  status: InstanceStatus;
  cpu: number;
  memory: number;
  vcpu: number;
  ramGb: number;
  uptimeDays: number;
}

export interface ApiKey {
  id: string;
  name: string;
  scope: KeyScope;
  prefix: string;
  createdAt: string;
  lastUsedAt: string;
  createdBy: string;
}

export interface ErrorEvent {
  id: string;
  at: string;
  endpoint: string;
  message: string;
  statusCode: number;
  count: number;
}

export interface SlowRequest {
  id: string;
  endpoint: string;
  durationMs: number;
  at: string;
  region: string;
}

export interface Invoice {
  id: string;
  period: string;
  amount: number;
  status: "Paid" | "Open" | "Failed";
  issuedAt: string;
}

export interface DeploymentApproval {
  id: string;
  initiator: string;
  project: string;
  branch: string;
  environment: "production" | "staging";
  requestedAt: string;
  status: ApprovalStatus;
}

// ---- Current user ----
export const currentUser = {
  name: "Allan Mbuthia",
  handle: "allan.mbuthia.nganga",
  role: "Owner",
  org: "Siohlime Group",
  initials: "AM",
};

// ---- Dashboard rollups ----
export const dashboard = {
  totalDeployments: 142,
  liveDeployments: 124,
  deployingNow: 3,
  failedDeployments: 5,
  totalRuns: 2_847,
  passingRate: 96.4,
  activeDomains: 38,
  monthlyUsageUsd: 412.55,
  alerts: 5,
  // Anchor metric
  buildMinutesUsed: 8_412,
  buildMinutesIncluded: 10_000,
  egressGb: 184.2,
  // Charts
  byFramework: [
    { name: "Next.js", value: 48 },
    { name: "Vite / React", value: 36 },
    { name: "Node API", value: 22 },
    { name: "Python", value: 14 },
    { name: "Rust", value: 8 },
    { name: "Go", value: 6 },
  ],
  weeklyFlow: [
    { label: "Mon", deploys: 22, failed: 1 },
    { label: "Tue", deploys: 31, failed: 2 },
    { label: "Wed", deploys: 28, failed: 0 },
    { label: "Thu", deploys: 36, failed: 3 },
    { label: "Fri", deploys: 41, failed: 1 },
    { label: "Sat", deploys: 12, failed: 0 },
    { label: "Sun", deploys: 9, failed: 0 },
  ],
  monthOverMonth: {
    deployments: 12,
    runs: 8,
    passing: 1.4,
    domains: 4,
    usage: -6,
    alerts: -3,
  },
};

// ---- Deployments ----
export const deployments: Deployment[] = [
  { id: "dep_001", name: "ndutas-birthday", branch: "main", status: "Live", framework: "Next.js", commit: "da3587b", author: "allan.mbuthia", region: "fra1", buildSeconds: 42, deployedAt: "2026-06-17T14:22:00" },
  { id: "dep_002", name: "marigold-store", branch: "main", status: "Live", framework: "Vite / React", commit: "dce0cec", author: "j.mwangi", region: "iad1", buildSeconds: 38, deployedAt: "2026-06-15T11:04:00" },
  { id: "dep_003", name: "marigold-store", branch: "preview/cart", status: "Deploying", framework: "Vite / React", commit: "fbf4dfe", author: "j.mwangi", region: "iad1", buildSeconds: 0, deployedAt: "2026-06-21T09:31:00" },
  { id: "dep_004", name: "esatuk-api", branch: "main", status: "Live", framework: "Node API", commit: "16fa59e", author: "p.kariuki", region: "fra1", buildSeconds: 21, deployedAt: "2026-06-14T08:10:00" },
  { id: "dep_005", name: "tujenge-ml", branch: "main", status: "Failed", framework: "Python", commit: "9c2210d", author: "w.kamau", region: "fra1", buildSeconds: 124, deployedAt: "2026-06-20T22:48:00" },
  { id: "dep_006", name: "edge-router", branch: "main", status: "Live", framework: "Rust", commit: "44aa901", author: "p.kariuki", region: "sin1", buildSeconds: 187, deployedAt: "2026-06-19T17:02:00" },
  { id: "dep_007", name: "savannah-docs", branch: "main", status: "Live", framework: "Next.js", commit: "7712ac0", author: "allan.mbuthia", region: "iad1", buildSeconds: 31, deployedAt: "2026-06-18T13:55:00" },
  { id: "dep_008", name: "billing-svc", branch: "feat/invoices", status: "Queued", framework: "Go", commit: "112bfa3", author: "n.otieno", region: "fra1", buildSeconds: 0, deployedAt: "2026-06-21T09:42:00" },
  { id: "dep_009", name: "auth-gateway", branch: "main", status: "Live", framework: "Go", commit: "ee882f1", author: "n.otieno", region: "fra1", buildSeconds: 28, deployedAt: "2026-06-13T07:33:00" },
  { id: "dep_010", name: "ops-dashboard", branch: "main", status: "Failed", framework: "SvelteKit", commit: "5a01ccd", author: "l.wairimu", region: "iad1", buildSeconds: 56, deployedAt: "2026-06-20T11:18:00" },
];

// ---- Pipelines ----
export const pipelines: Pipeline[] = [
  { id: "pl_001", name: "ndutas-birthday · ci", branch: "main", status: "Passing", runs: 184, passingRate: 98.4, lastRunAt: "2026-06-21T08:12:00", durationSeconds: 62 },
  { id: "pl_002", name: "marigold-store · ci", branch: "main", status: "Passing", runs: 412, passingRate: 96.1, lastRunAt: "2026-06-21T09:01:00", durationSeconds: 71 },
  { id: "pl_003", name: "esatuk-api · test", branch: "main", status: "Passing", runs: 226, passingRate: 99.5, lastRunAt: "2026-06-21T07:48:00", durationSeconds: 24 },
  { id: "pl_004", name: "tujenge-ml · train", branch: "main", status: "Failing", runs: 88, passingRate: 71.5, lastRunAt: "2026-06-20T22:46:00", durationSeconds: 612 },
  { id: "pl_005", name: "edge-router · build", branch: "main", status: "Passing", runs: 53, passingRate: 100, lastRunAt: "2026-06-19T17:00:00", durationSeconds: 188 },
  { id: "pl_006", name: "billing-svc · integration", branch: "feat/invoices", status: "Running", runs: 14, passingRate: 92.8, lastRunAt: "2026-06-21T09:44:00", durationSeconds: 0 },
  { id: "pl_007", name: "auth-gateway · ci", branch: "main", status: "Passing", runs: 301, passingRate: 97.6, lastRunAt: "2026-06-21T05:11:00", durationSeconds: 33 },
  { id: "pl_008", name: "ops-dashboard · e2e", branch: "main", status: "Failing", runs: 67, passingRate: 78.2, lastRunAt: "2026-06-20T11:14:00", durationSeconds: 248 },
];

// ---- Workflows ----
export const workflows: Workflow[] = [
  { id: "wf_001", name: "Deploy on push to main", trigger: "On Push", target: "All production projects", lastRunAt: "2026-06-21T09:31:00", status: "Active", runsThisWeek: 142 },
  { id: "wf_002", name: "Run tests on PR", trigger: "On PR", target: "marigold-store, esatuk-api", lastRunAt: "2026-06-21T08:14:00", status: "Active", runsThisWeek: 38 },
  { id: "wf_003", name: "Nightly DB backup", trigger: "Scheduled", target: "billing-svc, auth-gateway", lastRunAt: "2026-06-21T02:00:00", status: "Active", runsThisWeek: 7 },
  { id: "wf_004", name: "Alert on failed deploy", trigger: "On Push", target: "All projects", lastRunAt: "2026-06-20T22:48:00", status: "Active", runsThisWeek: 5 },
  { id: "wf_005", name: "Sync env vars from vault", trigger: "Manual", target: "All production projects", lastRunAt: "2026-06-18T15:22:00", status: "Paused", runsThisWeek: 0 },
];

// ---- Domains ----
export const domains: Domain[] = [
  { id: "dom_001", domain: "savannahcloud.com", status: "Active", dnsStatus: "Verified", sslStatus: "Issued", linkedProject: "savannah-docs", addedAt: "2025-11-04" },
  { id: "dom_002", domain: "ndutasbirthday.com", status: "Active", dnsStatus: "Verified", sslStatus: "Issued", linkedProject: "ndutas-birthday", addedAt: "2026-05-30" },
  { id: "dom_003", domain: "shop.marigold.co", status: "Active", dnsStatus: "Verified", sslStatus: "Renewing", linkedProject: "marigold-store", addedAt: "2026-03-18" },
  { id: "dom_004", domain: "api.esatuk.io", status: "Active", dnsStatus: "Verified", sslStatus: "Issued", linkedProject: "esatuk-api", addedAt: "2026-02-22" },
  { id: "dom_005", domain: "ml.tujenge.dev", status: "Pending", dnsStatus: "Pending", sslStatus: "Issued", linkedProject: "tujenge-ml", addedAt: "2026-06-20" },
  { id: "dom_006", domain: "preview.savannah.dev", status: "Error", dnsStatus: "Misconfigured", sslStatus: "Failed", linkedProject: "ops-dashboard", addedAt: "2026-06-15" },
];

// ---- Infrastructure ----
export const infrastructure = {
  activeInstances: 18,
  avgCpu: 42,
  avgMemory: 61,
  networkIoMbps: 184,
  instances: [
    { id: "in_001", name: "edge-fra-01", region: "fra1", status: "Healthy", cpu: 38, memory: 54, vcpu: 4, ramGb: 8, uptimeDays: 84 },
    { id: "in_002", name: "edge-iad-01", region: "iad1", status: "Healthy", cpu: 41, memory: 62, vcpu: 4, ramGb: 8, uptimeDays: 84 },
    { id: "in_003", name: "edge-sin-01", region: "sin1", status: "Healthy", cpu: 29, memory: 48, vcpu: 4, ramGb: 8, uptimeDays: 42 },
    { id: "in_004", name: "worker-fra-02", region: "fra1", status: "Degraded", cpu: 78, memory: 81, vcpu: 8, ramGb: 16, uptimeDays: 21 },
    { id: "in_005", name: "worker-iad-02", region: "iad1", status: "Healthy", cpu: 44, memory: 58, vcpu: 8, ramGb: 16, uptimeDays: 56 },
    { id: "in_006", name: "db-primary-fra", region: "fra1", status: "Healthy", cpu: 52, memory: 67, vcpu: 16, ramGb: 64, uptimeDays: 142 },
    { id: "in_007", name: "db-replica-iad", region: "iad1", status: "Healthy", cpu: 33, memory: 59, vcpu: 16, ramGb: 64, uptimeDays: 142 },
    { id: "in_008", name: "cache-fra-01", region: "fra1", status: "Offline", cpu: 0, memory: 0, vcpu: 2, ramGb: 4, uptimeDays: 0 },
  ] as Instance[],
};

// ---- Monitoring ----
export const monitoring = {
  requestRate: 14_220,
  errorRate: 0.42,
  p95LatencyMs: 184,
  uptimePercent: 99.984,
  latencySeries: [
    { t: "00:00", p50: 84, p95: 162 },
    { t: "03:00", p50: 78, p95: 158 },
    { t: "06:00", p50: 92, p95: 188 },
    { t: "09:00", p50: 118, p95: 224 },
    { t: "12:00", p50: 132, p95: 248 },
    { t: "15:00", p50: 124, p95: 232 },
    { t: "18:00", p50: 108, p95: 204 },
    { t: "21:00", p50: 96, p95: 184 },
  ],
  errors: [
    { id: "er_001", at: "2026-06-21T09:42:00", endpoint: "POST /api/checkout", message: "Stripe webhook timeout", statusCode: 504, count: 4 },
    { id: "er_002", at: "2026-06-21T09:18:00", endpoint: "GET /api/users/:id", message: "Database connection refused", statusCode: 500, count: 12 },
    { id: "er_003", at: "2026-06-21T08:51:00", endpoint: "POST /api/auth/login", message: "Rate limit exceeded", statusCode: 429, count: 38 },
    { id: "er_004", at: "2026-06-21T07:22:00", endpoint: "GET /api/orders", message: "Unhandled promise rejection", statusCode: 500, count: 2 },
  ] as ErrorEvent[],
  slowRequests: [
    { id: "sr_001", endpoint: "GET /api/reports/export", durationMs: 4_812, at: "2026-06-21T09:31:00", region: "fra1" },
    { id: "sr_002", endpoint: "POST /api/ml/predict", durationMs: 3_244, at: "2026-06-21T09:14:00", region: "iad1" },
    { id: "sr_003", endpoint: "GET /api/search", durationMs: 1_948, at: "2026-06-21T08:58:00", region: "sin1" },
    { id: "sr_004", endpoint: "POST /api/upload", durationMs: 1_612, at: "2026-06-21T08:42:00", region: "fra1" },
  ] as SlowRequest[],
};

// ---- API keys ----
export const apiKeys: ApiKey[] = [
  { id: "k_001", name: "Production deploy hook", scope: "Write", prefix: "sk_live_8x4Y…", createdAt: "2026-01-12", lastUsedAt: "2026-06-21T09:31:00", createdBy: "allan.mbuthia" },
  { id: "k_002", name: "Read-only metrics", scope: "Read", prefix: "sk_live_2aBz…", createdAt: "2026-03-04", lastUsedAt: "2026-06-21T07:14:00", createdBy: "j.mwangi" },
  { id: "k_003", name: "CLI · allan local", scope: "Admin", prefix: "sk_live_91Lm…", createdAt: "2025-12-02", lastUsedAt: "2026-06-20T22:48:00", createdBy: "allan.mbuthia" },
  { id: "k_004", name: "Status page poller", scope: "Read", prefix: "sk_live_pp01…", createdAt: "2026-05-18", lastUsedAt: "2026-06-21T09:44:00", createdBy: "n.otieno" },
];

// ---- Pending deployment approvals ----
export const deploymentApprovals: DeploymentApproval[] = [
  { id: "ap_001", initiator: "j.mwangi", project: "marigold-store", branch: "preview/cart", environment: "production", requestedAt: "2026-06-21T09:32:00", status: "Pending" },
  { id: "ap_002", initiator: "n.otieno", project: "billing-svc", branch: "feat/invoices", environment: "production", requestedAt: "2026-06-21T09:42:00", status: "Pending" },
  { id: "ap_003", initiator: "w.kamau", project: "tujenge-ml", branch: "main", environment: "staging", requestedAt: "2026-06-21T08:18:00", status: "Pending" },
];

// ---- Billing ----
export const billing = {
  plan: "Team",
  planSeatPriceUsd: 20,
  seats: 8,
  renewalDate: "2026-07-15",
  savedThisMonthUsd: 25_999,
  card: {
    brand: "Mastercard",
    holder: "Allan Mbuthia",
    number: "4562 1122 4595 7852",
    expires: "09/29",
  },
  upcoming: [
    { id: "up_001", label: "Team seats", detail: "Savannah Cloud · monthly", amount: 160, dueAt: "2026-07-15" },
    { id: "up_002", label: "Edge overage", detail: "Bandwidth · metered", amount: 45, dueAt: "2026-07-15" },
  ],
  spendSeries: [
    { label: "May", value: 388 },
    { label: "June", value: 402 },
    { label: "July", value: 366 },
    { label: "Aug", value: 431 },
    { label: "Sep", value: 398 },
    { label: "Oct", value: 452 },
    { label: "Nov", value: 412 },
  ],
  planCompletionPct: 75,
  transactions: [
    { id: "tx_001", label: "Build minutes", at: "2026-06-05T10:00:00", amount: 300 },
    { id: "tx_002", label: "Bandwidth", at: "2026-06-12T10:00:00", amount: 45 },
    { id: "tx_003", label: "Team seats", at: "2026-06-23T12:00:00", amount: 125 },
    { id: "tx_004", label: "Object storage", at: "2026-06-27T09:45:00", amount: 90 },
    { id: "tx_005", label: "Edge functions", at: "2026-06-28T10:20:00", amount: 62 },
  ],
  usage: {
    buildMinutes: { used: 8_412, included: 10_000 },
    bandwidthGb: { used: 184.2, included: 500 },
    edgeInvocationsMillions: { used: 14.2, included: 50 },
    serverlessSecondsThousands: { used: 312, included: 1_000 },
  },

  invoices: [
    { id: "inv_2026_06", period: "Jun 2026", amount: 412.55, status: "Open", issuedAt: "2026-06-15" },
    { id: "inv_2026_05", period: "May 2026", amount: 438.12, status: "Paid", issuedAt: "2026-05-15" },
    { id: "inv_2026_04", period: "Apr 2026", amount: 401.88, status: "Paid", issuedAt: "2026-04-15" },
    { id: "inv_2026_03", period: "Mar 2026", amount: 392.40, status: "Paid", issuedAt: "2026-03-15" },
    { id: "inv_2026_02", period: "Feb 2026", amount: 388.10, status: "Paid", issuedAt: "2026-02-15" },
  ] as Invoice[],
};
