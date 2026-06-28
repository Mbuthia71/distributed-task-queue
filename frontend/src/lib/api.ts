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
  org: "Savannah Cloud",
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

// =====================================================================
// EXPANSION — categorized resource data (Compute, Networking, Security,
// Storage, Observability, AI, Developer, Organization)
// =====================================================================

// ---- Compute ----
export const compute = {
  totalApps: 86,
  edgeFunctions: 312,
  containerCount: 24,
  workerCount: 14,
  scheduledJobs: 38,
  invocations24h: 18_420_000,
  applications: [
    { id: "ap_001", name: "ndutas-birthday", runtime: "Node 20", region: "fra1", status: "Live", requests24h: 124_220, p95Ms: 142 },
    { id: "ap_002", name: "marigold-store", runtime: "Bun 1.2", region: "iad1", status: "Live", requests24h: 482_310, p95Ms: 184 },
    { id: "ap_003", name: "esatuk-api", runtime: "Node 20", region: "fra1", status: "Live", requests24h: 1_244_812, p95Ms: 96 },
    { id: "ap_004", name: "tujenge-ml", runtime: "Python 3.12", region: "fra1", status: "Degraded", requests24h: 8_412, p95Ms: 612 },
    { id: "ap_005", name: "edge-router", runtime: "Rust 1.80", region: "sin1", status: "Live", requests24h: 2_911_244, p95Ms: 22 },
    { id: "ap_006", name: "savannah-docs", runtime: "Node 20", region: "iad1", status: "Live", requests24h: 84_220, p95Ms: 108 },
    { id: "ap_007", name: "billing-svc", runtime: "Go 1.23", region: "fra1", status: "Live", requests24h: 124_948, p95Ms: 68 },
    { id: "ap_008", name: "auth-gateway", runtime: "Go 1.23", region: "fra1", status: "Live", requests24h: 982_211, p95Ms: 44 },
  ],
  functions: [
    { id: "fn_001", name: "image-resize", invocations: 4_212_000, avgMs: 84, errors: 12, region: "global" },
    { id: "fn_002", name: "geo-redirect", invocations: 8_911_244, avgMs: 6, errors: 0, region: "global" },
    { id: "fn_003", name: "stripe-webhook", invocations: 124_812, avgMs: 142, errors: 4, region: "fra1" },
    { id: "fn_004", name: "send-receipt-email", invocations: 84_220, avgMs: 312, errors: 1, region: "fra1" },
    { id: "fn_005", name: "auth-token-refresh", invocations: 2_412_300, avgMs: 28, errors: 0, region: "global" },
    { id: "fn_006", name: "search-rank", invocations: 1_244_822, avgMs: 188, errors: 8, region: "iad1" },
  ],
  containers: [
    { id: "ct_001", name: "ml-inference", image: "savannah/ml-infer:1.4", status: "Running", cpu: 64, mem: 72, replicas: 4, region: "fra1" },
    { id: "ct_002", name: "video-transcoder", image: "savannah/ffmpeg:6.1", status: "Running", cpu: 88, mem: 68, replicas: 6, region: "iad1" },
    { id: "ct_003", name: "queue-worker", image: "savannah/queue:2.0", status: "Running", cpu: 32, mem: 41, replicas: 3, region: "fra1" },
    { id: "ct_004", name: "pdf-render", image: "savannah/pdf:1.2", status: "Scaling", cpu: 54, mem: 60, replicas: 2, region: "sin1" },
    { id: "ct_005", name: "data-ingestor", image: "savannah/ingest:3.1", status: "Failed", cpu: 0, mem: 0, replicas: 0, region: "fra1" },
  ],
  workers: [
    { id: "wk_001", name: "edge-auth", region: "global", invocations: 18_244_000, errors: 12, cpuMs: 0.8 },
    { id: "wk_002", name: "geo-router", region: "global", invocations: 28_911_244, errors: 0, cpuMs: 0.4 },
    { id: "wk_003", name: "ab-test-splitter", region: "global", invocations: 4_212_000, errors: 2, cpuMs: 0.6 },
    { id: "wk_004", name: "bot-filter", region: "global", invocations: 12_411_080, errors: 88, cpuMs: 1.2 },
  ],
  schedules: [
    { id: "sc_001", name: "nightly-db-backup", cron: "0 2 * * *", lastRun: "2026-06-21T02:00:00Z", nextRun: "2026-06-22T02:00:00Z", status: "Active" },
    { id: "sc_002", name: "weekly-billing-report", cron: "0 6 * * MON", lastRun: "2026-06-16T06:00:00Z", nextRun: "2026-06-23T06:00:00Z", status: "Active" },
    { id: "sc_003", name: "hourly-cache-warm", cron: "0 * * * *", lastRun: "2026-06-21T09:00:00Z", nextRun: "2026-06-21T10:00:00Z", status: "Active" },
    { id: "sc_004", name: "monthly-invoice-batch", cron: "0 0 1 * *", lastRun: "2026-06-01T00:00:00Z", nextRun: "2026-07-01T00:00:00Z", status: "Active" },
    { id: "sc_005", name: "stale-session-cleanup", cron: "*/15 * * * *", lastRun: "2026-06-21T09:45:00Z", nextRun: "2026-06-21T10:00:00Z", status: "Paused" },
  ],
};

