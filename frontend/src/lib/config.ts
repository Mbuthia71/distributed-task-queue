// Single place to point the frontend at the real backend once the monorepo API is wired.
// Set VITE_API_BASE_URL in .env (e.g. http://localhost:4000/api or https://api.savannahcloud.com).
export const API_BASE_URL: string =
  (import.meta.env["VITE_API_BASE_URL"] as string | undefined) ?? "";

/** True once a real API base URL is configured — until then services return mock fixtures. */
export const USE_REAL_API = API_BASE_URL.length > 0;

export const NAMESERVERS = ["ns1.savannahcloud.com", "ns2.savannahcloud.com"] as const;

export const TOKEN_KEY = "savannah.token";

function readToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY);
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = readToken();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const message = await res.text().catch(() => res.statusText);
    throw new Error(message || `Request failed with ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
