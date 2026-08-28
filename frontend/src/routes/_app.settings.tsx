import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth";
import { useApiData } from "@/hooks/useApiData";
import { getConsoleOrg, type ConsoleOrg } from "@/lib/services";
import {
  User,
  KeyRound,
  Users,
  CreditCard,
  Bell,
  TriangleAlert,
} from "lucide-react";
import {
  GeneralSettings,
  MembersSettings,
  SecuritySettings,
  BillingSettings,
  NotificationsSettings,
  DangerZone,
} from "@/components/SettingsTabs";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

const tabs = [
  { id: "general", label: "General", icon: User },
  { id: "members", label: "Members", icon: Users },
  { id: "security", label: "Security", icon: KeyRound },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "danger", label: "Danger Zone", icon: TriangleAlert },
] as const;

function SettingsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<typeof tabs[number]["id"]>("general");
  const { data: org } = useApiData<ConsoleOrg>(getConsoleOrg, {
    id: "",
    name: "",
    slug: "",
    remove_branding: false,
    email_domain: "",
    email_domain_verified: false,
    ns1_host: "",
    ns2_host: "",
  }, []);

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Manage your organization, team, and account."
      />

      <div className="flex flex-col gap-6 lg:flex-row">
        <div className="w-full shrink-0 lg:w-64">
          <div className="neu-raised rounded-2xl p-2 space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${
                    activeTab === tab.id
                      ? "bg-primary text-primary-foreground shadow-lg"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  }`}
                >
                  <Icon className="size-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          {activeTab === "general" && <GeneralSettings userRole={user?.role} />}
          {activeTab === "members" && <MembersSettings userRole={user?.role} />}
          {activeTab === "security" && <SecuritySettings />}
          {activeTab === "billing" && <BillingSettings />}
          {activeTab === "notifications" && <NotificationsSettings />}
          {activeTab === "danger" && <DangerZone userRole={user?.role} org={org} />}
        </div>
      </div>
    </div>
  );
}