// ---- Networking ----
export const networking = {
  totalDomains: 38,
  dnsRecords: 412,
  loadBalancers: 6,
  apiGateways: 4,
  tunnels: 12,
  trafficGbps: 4.82,
  requestsPerSec: 142_088,
  dnsRecordsList: [
    { id: "dn_001", domain: "savannahcloud.com", type: "A", value: "76.76.21.21", ttl: 300, proxied: true },
    { id: "dn_002", domain: "savannahcloud.com", type: "AAAA", value: "2606:4700::6810:84e5", ttl: 300, proxied: true },
    { id: "dn_003", domain: "savannahcloud.com", type: "MX", value: "mx.savannahcloud.com", ttl: 3600, proxied: false },
    { id: "dn_004", domain: "api.esatuk.io", type: "CNAME", value: "esatuk-api.savannah.app", ttl: 300, proxied: true },
    { id: "dn_005", domain: "shop.marigold.co", type: "A", value: "76.76.21.22", ttl: 300, proxied: true },
    { id: "dn_006", domain: "ndutasbirthday.com", type: "TXT", value: "v=spf1 include:_spf...", ttl: 3600, proxied: false },
    { id: "dn_007", domain: "ml.tujenge.dev", type: "CNAME", value: "tujenge-ml.savannah.app", ttl: 300, proxied: true },
    { id: "dn_008", domain: "savannahcloud.com", type: "TXT", value: "google-site-verification=...", ttl: 3600, proxied: false },
  ],
  loadBalancersList: [
    { id: "lb_001", name: "prod-edge-lb", algorithm: "Geo + Round Robin", backends: 12, healthy: 12, traffic: "1.2 Gbps", region: "global" },
    { id: "lb_002", name: "api-gateway-lb", algorithm: "Least Connection", backends: 8, healthy: 8, traffic: "812 Mbps", region: "global" },
    { id: "lb_003", name: "ml-inference-lb", algorithm: "Weighted", backends: 4, healthy: 3, traffic: "284 Mbps", region: "fra1" },
    { id: "lb_004", name: "billing-lb", algorithm: "Round Robin", backends: 3, healthy: 3, traffic: "102 Mbps", region: "fra1" },
  ],
  apiGatewaysList: [
    { id: "ag_001", name: "public-api-v1", endpoints: 124, requests24h: 18_244_000, p95Ms: 84, errorRate: 0.02 },
    { id: "ag_002", name: "internal-api", endpoints: 88, requests24h: 4_812_000, p95Ms: 42, errorRate: 0.01 },
    { id: "ag_003", name: "partner-api", endpoints: 42, requests24h: 244_000, p95Ms: 188, errorRate: 0.04 },
    { id: "ag_004", name: "admin-api", endpoints: 28, requests24h: 18_400, p95Ms: 124, errorRate: 0.00 },
  ],
  tunnelsList: [
    { id: "tn_001", name: "office-fra-tunnel", target: "10.0.1.0/24", status: "Connected", uptime: "42d", traffic: "12 GB" },
    { id: "tn_002", name: "office-nbo-tunnel", target: "10.0.2.0/24", status: "Connected", uptime: "84d", traffic: "8 GB" },
    { id: "tn_003", name: "dev-laptops", target: "100.64.0.0/16", status: "Connected", uptime: "12d", traffic: "412 MB" },
    { id: "tn_004", name: "partner-bank-tunnel", target: "172.16.0.0/24", status: "Reconnecting", uptime: "—", traffic: "0 B" },
  ],
  trafficSeries: [
    { t: "00:00", req: 88_200, blocked: 1_240 },
    { t: "03:00", req: 64_100, blocked: 880 },
    { t: "06:00", req: 92_400, blocked: 2_100 },
    { t: "09:00", req: 148_200, blocked: 3_420 },
    { t: "12:00", req: 162_800, blocked: 2_980 },
    { t: "15:00", req: 158_100, blocked: 2_640 },
    { t: "18:00", req: 134_900, blocked: 2_140 },
    { t: "21:00", req: 112_300, blocked: 1_820 },
  ],
};

