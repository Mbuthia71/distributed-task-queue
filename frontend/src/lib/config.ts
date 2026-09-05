// Single place to point the frontend at the real backend once the monorepo API is wired.
// Set VITE_API_BASE_URL in .env (e.g. http://localhost:4000 or https://api.savannahcloud.com).
// The server is served under the /api/ prefix in production (see deploy/nginx/wildcard-ssl.conf), so the
// base URL is normalized to end with /api.
export const API_BASE_URL: string = (() => {
  const raw = (import.meta.env["VITE_API_BASE_URL"] as string | undefined) ?? "";
  if (!raw) return "";
  const base = raw.replace(/\/+$/, "");
  return base.endsWith("/api") ? base : `${base}/api`;
})();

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
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      const parsed = text ? JSON.parse(text) : null;
      message = parsed?.error || message;
    } catch {
      // response body wasn't JSON; fall back to raw text
    }
    throw new Error(message || `Request failed with ${res.status}`);
  }
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}
