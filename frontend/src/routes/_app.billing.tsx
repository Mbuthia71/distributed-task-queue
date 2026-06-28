import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Download, CreditCard } from "lucide-react";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { savannah, type Invoice, type Usage } from "@/lib/savannah-client";
import { USD, Num, formatDate } from "@/lib/format";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_app/billing")({
  component: BillingPage,
});

function UsageMeter({
  label,
  used,
  included,
  unit,
}: {
  label: string;
  used: number;
  included: number;
  unit: string;
}) {
  const pct = Math.min(100, (used / included) * 100);
  const tone = pct > 85 ? "bg-danger" : pct > 65 ? "bg-warning" : "bg-primary";
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="num font-medium">
          {Num(used)} <span className="text-muted-foreground">/ {Num(included)} {unit}</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function BillingPage() {
  const [billingData, setBillingData] = useState<{ plan: string; seats: number; renewalDate: string; usage: Usage; invoices: Invoice[] } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadBilling() {
      try {
        const data = await savannah.billing.get();
        setBillingData(data);
      } catch (error) {
        console.error("Failed to load billing data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadBilling();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  if (!billingData) {
    return <div className="flex items-center justify-center min-h-screen">Failed to load billing data</div>;
  }

  return (
    <div>
      <PageHeader title="Billing" description="Plan, usage, and invoice history." />

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative overflow-hidden rounded-[var(--radius)] bg-anchor p-7 text-anchor-foreground"
        >
          <div className="absolute -right-12 -top-12 size-48 rounded-full bg-white/5 blur-2xl" />
          <div className="relative">
            <div className="label-eyebrow text-anchor-foreground/60">Current Plan</div>
            <div className="display mt-5 text-4xl font-semibold tracking-tight">{billingData.plan}</div>
            <div className="num mt-1 text-sm text-anchor-foreground/70">
              {billingData.seats} seats
            </div>
            <div className="mt-6 border-t border-white/10 pt-5">
              <div className="text-[10px] uppercase tracking-widest text-anchor-foreground/50">Renews on</div>
              <div className="num mt-1 text-base font-semibold">{formatDate(billingData.renewalDate)}</div>
            </div>
            <button className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-medium backdrop-blur hover:bg-white/15">
              <CreditCard className="size-3.5" /> Manage subscription
            </button>
          </div>
        </motion.div>

        <SurfaceCard className="lg:col-span-2">
          <SectionLabel>Usage this cycle</SectionLabel>
          <div className="space-y-5">
            <UsageMeter label="Build minutes" used={billingData.usage.buildMinutes.used} included={billingData.usage.buildMinutes.included} unit="min" />
            <UsageMeter label="Bandwidth" used={billingData.usage.bandwidthGb.used} included={billingData.usage.bandwidthGb.included} unit="GB" />
            <UsageMeter label="Edge invocations" used={billingData.usage.edgeInvocationsMillions.used} included={billingData.usage.edgeInvocationsMillions.included} unit="M" />
            <UsageMeter label="Serverless seconds" used={billingData.usage.serverlessSecondsThousands.used} included={billingData.usage.serverlessSecondsThousands.included} unit="K" />
          </div>
        </SurfaceCard>
      </div>

      <SurfaceCard className="p-0 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5">
          <SectionLabel>Invoice history</SectionLabel>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-medium">Period</th>
                <th className="px-6 py-3 font-medium">Issued</th>
                <th className="px-6 py-3 text-right font-medium">Amount</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 text-right font-medium" />
              </tr>
            </thead>
            <tbody>
              {billingData.invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-border last:border-0">
                  <td className="px-6 py-4 font-medium text-foreground">{inv.period}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{formatDate(inv.issued_at)}</td>
                  <td className="num px-6 py-4 text-right font-medium">{USD(inv.amount)}</td>
                  <td className="px-6 py-4">
                    <StatusPill
                      status={inv.status}
                      tone={inv.status === "Paid" ? "success" : inv.status === "Failed" ? "danger" : "warning"}
                    />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground hover:bg-muted">
                      <Download className="size-3" /> PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfaceCard>
    </div>
  );
}