// ---- Security ----
export const security = {
  threatsBlocked24h: 184_220,
  ddosMitigated: 12,
  ratelimitHits: 48_122,
  botRequestsBlocked: 312_044,
  sslIssued: 38,
  wafRules: 142,
  firewallRules: [
    { id: "fw_001", name: "Block known TOR exit nodes", action: "Block", scope: "Global", hits24h: 4_220, priority: 1 },
    { id: "fw_002", name: "Allow office IPs to /admin", action: "Allow", scope: "savannahcloud.com", hits24h: 184, priority: 2 },
    { id: "fw_003", name: "Challenge non-US to /checkout", action: "Challenge", scope: "shop.marigold.co", hits24h: 11_022, priority: 3 },
    { id: "fw_004", name: "Block SQLi patterns", action: "Block", scope: "Global", hits24h: 8_241, priority: 4 },
    { id: "fw_005", name: "Block scrapers (UA)", action: "Block", scope: "Global", hits24h: 124_080, priority: 5 },
    { id: "fw_006", name: "Country block: ZW, BY", action: "Block", scope: "api.esatuk.io", hits24h: 222, priority: 6 },
  ],
  ddosEvents: [
    { id: "dd_001", target: "savannahcloud.com", peakGbps: 84.2, durationMin: 12, mitigated: true, at: "2026-06-21T03:14:00Z" },
    { id: "dd_002", target: "api.esatuk.io", peakGbps: 22.1, durationMin: 4, mitigated: true, at: "2026-06-20T18:42:00Z" },
    { id: "dd_003", target: "shop.marigold.co", peakGbps: 188.4, durationMin: 28, mitigated: true, at: "2026-06-19T11:02:00Z" },
    { id: "dd_004", target: "ml.tujenge.dev", peakGbps: 6.4, durationMin: 2, mitigated: true, at: "2026-06-18T08:11:00Z" },
  ],
  rateLimits: [
    { id: "rl_001", name: "Login attempts", target: "/api/auth/login", limit: "5 / min / IP", action: "Challenge", hits24h: 12_440 },
    { id: "rl_002", name: "Checkout flood", target: "/api/checkout", limit: "10 / min / IP", action: "Block", hits24h: 2_810 },
    { id: "rl_003", name: "Search API", target: "/api/search", limit: "60 / min / key", action: "Throttle", hits24h: 18_240 },
    { id: "rl_004", name: "Admin actions", target: "/admin/*", limit: "120 / min / user", action: "Block", hits24h: 88 },
  ],
  botSignals: [
    { id: "bt_001", category: "Search engines", verdict: "Allow", requests24h: 1_244_812, share: 18 },
    { id: "bt_002", category: "AI scrapers (GPTBot, Claude)", verdict: "Challenge", requests24h: 412_044, share: 6 },
    { id: "bt_003", category: "SEO crawlers", verdict: "Allow", requests24h: 244_000, share: 3 },
    { id: "bt_004", category: "Credential stuffers", verdict: "Block", requests24h: 188_412, share: 2 },
    { id: "bt_005", category: "Headless browsers", verdict: "Challenge", requests24h: 84_200, share: 1 },
  ],
  threats: [
    { id: "th_001", type: "Credential stuffing", target: "/api/auth/login", severity: "High", count: 12_440, at: "2026-06-21T08:42:00Z" },
    { id: "th_002", type: "Layer 7 DDoS", target: "shop.marigold.co", severity: "Critical", count: 2_812_000, at: "2026-06-19T11:02:00Z" },
    { id: "th_003", type: "SQL injection attempt", target: "/api/search", severity: "High", count: 412, at: "2026-06-20T22:18:00Z" },
    { id: "th_004", type: "Path traversal", target: "/static/*", severity: "Medium", count: 1_244, at: "2026-06-21T07:31:00Z" },
    { id: "th_005", type: "XSS payload", target: "/contact", severity: "Medium", count: 84, at: "2026-06-21T05:14:00Z" },
  ],
  certificates: [
    { id: "ct_001", domain: "savannahcloud.com", issuer: "Let's Encrypt", expires: "2026-09-12", autoRenew: true, status: "Active" },
    { id: "ct_002", domain: "ndutasbirthday.com", issuer: "Let's Encrypt", expires: "2026-08-28", autoRenew: true, status: "Active" },
    { id: "ct_003", domain: "shop.marigold.co", issuer: "Let's Encrypt", expires: "2026-07-04", autoRenew: true, status: "Renewing" },
    { id: "ct_004", domain: "api.esatuk.io", issuer: "Let's Encrypt", expires: "2026-09-22", autoRenew: true, status: "Active" },
    { id: "ct_005", domain: "preview.savannah.dev", issuer: "Let's Encrypt", expires: "2026-06-30", autoRenew: false, status: "Expiring" },
  ],
};

