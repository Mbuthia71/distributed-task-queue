import { createFileRoute } from "@tanstack/react-router";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { currentUser } from "@/lib/api";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" description="Organization, team, and account preferences." />
      <div className="grid gap-6 lg:grid-cols-2">
        <SurfaceCard>
          <SectionLabel>Organization</SectionLabel>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-border pb-3">
              <span className="text-muted-foreground">Name</span>
              <span className="font-medium">{currentUser.org}</span>
            </div>
            <div className="flex justify-between border-b border-border pb-3">
              <span className="text-muted-foreground">Slug</span>
              <span className="num font-medium">savannah-cloud</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Plan</span>
              <span className="font-medium">Team</span>
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard>
          <SectionLabel>Account</SectionLabel>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-border pb-3">
              <span className="text-muted-foreground">Name</span>
              <span className="font-medium">{currentUser.name}</span>
            </div>
            <div className="flex justify-between border-b border-border pb-3">
              <span className="text-muted-foreground">Handle</span>
              <span className="num font-medium">{currentUser.handle}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Role</span>
              <span className="font-medium">{currentUser.role}</span>
            </div>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
