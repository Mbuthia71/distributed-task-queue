import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth as useClerkAuth } from "@clerk/clerk-react";
import { useAuth } from "@/lib/auth";
import { SiohiomaLoader } from "@/components/SiohiomaLoader";

export const Route = createFileRoute("/auth/clerk-callback")({
  component: ClerkCallback,
});

// Once Clerk has established its own session (via /sso-callback), grab its
// session token and exchange it for our app's JWT via POST /auth/clerk-exchange.
function ClerkCallback() {
  const { isLoaded, isSignedIn, getToken } = useClerkAuth();
  const { exchangeClerkToken } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const attempted = useRef(false);

  useEffect(() => {
    if (!isLoaded || attempted.current) return;
    attempted.current = true;

    console.log("ClerkCallback - isLoaded:", isLoaded, "isSignedIn:", isSignedIn);

    if (!isSignedIn) {
      console.log("ClerkCallback - Not signed in, redirecting to /auth");
      navigate({ to: "/auth", replace: true });
      return;
    }

    getToken()
      .then((token) => {
        console.log("ClerkCallback - Got token:", !!token);
        if (!token) throw new Error("No Clerk session token available.");
        return exchangeClerkToken(token);
      })
      .then(() => {
        console.log("ClerkCallback - Token exchange successful, navigating to /");
        navigate({ to: "/", replace: true });
      })
      .catch((e) => {
        console.error("ClerkCallback - Error:", e);
        setError(e instanceof Error ? e.message : "Sign-in failed.");
      });
  }, [isLoaded, isSignedIn, getToken, exchangeClerkToken, navigate]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="neu-raised max-w-sm p-8 text-center">
          <p className="text-sm text-danger">{error}</p>
          <button
            onClick={() => navigate({ to: "/auth", replace: true })}
            className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0">
      <SiohiomaLoader surface="cream" label="Signing you in…" />
    </div>
  );
}