// ---- Storage ----
export const storage = {
  totalGb: 8_412,
  databases: 12,
  bucketCount: 24,
  kvNamespaces: 18,
  objects: 4_812_244,
  databasesList: [
    { id: "db_001", name: "billing-primary", engine: "PostgreSQL 16", region: "fra1", sizeGb: 142, connections: 84, status: "Healthy" },
    { id: "db_002", name: "auth-primary", engine: "PostgreSQL 16", region: "fra1", sizeGb: 28, connections: 42, status: "Healthy" },
    { id: "db_003", name: "marigold-store-db", engine: "PostgreSQL 16", region: "iad1", sizeGb: 312, connections: 124, status: "Healthy" },
    { id: "db_004", name: "tujenge-vectors", engine: "MySQL 8", region: "fra1", sizeGb: 84, connections: 12, status: "Degraded" },
    { id: "db_005", name: "ops-analytics", engine: "ClickHouse 24", region: "fra1", sizeGb: 1_842, connections: 8, status: "Healthy" },
    { id: "db_006", name: "session-cache", engine: "Redis 7", region: "global", sizeGb: 18, connections: 412, status: "Healthy" },
  ],
  buckets: [
    { id: "bk_001", name: "marigold-product-images", region: "iad1", objects: 482_000, sizeGb: 412, public: true },
    { id: "bk_002", name: "tujenge-training-data", region: "fra1", objects: 1_244_000, sizeGb: 2_840, public: false },
    { id: "bk_003", name: "billing-receipts", region: "fra1", objects: 184_212, sizeGb: 84, public: false },
    { id: "bk_004", name: "savannah-docs-assets", region: "global", objects: 8_412, sizeGb: 12, public: true },
    { id: "bk_005", name: "ml-model-weights", region: "fra1", objects: 412, sizeGb: 924, public: false },
    { id: "bk_006", name: "user-uploads", region: "iad1", objects: 2_912_244, sizeGb: 4_140, public: false },
  ],
  kv: [
    { id: "kv_001", namespace: "feature-flags", keys: 412, region: "global", reads24h: 18_244_000, writes24h: 124 },
    { id: "kv_002", namespace: "ab-test-buckets", keys: 8_412, region: "global", reads24h: 12_244_000, writes24h: 4_240 },
    { id: "kv_003", namespace: "geo-cache", keys: 244, region: "global", reads24h: 28_911_000, writes24h: 12 },
    { id: "kv_004", namespace: "rate-limit-counters", keys: 184_212, region: "global", reads24h: 84_244_000, writes24h: 84_244_000 },
    { id: "kv_005", namespace: "session-metadata", keys: 412_000, region: "global", reads24h: 4_212_000, writes24h: 412_000 },
  ],
  backups: [
    { id: "bp_001", source: "billing-primary", type: "Daily", sizeGb: 142, age: "6h", status: "Verified" },
    { id: "bp_002", source: "auth-primary", type: "Daily", sizeGb: 28, age: "6h", status: "Verified" },
    { id: "bp_003", source: "marigold-store-db", type: "Hourly", sizeGb: 312, age: "1h", status: "Verified" },
    { id: "bp_004", source: "ops-analytics", type: "Weekly", sizeGb: 1_842, age: "2d", status: "Verified" },
    { id: "bp_005", source: "user-uploads", type: "Continuous", sizeGb: 4_140, age: "<1m", status: "Streaming" },
  ],
};

