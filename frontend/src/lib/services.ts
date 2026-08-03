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

export const listDeployments = (): Promise<Deployment[]> =>
  USE_REAL_API ? apiFetch<Deployment[]>("/deployments") : mock(deployments);

export const listPipelines = (): Promise<Pipeline[]> =>
  USE_REAL_API ? apiFetch<Pipeline[]>("/pipelines") : mock(pipelines);

export const listWorkflows = (): Promise<Workflow[]> =>
  USE_REAL_API ? apiFetch<Workflow[]>("/workflows") : mock(workflows);

export const listDomains = (): Promise<Domain[]> =>
  USE_REAL_API ? apiFetch<Domain[]>("/domains") : mock(domains);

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

export const verifyDomain = (id: string): Promise<{ ok: boolean }> =>
  USE_REAL_API ? apiFetch(`/domains/${id}/verify`, { method: "POST" }) : mock({ ok: true });

export const listApiKeys = (): Promise<ApiKey[]> =>
  USE_REAL_API ? apiFetch<ApiKey[]>("/api-keys") : mock(apiKeys);

export const listApprovals = (): Promise<DeploymentApproval[]> =>
  USE_REAL_API ? apiFetch<DeploymentApproval[]>("/approvals") : mock(deploymentApprovals);

export const getDashboard = (): Promise<typeof dashboard> =>
  USE_REAL_API ? apiFetch<typeof dashboard>("/dashboard") : mock(dashboard);

export const getInfrastructure = (): Promise<typeof infrastructure> =>
  USE_REAL_API ? apiFetch<typeof infrastructure>("/infrastructure") : mock(infrastructure);

export const getMonitoring = (): Promise<typeof monitoring> =>
  USE_REAL_API ? apiFetch<typeof monitoring>("/monitoring") : mock(monitoring);

export const getBilling = (): Promise<typeof billing> =>
  USE_REAL_API ? apiFetch<typeof billing>("/billing") : mock(billing);
