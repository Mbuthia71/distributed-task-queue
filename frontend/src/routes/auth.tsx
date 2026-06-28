import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Github } from "lucide-react";
import logoAsset from "@/assets/savannah-cloud-logo.png.asset.json";
import { SignIn } from "@clerk/clerk-react";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Sign in · Savannah Cloud" },
      {
        name: "description",
        content:
          "Sign in to Savannah Cloud — the internet infrastructure platform for shipping global applications.",
      },
    ],
  }),
});

function AuthPage() {
  const router = useRouter();

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#cfe3f6]">
      {/* Painterly sky background */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #b3d6f0 0%, #cfe6f7 38%, #e8eecb 68%, #f8e6ad 92%)",
        }}
      />
      {/* Soft cloud orbs */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-20 left-[10%] size-[420px] rounded-full bg-white/55 blur-3xl" />
        <div className="absolute top-32 right-[8%] size-[520px] rounded-full bg-white/60 blur-3xl" />
        <div className="absolute top-[55%] left-[35%] size-[360px] rounded-full bg-white/45 blur-3xl" />
        <div className="absolute bottom-[-120px] left-[-80px] size-[480px] rounded-full bg-[#f4d27a]/40 blur-3xl" />
        <div className="absolute bottom-[-60px] right-[-60px] size-[420px] rounded-full bg-[#c7d97a]/45 blur-3xl" />
      </div>

      {/* Content */}
      <div className="relative z-10 mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-16 px-6 py-16 lg:grid-cols-[1fr_440px] lg:gap-20 lg:px-10">
        {/* Left — manifesto */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-xl"
        >
          <Link to="/" className="inline-flex items-center gap-2">
            <img src={logoAsset.url} alt="Savannah Cloud" className="h-7 w-auto" />
            <span className="display text-base font-medium tracking-tight text-foreground/80">
              Savannah Cloud
            </span>
          </Link>
          <h1 className="display mt-10 text-5xl font-medium leading-[1.05] tracking-tight text-foreground md:text-[64px]">
            We can run your{" "}
            <span className="italic font-normal text-primary">entire</span> internet stack.
          </h1>
          <p className="mt-6 max-w-md font-serif text-base leading-relaxed text-foreground/70">
            Compute, networking, storage, security, intelligence — one unified edge platform
            shipping globally from Frankfurt to Singapore in milliseconds.
          </p>
          <div className="mt-10 flex flex-wrap gap-2 text-xs text-foreground/60">
            {["38 regions", "99.984% uptime", "184M req / day", "PCI · SOC 2 · ISO 27001"].map(
              (t) => (
                <span
                  key={t}
                  className="rounded-full bg-white/55 px-3 py-1 backdrop-blur-sm"
                >
                  {t}
                </span>
              ),
            )}
          </div>
        </motion.div>

        {/* Right — auth card with Clerk */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-3xl bg-white p-8 shadow-[0_30px_80px_-24px_rgba(28,42,38,0.35)]"
        >
          <div className="text-2xl font-semibold tracking-tight text-foreground">
            Sign in <span className="text-foreground/40">👋</span>
          </div>
          <p className="mt-1 text-sm text-foreground/60">
            Use your developer identity to access the console.
          </p>

          <div className="mt-6">
            <SignIn
              afterSignInUrl="/"
              signUpUrl="/sign-up"
              appearance={{
                elements: {
                  rootBox: "mx-auto",
                  card: "shadow-none border-0 p-0",
                },
              }}
            />
          </div>

          <p className="mt-5 text-[11px] leading-relaxed text-foreground/50">
            By continuing you agree to Savannah Cloud's{" "}
            <a className="underline" href="#">Terms</a> and{" "}
            <a className="underline" href="#">Privacy Policy</a>. SSO and SAML available on Enterprise.
          </p>
        </motion.div>
      </div>
    </div>
  );
}

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.45-1.7 4.25-5.5 4.25-3.3 0-6-2.74-6-6.1 0-3.37 2.7-6.1 6-6.1 1.88 0 3.14.8 3.86 1.49l2.64-2.55C16.83 3.55 14.66 2.6 12 2.6 6.78 2.6 2.6 6.78 2.6 12s4.18 9.4 9.4 9.4c5.43 0 9-3.82 9-9.2 0-.62-.07-1.1-.16-1.6H12Z"
      />
    </svg>
  );
}