// ---- Observability (extension of monitoring) ----
export const observability = {
  metricsCount: 4_812,
  logsPerSec: 12_244,
  tracesPerMin: 84_220,
  openIncidents: 2,
  alertsActive: 5,
  uptimePercent: 99.984,
  logs: [
    { id: "lg_001", at: "2026-06-21T09:58:00Z", level: "error", service: "billing-svc", message: "Stripe webhook timeout after 30s" },
    { id: "lg_002", at: "2026-06-21T09:57:00Z", level: "warn", service: "marigold-store", message: "Slow query: products listing (1.8s)" },
    { id: "lg_003", at: "2026-06-21T09:56:00Z", level: "info", service: "edge-router", message: "Healthcheck passed for sin1" },
    { id: "lg_004", at: "2026-06-21T09:56:00Z", level: "error", service: "tujenge-ml", message: "OOM killed: inference worker pid 4421" },
    { id: "lg_005", at: "2026-06-21T09:55:00Z", level: "info", service: "auth-gateway", message: "Token refresh succeeded for user 18244" },
    { id: "lg_006", at: "2026-06-21T09:54:00Z", level: "warn", service: "billing-svc", message: "Rate limit triggered on /api/checkout (10/min)" },
    { id: "lg_007", at: "2026-06-21T09:53:00Z", level: "info", service: "ndutas-birthday", message: "Build complete in 42s (commit da3587b)" },
  ],
  traces: [
    { id: "tr_001", endpoint: "POST /api/checkout", durationMs: 412, spans: 12, errorSpans: 1, at: "2026-06-21T09:58:00Z" },
    { id: "tr_002", endpoint: "GET /api/products", durationMs: 188, spans: 8, errorSpans: 0, at: "2026-06-21T09:57:00Z" },
    { id: "tr_003", endpoint: "POST /api/auth/login", durationMs: 84, spans: 4, errorSpans: 0, at: "2026-06-21T09:56:00Z" },
    { id: "tr_004", endpoint: "POST /api/ml/predict", durationMs: 3_244, spans: 24, errorSpans: 2, at: "2026-06-21T09:55:00Z" },
    { id: "tr_005", endpoint: "GET /api/search", durationMs: 1_948, spans: 14, errorSpans: 0, at: "2026-06-21T09:54:00Z" },
  ],
  alerts: [
    { id: "al_001", name: "High error rate (billing-svc)", severity: "Critical", target: "billing-svc", state: "Firing", since: "2026-06-21T09:42:00Z" },
    { id: "al_002", name: "DB connections > 80% (marigold-store-db)", severity: "High", target: "marigold-store-db", state: "Firing", since: "2026-06-21T09:14:00Z" },
    { id: "al_003", name: "P95 latency > 500ms (tujenge-ml)", severity: "High", target: "tujenge-ml", state: "Firing", since: "2026-06-21T08:48:00Z" },
    { id: "al_004", name: "SSL cert expiring (preview.savannah.dev)", severity: "Medium", target: "preview.savannah.dev", state: "Pending", since: "2026-06-20T00:00:00Z" },
    { id: "al_005", name: "Disk usage > 70% (ops-analytics)", severity: "Medium", target: "ops-analytics", state: "Pending", since: "2026-06-19T14:00:00Z" },
  ],
  incidents: [
    { id: "in_001", title: "Checkout failures spike (marigold-store)", severity: "Major", status: "Investigating", opened: "2026-06-21T09:14:00Z", commander: "allan.mbuthia" },
    { id: "in_002", title: "ML inference OOM loop (tujenge-ml)", severity: "Major", status: "Identified", opened: "2026-06-21T08:48:00Z", commander: "w.kamau" },
    { id: "in_003", title: "DNS propagation delay (preview.savannah.dev)", severity: "Minor", status: "Monitoring", opened: "2026-06-20T18:42:00Z", commander: "n.otieno" },
    { id: "in_004", title: "Egress spike — DDoS on shop.marigold.co", severity: "Major", status: "Resolved", opened: "2026-06-19T11:02:00Z", commander: "p.kariuki" },
  ],
  statusPages: [
    { id: "sp_001", name: "Savannah Cloud Status", url: "status.savannahcloud.com", services: 12, subscribers: 4_220, lastIncident: "2026-06-19T11:02:00Z" },
    { id: "sp_002", name: "Marigold Status", url: "status.marigold.co", services: 6, subscribers: 882, lastIncident: "2026-06-21T09:14:00Z" },
    { id: "sp_003", name: "Esatuk Public API", url: "status.esatuk.io", services: 4, subscribers: 244, lastIncident: "2026-06-12T14:08:00Z" },
  ],
};

