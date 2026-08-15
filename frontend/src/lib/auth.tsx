import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiFetch, USE_REAL_API, TOKEN_KEY } from "./config";
import { currentUser } from "./api";

export interface SessionUser {
  name: string;
  email: string;
  role: string;
  org: string;
  initials: string;
}

interface AuthContextValue {
  user: SessionUser | null;
  ready: boolean;
  signIn: (email: string, password: string, remember?: boolean) => Promise<void>;
  register: (orgName: string, email: string, password: string, remember?: boolean) => Promise<void>;
  exchangeClerkToken: (clerkToken: string, remember?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
}

const STORAGE_KEY = "savannah.session";
const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredSession(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

function readStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY);
}

function persistToken(token: string | null, remember = true) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  if (!token) return;
  const store = remember ? window.localStorage : window.sessionStorage;
  store.setItem(TOKEN_KEY, token);
}

function deriveNameAndInitials(email: string): { name: string; initials: string } {
  const local = email.split("@")[0];
  const parts = local.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) {
    const name = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
    const initials = parts.map((p) => p.charAt(0).toUpperCase()).join("");
    return { name, initials };
  }
  const name = local.charAt(0).toUpperCase() + local.slice(1);
  const initials = local.slice(0, 2).toUpperCase();
  return { name, initials };
}

function persist(user: SessionUser | null, remember = true) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);
  if (!user) return;
  const store = remember ? window.localStorage : window.sessionStorage;
  store.setItem(STORAGE_KEY, JSON.stringify(user));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = readStoredSession();
    const token = readStoredToken();
    if (stored && token) {
      setUser(stored);
      setReady(true);
      return;
    }
    if (!token) {
      // Clear any stale session data if no token exists
      persist(null);
      setUser(null);
      setReady(true);
      return;
    }
    // Rehydrate from backend if we have a token but no session in storage
    apiFetch<{ user: { email: string; role: string }; org: { name: string } }>("/auth/me")
      .then((res) => {
        if (!res?.user || !res?.org) throw new Error("Invalid session data");
        const { user, org } = res;
        const { name, initials } = deriveNameAndInitials(user.email);
        const session: SessionUser = {
          name,
          email: user.email,
          role: user.role,
          org: org.name,
          initials,
        };
        persist(session, true);
        setUser(session);
      })
      .catch(() => {
        // Token expired or invalid - clear everything
        persistToken(null);
        persist(null);
        setUser(null);
      })
      .finally(() => setReady(true));
  }, []);

  const signIn = useCallback(async (email: string, password: string, remember = true) => {
    if (!email.trim() || password.length < 8) {
      throw new Error("Enter a valid email and a password of at least 8 characters.");
    }
    if (USE_REAL_API) {
      const res = await apiFetch<{ token: string; user: { email: string; role: string }; org: { name: string } }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (!res?.token || !res?.user || !res?.org) throw new Error("Authentication failed");
      persistToken(res.token, remember);
      const { name, initials } = deriveNameAndInitials(res.user.email);
      const session: SessionUser = {
        name,
        email: res.user.email,
        role: res.user.role,
        org: res.org.name,
        initials,
      };
      persist(session, remember);
      setUser(session);
    } else {
      const session: SessionUser = {
        name: currentUser.name,
        email: email.trim(),
        role: currentUser.role,
        org: currentUser.org,
        initials: currentUser.initials,
      };
      persist(session, remember);
      setUser(session);
    }
  }, []);

  const register = useCallback(async (orgName: string, email: string, password: string, remember = true) => {
    if (!orgName.trim() || !email.trim() || password.length < 8) {
      throw new Error("Enter a workspace name, valid email, and a password of at least 8 characters.");
    }
    if (USE_REAL_API) {
      const res = await apiFetch<{ token: string; user: { email: string; role: string }; org: { name: string } }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ org_name: orgName, email, password }),
      });
      if (!res?.token || !res?.user || !res?.org) throw new Error("Registration failed");
      persistToken(res.token, remember);
      const { name, initials } = deriveNameAndInitials(res.user.email);
      const session: SessionUser = {
        name,
        email: res.user.email,
        role: res.user.role,
        org: res.org.name,
        initials,
      };
      persist(session, remember);
      setUser(session);
    } else {
      const session: SessionUser = {
        name: currentUser.name,
        email: email.trim(),
        role: currentUser.role,
        org: orgName,
        initials: currentUser.initials,
      };
      persist(session, remember);
      setUser(session);
    }
  }, []);

  // Exchanges a verified Clerk session token (from Google/GitHub OAuth) for our
  // own app JWT via POST /auth/clerk-exchange, then persists the session the
  // same way email/password sign-in does.
  const exchangeClerkToken = useCallback(async (clerkToken: string, remember = true) => {
    const res = await apiFetch<{ token: string; user: { email: string; role: string }; org: { name: string } }>(
      "/auth/clerk-exchange",
      { method: "POST", headers: { Authorization: `Bearer ${clerkToken}` } },
    );
    if (!res?.token || !res?.user || !res?.org) throw new Error("Token exchange failed");
    persistToken(res.token, remember);
    const { name, initials } = deriveNameAndInitials(res.user.email);
    const session: SessionUser = {
      name,
      email: res.user.email,
      role: res.user.role,
      org: res.org.name,
      initials,
    };
    persist(session, remember);
    setUser(session);
  }, []);

  const signOut = useCallback(async () => {
    if (USE_REAL_API) {
      await apiFetch("/auth/logout", { method: "POST" }).catch(() => undefined);
    }
    persistToken(null);
    persist(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, ready, signIn, register, exchangeClerkToken, signOut }),
    [user, ready, signIn, register, exchangeClerkToken, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
