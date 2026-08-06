import { createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Loader2, Lock, Mail, Building2 } from "lucide-react";
import { useClerk } from "@clerk/clerk-react";
import { useAuth } from "@/lib/auth";
import logoAsset from "@/assets/savannah-cloud-logo.png";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in · Savannah Cloud" },
      {
        name: "description",
        content:
          "Sign in to the Savannah Cloud developer platform to manage deployments, domains, infrastructure and billing.",
      },
      { property: "og:title", content: "Sign in · Savannah Cloud" },
      {
        property: "og:description",
        content: "Access your Savannah Cloud console — deployments, domains, monitoring and billing.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const socials = [
  { id: "oauth_google", label: "Continue with Google" },
  { id: "oauth_github", label: "Continue with GitHub" },
] as const;

function GoogleGlyph() {
  return (
    <svg className="size-4" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.57-5.17 3.57-8.82Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.08.73-2.46 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.94H1.28v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6v-3.1H1.28a12 12 0 0 0 0 10.8l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.35.61 4.6 1.8l3.44-3.44C17.94 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75Z" />
    </svg>
  );
}

function GitHubGlyph() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2.16c-3.2.7-3.88-1.36-3.88-1.36-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.78 1.2 1.78 1.2 1.03 1.76 2.71 1.25 3.37.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.64 1.59.24 2.77.12 3.06.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A10.99 10.99 0 0 0 23.5 12c0-6.27-5.23-11.5-11.5-11.5Z" />
    </svg>
  );
}

function AuthPage() {
  const { user, ready, signIn, register } = useAuth();
  const clerk = useClerk();
  const navigate = useNavigate();
  const search = useRouterState({ select: (s) => s.location.search }) as { redirect?: string };

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user) navigate({ to: search?.redirect ?? "/", replace: true });
  }, [ready, user, navigate, search]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "signup") {
        await register(orgName || `${email.split("@")[0]}'s Workspace`, email, password, remember);
      } else {
        await signIn(email, password, remember);
      }
      navigate({ to: search?.redirect ?? "/", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };

  const continueWith = async (strategy: (typeof socials)[number]["id"]) => {
    if (!clerk) {
      setError("Clerk authentication is not available. Please try email/password sign-in.");
      return;
    }
    setSocialBusy(strategy);
    setError(null);
    try {
      if (mode === "signup") {
        await clerk.client.signUp.authenticateWithRedirect({
          strategy,
          redirectUrl: "/sso-callback",
          redirectUrlComplete: "/auth/clerk-callback",
        });
      } else {
        await clerk.client.signIn.authenticateWithRedirect({
          strategy,
          redirectUrl: "/sso-callback",
          redirectUrlComplete: "/auth/clerk-callback",
        });
      }
      // Note: socialBusy will reset on page navigation since this is a redirect
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start sign-in.");
      setSocialBusy(null);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="neu-raised w-full max-w-md p-9"
      >
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <img src={logoAsset} alt="Savannah Cloud" className="h-8 w-auto" />
          <h1 className="display text-2xl text-foreground">
            {mode === "signup" ? "Create your workspace" : "Welcome back"}
          </h1>
          <p className="text-xs text-muted-foreground">
            {mode === "signup"
              ? "Set up your Savannah Cloud console"
              : "Sign in to your Savannah Cloud console"}
          </p>
        </div>

        <div className="neu-inset mb-6 flex items-center gap-1 p-1">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={`flex-1 rounded-full px-3 py-2 text-xs font-medium transition-all ${
              mode === "signin" ? "bg-primary text-primary-foreground shadow-[3px_3px_8px_var(--neu-dark)]" : "text-muted-foreground"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`flex-1 rounded-full px-3 py-2 text-xs font-medium transition-all ${
              mode === "signup" ? "bg-primary text-primary-foreground shadow-[3px_3px_8px_var(--neu-dark)]" : "text-muted-foreground"
            }`}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={submit} className="space-y-5">
          {mode === "signup" && (
            <div>
              <label htmlFor="orgName" className="mb-2 block text-sm text-muted-foreground">
                Workspace name
              </label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="orgName"
                  type="text"
                  autoComplete="organization"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Acme Inc."
                  className="neu-inset h-12 w-full pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="email" className="mb-2 block text-sm text-muted-foreground">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@savannahcloud.com"
                className="neu-inset h-12 w-full pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm text-muted-foreground">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter Password"
                className="neu-inset h-12 w-full pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => setRemember((r) => !r)}
              className="flex items-center gap-2.5 text-muted-foreground"
            >
              <span
                className={`grid size-6 place-items-center rounded-lg ${remember ? "neu-inset" : "neu-soft"}`}
                style={{ borderRadius: "0.6rem" }}
              >
                {remember && <Check className="size-3.5 text-foreground" />}
              </span>
              Remember me
            </button>
          </div>

          {error && (
            <p className="rounded-xl bg-danger-soft px-4 py-2.5 text-xs text-danger">{error}</p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="neu-pressable flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-medium text-primary-foreground shadow-[6px_6px_14px_var(--neu-dark),-6px_-6px_14px_var(--neu-light)] disabled:opacity-70"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            {mode === "signup" ? "Create account" : "Sign In"}
          </button>
        </form>

        <div className="mt-8 text-center">
          <p className="text-sm text-muted-foreground">or continue with</p>
          <div className="mt-4 flex items-center justify-center gap-4">
            {socials.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-label={s.label}
                disabled={socialBusy !== null}
                onClick={() => void continueWith(s.id)}
                className="neu-soft neu-pressable inline-flex h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold text-foreground disabled:opacity-60"
              >
                {socialBusy === s.id ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : s.id === "oauth_google" ? (
                  <GoogleGlyph />
                ) : (
                  <GitHubGlyph />
                )}
                {s.id === "oauth_google" ? "Google" : "GitHub"}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-8 text-center text-[11px] text-muted-foreground">
          Protected by Savannah Cloud SSO · ns1.savannahcloud.com
        </p>
      </motion.div>
    </main>
  );
}