// ---- AI Platform ----
export const ai = {
  modelsDeployed: 14,
  gatewayRequests24h: 1_244_820,
  agentsRunning: 8,
  vectorStoreCount: 6,
  inferenceErrors24h: 124,
  tokensUsed24hMillions: 184.2,
  models: [
    { id: "mdl_001", name: "savannah-chat-3", family: "LLM", size: "7B", region: "fra1", requests24h: 412_220, latencyMs: 312, status: "Live" },
    { id: "mdl_002", name: "savannah-chat-3-pro", family: "LLM", size: "70B", region: "fra1", requests24h: 184_212, latencyMs: 884, status: "Live" },
    { id: "mdl_003", name: "savannah-embed", family: "Embedding", size: "1.2B", region: "global", requests24h: 412_088, latencyMs: 28, status: "Live" },
    { id: "mdl_004", name: "savannah-vision", family: "Multimodal", size: "13B", region: "iad1", requests24h: 18_244, latencyMs: 612, status: "Live" },
    { id: "mdl_005", name: "savannah-tts", family: "Audio", size: "800M", region: "fra1", requests24h: 8_412, latencyMs: 442, status: "Live" },
    { id: "mdl_006", name: "savannah-whisper", family: "Audio", size: "1.5B", region: "fra1", requests24h: 12_088, latencyMs: 1_212, status: "Beta" },
    { id: "mdl_007", name: "custom-marigold-rec", family: "Fine-tune", size: "1.2B", region: "iad1", requests24h: 184_022, latencyMs: 88, status: "Live" },
  ],
  gateway: [
    { id: "gw_001", provider: "OpenAI", requests24h: 412_220, errors: 12, spend: 84.22, cached: 28 },
    { id: "gw_002", provider: "Anthropic", requests24h: 244_812, errors: 4, spend: 142.44, cached: 18 },
    { id: "gw_003", provider: "Google", requests24h: 188_412, errors: 8, spend: 62.18, cached: 22 },
    { id: "gw_004", provider: "Savannah Native", requests24h: 412_044, errors: 0, spend: 0, cached: 41 },
  ],
  agents: [
    { id: "ag_001", name: "support-triage", model: "savannah-chat-3", invocations24h: 4_220, tools: 8, status: "Active" },
    { id: "ag_002", name: "billing-assistant", model: "savannah-chat-3-pro", invocations24h: 1_882, tools: 12, status: "Active" },
    { id: "ag_003", name: "marigold-shopping", model: "custom-marigold-rec", invocations24h: 8_412, tools: 6, status: "Active" },
    { id: "ag_004", name: "doc-search", model: "savannah-embed", invocations24h: 184_022, tools: 2, status: "Active" },
    { id: "ag_005", name: "ops-pager", model: "savannah-chat-3", invocations24h: 124, tools: 14, status: "Paused" },
  ],
  vectorStores: [
    { id: "vs_001", name: "marigold-products", vectors: 412_000, dimension: 1536, indexSizeGb: 8.4, queries24h: 184_220 },
    { id: "vs_002", name: "savannah-docs", vectors: 18_244, dimension: 768, indexSizeGb: 0.4, queries24h: 84_088 },
    { id: "vs_003", name: "support-tickets", vectors: 88_412, dimension: 1536, indexSizeGb: 1.8, queries24h: 12_240 },
    { id: "vs_004", name: "tujenge-research", vectors: 1_244_000, dimension: 3072, indexSizeGb: 28.4, queries24h: 4_220 },
  ],
  inferenceLogs: [
    { id: "il_001", at: "2026-06-21T09:58:00Z", model: "savannah-chat-3", tokensIn: 412, tokensOut: 188, durationMs: 312, status: "OK" },
    { id: "il_002", at: "2026-06-21T09:57:00Z", model: "savannah-chat-3-pro", tokensIn: 1_244, tokensOut: 882, durationMs: 884, status: "OK" },
    { id: "il_003", at: "2026-06-21T09:57:00Z", model: "savannah-embed", tokensIn: 84, tokensOut: 0, durationMs: 28, status: "OK" },
    { id: "il_004", at: "2026-06-21T09:56:00Z", model: "savannah-vision", tokensIn: 2_412, tokensOut: 412, durationMs: 612, status: "OK" },
    { id: "il_005", at: "2026-06-21T09:55:00Z", model: "savannah-chat-3-pro", tokensIn: 8_412, tokensOut: 1_882, durationMs: 1_212, status: "Truncated" },
    { id: "il_006", at: "2026-06-21T09:54:00Z", model: "custom-marigold-rec", tokensIn: 188, tokensOut: 64, durationMs: 88, status: "OK" },
  ],
};

