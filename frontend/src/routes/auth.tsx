import { createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Loader2, Lock, Mail } from "lucide-react";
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
  { id: "facebook", label: "Sign in with Facebook", glyph: "f" },
  { id: "google", label: "Sign in with Google", glyph: "G" },
  { id: "linkedin", label: "Sign in with LinkedIn", glyph: "in" },
  { id: "twitter", label: "Sign in with X", glyph: "𝕏" },
] as const;

function AuthPage() {
  const { user, ready, signIn, signInWithProvider } = useAuth();
  const navigate = useNavigate();
  const search = useRouterState({ select: (s) => s.location.search }) as { redirect?: string };

  const [email, setEmail] = useState("admin@savannahcloud.com");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && user) navigate({ to: search?.redirect ?? "/", replace: true });
  }, [ready, user, navigate, search]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password, remember);
      navigate({ to: search?.redirect ?? "/", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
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
          <h1 className="display text-2xl text-foreground">Welcome back</h1>
          <p className="text-xs text-muted-foreground">Sign in to your Savannah Cloud console</p>
        </div>

        <form onSubmit={submit} className="space-y-5">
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
                autoComplete="current-password"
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
            <button type="button" className="text-muted-foreground hover:text-foreground">
              Forget password?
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
            Sign In
          </button>
        </form>

        <div className="mt-8 text-center">
          <p className="text-sm text-muted-foreground">or sign in with</p>
          <div className="mt-4 flex items-center justify-center gap-4">
            {socials.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-label={s.label}
                onClick={() => void signInWithProvider(s.id)}
                className="neu-soft neu-pressable grid size-12 place-items-center rounded-full text-sm font-semibold text-foreground"
              >
                {s.glyph}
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
