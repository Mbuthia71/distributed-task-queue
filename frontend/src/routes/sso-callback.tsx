import { createFileRoute } from "@tanstack/react-router";
import { AuthenticateWithRedirectCallback } from "@clerk/clerk-react";
import { SiohiomaLoader } from "@/components/SiohiomaLoader";

export const Route = createFileRoute("/sso-callback")({
  component: SSOCallback,
});

// Clerk redirects here mid-OAuth-flow (Google/GitHub) to finish establishing
// its own session, then forwards to /auth/clerk-callback to complete the
// exchange with our backend.
function SSOCallback() {
  return (
    <div className="fixed inset-0">
      <SiohiomaLoader surface="cream" label="Completing sign-in…" />
      <AuthenticateWithRedirectCallback
        signInFallbackRedirectUrl="/auth/clerk-callback"
        signUpFallbackRedirectUrl="/auth/clerk-callback"
      />
    </div>
  );
}