// ---- Developer Platform extras ----
export const developer = {
  cliInstalls: 4_412,
  webhooksActive: 28,
  mcpServers: 6,
  docsPages: 184,
  webhooks: [
    { id: "wh_001", name: "Stripe → billing-svc", target: "https://api.savannah.app/hooks/stripe", events: 12, status: "Healthy", last: "2026-06-21T09:58:00Z" },
    { id: "wh_002", name: "GitHub → deploy-trigger", target: "https://api.savannah.app/hooks/github", events: 8, status: "Healthy", last: "2026-06-21T09:42:00Z" },
    { id: "wh_003", name: "Sentry → ops-pager", target: "https://api.savannah.app/hooks/sentry", events: 4, status: "Healthy", last: "2026-06-21T09:14:00Z" },
    { id: "wh_004", name: "Linear → workflow-bot", target: "https://api.savannah.app/hooks/linear", events: 6, status: "Failing", last: "2026-06-20T22:48:00Z" },
    { id: "wh_005", name: "Slack → alerts", target: "https://api.savannah.app/hooks/slack", events: 2, status: "Healthy", last: "2026-06-21T09:55:00Z" },
  ],
  mcpServersList: [
    { id: "mcp_001", name: "savannah-deploy", tools: 12, version: "1.4.2", clients: 84, status: "Live" },
    { id: "mcp_002", name: "savannah-monitor", tools: 8, version: "1.2.0", clients: 42, status: "Live" },
    { id: "mcp_003", name: "savannah-storage", tools: 14, version: "0.9.0", clients: 22, status: "Beta" },
    { id: "mcp_004", name: "savannah-ai-gateway", tools: 6, version: "0.6.1", clients: 12, status: "Beta" },
  ],
  cliCommands: [
    { id: "cl_001", command: "savannah deploy", calls24h: 1_244, avgMs: 18_220 },
    { id: "cl_002", command: "savannah logs", calls24h: 4_412, avgMs: 412 },
    { id: "cl_003", command: "savannah db push", calls24h: 188, avgMs: 8_220 },
    { id: "cl_004", command: "savannah secrets set", calls24h: 84, avgMs: 142 },
    { id: "cl_005", command: "savannah ai chat", calls24h: 412, avgMs: 1_244 },
  ],
  sdks: [
    { id: "sdk_js", lang: "JavaScript / TypeScript", version: "3.4.1", downloads: 412_000, support: "stable" },
    { id: "sdk_py", lang: "Python", version: "3.2.0", downloads: 188_244, support: "stable" },
    { id: "sdk_go", lang: "Go", version: "2.1.0", downloads: 84_220, support: "stable" },
    { id: "sdk_rs", lang: "Rust", version: "0.9.0", downloads: 12_440, support: "beta" },
    { id: "sdk_swift", lang: "Swift", version: "0.4.1", downloads: 4_412, support: "beta" },
  ],
};

