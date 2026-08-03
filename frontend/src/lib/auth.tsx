import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiFetch, USE_REAL_API } from "./config";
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
  signInWithProvider: (provider: "facebook" | "google" | "linkedin" | "twitter") => Promise<void>;
  signOut: () => Promise<void>;
}

const STORAGE_KEY = "savannah.session";
const TOKEN_KEY = "savannah.token";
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
      setReady(true);
      return;
    }
    // Rehydrate from backend if we have a token but no session in storage
    apiFetch<{ user: { email: string; role: string }; org: { name: string } }>("/auth/me")
      .then(({ user, org }) => {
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
        persistToken(null);
      })
      .finally(() => setReady(true));
  }, []);

  const signIn = useCallback(async (email: string, password: string, remember = true) => {
    if (!email.trim() || password.length < 4) {
      throw new Error("Enter a valid email and a password of at least 4 characters.");
    }
    if (USE_REAL_API) {
      const res = await apiFetch<{ token: string; user: { email: string; role: string }; org: { name: string } }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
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

  const signInWithProvider = useCallback(async (provider: AuthProviderId) => {
    // Backend swap point: redirect to `${API_BASE_URL}/auth/oauth/${provider}`
    const session: SessionUser = {
      name: currentUser.name,
      email: `${provider}.user@${currentUser.org.toLowerCase().replace(/\s+/g, "")}.com`,
      role: currentUser.role,
      org: currentUser.org,
      initials: currentUser.initials,
    };
    persist(session, true);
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
    () => ({ user, ready, signIn, signInWithProvider, signOut }),
    [user, ready, signIn, signInWithProvider, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

type AuthProviderId = "facebook" | "google" | "linkedin" | "twitter";

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