// ---- Organization ----
export const organization = {
  members: 42,
  teams: 8,
  roles: 6,
  ssoConfigured: true,
  auditEvents24h: 1_244,
  membersList: [
    { id: "m_001", name: "Allan Mbuthia", email: "allan@savannah.cloud", role: "Owner", team: "Platform", last: "2026-06-21T09:58:00Z" },
    { id: "m_002", name: "Joy Mwangi", email: "joy@savannah.cloud", role: "Admin", team: "Marigold", last: "2026-06-21T09:42:00Z" },
    { id: "m_003", name: "Patrick Kariuki", email: "patrick@savannah.cloud", role: "Admin", team: "Edge", last: "2026-06-21T09:31:00Z" },
    { id: "m_004", name: "Winnie Kamau", email: "winnie@savannah.cloud", role: "Developer", team: "AI", last: "2026-06-21T09:14:00Z" },
    { id: "m_005", name: "Nelson Otieno", email: "nelson@savannah.cloud", role: "Developer", team: "Billing", last: "2026-06-21T08:48:00Z" },
    { id: "m_006", name: "Lillian Wairimu", email: "lillian@savannah.cloud", role: "Developer", team: "Ops", last: "2026-06-21T07:22:00Z" },
    { id: "m_007", name: "Brian Ouma", email: "brian@savannah.cloud", role: "Viewer", team: "Finance", last: "2026-06-20T18:42:00Z" },
    { id: "m_008", name: "Faith Njeri", email: "faith@savannah.cloud", role: "Developer", team: "Esatuk", last: "2026-06-21T09:18:00Z" },
  ],
  teamsList: [
    { id: "t_001", name: "Platform", members: 8, projects: 12, lead: "Allan Mbuthia" },
    { id: "t_002", name: "Marigold", members: 6, projects: 4, lead: "Joy Mwangi" },
    { id: "t_003", name: "Edge", members: 5, projects: 6, lead: "Patrick Kariuki" },
    { id: "t_004", name: "AI", members: 7, projects: 8, lead: "Winnie Kamau" },
    { id: "t_005", name: "Billing", members: 4, projects: 3, lead: "Nelson Otieno" },
    { id: "t_006", name: "Ops", members: 6, projects: 4, lead: "Lillian Wairimu" },
    { id: "t_007", name: "Finance", members: 3, projects: 2, lead: "Brian Ouma" },
    { id: "t_008", name: "Esatuk", members: 3, projects: 2, lead: "Faith Njeri" },
  ],
  rolesList: [
    { id: "r_001", name: "Owner", members: 1, permissions: 142, scope: "Org-wide" },
    { id: "r_002", name: "Admin", members: 4, permissions: 124, scope: "Project + billing" },
    { id: "r_003", name: "Developer", members: 22, permissions: 88, scope: "Project read/write" },
    { id: "r_004", name: "Viewer", members: 12, permissions: 24, scope: "Project read-only" },
    { id: "r_005", name: "Billing", members: 2, permissions: 18, scope: "Billing only" },
    { id: "r_006", name: "Auditor", members: 1, permissions: 32, scope: "Logs + audit only" },
  ],
  auditLog: [
    { id: "au_001", at: "2026-06-21T09:58:00Z", actor: "allan.mbuthia", action: "Deployed marigold-store@main → production", target: "marigold-store" },
    { id: "au_002", at: "2026-06-21T09:42:00Z", actor: "j.mwangi", action: "Created API key 'Read-only metrics'", target: "API Keys" },
    { id: "au_003", at: "2026-06-21T09:31:00Z", actor: "p.kariuki", action: "Updated firewall rule 'Block scrapers (UA)'", target: "Security" },
    { id: "au_004", at: "2026-06-21T09:14:00Z", actor: "w.kamau", action: "Promoted tujenge-ml model to production", target: "AI" },
    { id: "au_005", at: "2026-06-21T08:48:00Z", actor: "n.otieno", action: "Invited brian@savannah.cloud as Viewer", target: "Organization" },
    { id: "au_006", at: "2026-06-21T07:22:00Z", actor: "l.wairimu", action: "Rotated webhook secret 'Linear → workflow-bot'", target: "Developer" },
  ],
  ssoProviders: [
    { id: "sso_001", name: "Google Workspace", domain: "savannah.cloud", users: 38, status: "Active" },
    { id: "sso_002", name: "GitHub Enterprise", domain: "github.com/savannah", users: 28, status: "Active" },
    { id: "sso_003", name: "Okta SAML", domain: "savannah.okta.com", users: 12, status: "Pending" },
  ],
};
