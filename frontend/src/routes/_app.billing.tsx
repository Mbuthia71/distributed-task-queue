import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import {
  Briefcase,
  CreditCard,
  Gauge,
  HardDrive,
  MoreVertical,
  Radio,
  Timer,
  Wallet,
  Zap,
  Plus,
  X,
  Loader2,
} from "lucide-react";
import { SectionLabel } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { getBilling, getConsoleOrg, updateConsoleOrgBranding, type ConsoleOrg, initializePayment, chargeInvoice } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { KES, Num, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_app/billing")({
  head: () => ({
    meta: [
      { title: "Billing & Payments · Savannah Cloud" },
      {
        name: "description",
        content:
          "Track Savannah Cloud spend, upcoming payments, plan usage and invoice history in one place.",
      },
      { property: "og:title", content: "Billing & Payments · Savannah Cloud" },
      {
        property: "og:description",
        content: "Spend analytics, upcoming payments and invoices for your Savannah Cloud account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BillingPage,
});

const ranges = ["Day", "Week", "Month", "Year"] as const;

const txIcons = [Briefcase, HardDrive, Wallet, Radio, Zap];

interface BillingCard {
  brand: string;
  holder: string;
  number: string;
  expires: string;
}

interface BillingData {
  plan: string;
  plan_name: string;
  plan_price_cents: number;
  wallet_cents: number;
  planSeatPriceUsd: number;
  seats: number;
  renewalDate: string;
  savedThisMonthUsd: number;
  card: BillingCard | null;
  upcoming: { id: string; label: string; detail: string; amount: number; dueAt: string }[];
  spendSeries: { label: string; value: number }[];
  planCompletionPct: number;
  transactions: { id: string; label: string; at: string; amount: number }[];
  usage: {
    buildMinutes: { used: number; included: number };
    bandwidthGb: { used: number; included: number };
    deployments: { used: number; included: number };
    emails: { used: number; included: number };
    sms: { used: number; included: number };
  };
  invoices: { id: string; period: string; amount: number; status: string; issuedAt: string }[];
}

const emptyBilling: BillingData = {
  plan: "starter",
  plan_name: "Starter",
  plan_price_cents: 0,
  wallet_cents: 0,
  planSeatPriceUsd: 0,
  seats: 1,
  renewalDate: "",
  savedThisMonthUsd: 0,
  card: null,
  upcoming: [],
  spendSeries: [],
  planCompletionPct: 0,
  transactions: [],
  usage: {
    buildMinutes: { used: 0, included: 0 },
    bandwidthGb: { used: 0, included: 0 },
    deployments: { used: 0, included: 0 },
    emails: { used: 0, included: 0 },
    sms: { used: 0, included: 0 },
  },
  invoices: [],
};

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
  const pct = included > 0 ? Math.min(100, (used / included) * 100) : 0;
  const tone = pct > 85 ? "bg-danger" : pct > 65 ? "bg-warning" : "bg-primary";
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="num font-medium">
          {Num(used)} <span className="text-muted-foreground">/ {Num(included)} {unit}</span>
        </span>
      </div>
      <div className="neu-inset h-2.5 w-full overflow-hidden">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const emptyOrg: ConsoleOrg = { id: "", name: "", slug: "", remove_branding: false, email_domain: "", email_domain_verified: false, ns1_host: "", ns2_host: "" };

function BillingPage() {
  const [range, setRange] = useState<(typeof ranges)[number]>("Month");
  const { data: billing } = useApiData<BillingData>(getBilling, emptyBilling, []);
  const { data: org, refetch: refetchOrg } = useApiData<ConsoleOrg>(getConsoleOrg, emptyOrg, []);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [addingPayment, setAddingPayment] = useState(false);
  const [email, setEmail] = useState("");
  const [paying, setPaying] = useState<string | null>(null);
  const [brandingLoading, setBrandingLoading] = useState(false);
  const pct = billing.planCompletionPct;
  const dash = 2 * Math.PI * 34;

  async function handleAddPaymentMethod() {
    setAddingPayment(true);
    try {
      const data = await initializePayment("card_setup", email);
      if (data.authorization_url) {
        window.location.href = data.authorization_url;
      } else if (data.status === "ok") {
        setShowPaymentModal(false);
        window.location.reload();
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to initialize payment");
    } finally {
      setAddingPayment(false);
    }
  }

  async function handlePayInvoice(id: string) {
    setPaying(id);
    try {
      await chargeInvoice(id);
      window.location.reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Payment failed");
    } finally {
      setPaying(null);
    }
  }

  async function handleToggleBranding() {
    setBrandingLoading(true);
    try {
      await updateConsoleOrgBranding(!org.remove_branding);
      refetchOrg();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update branding");
    } finally {
      setBrandingLoading(false);
    }
  }

  return (
    <div>
      <PageHeader title="Billing" description="Spend, payments, plan usage and invoices." />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Left column */}
        <div className="space-y-6">
          {/* Wallet */}
          <div className="neu-raised p-6">
            <div className="mb-4 flex items-center justify-between">
              <SectionLabel>Wallet</SectionLabel>
              <div className="text-sm text-muted-foreground">{billing.plan_name} · {KES(billing.plan_price_cents / 100, { decimals: 0 })}/mo</div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="neu-soft grid size-10 place-items-center rounded-2xl">
                <Wallet className="size-4 text-foreground" />
              </div>
              <div>
                <div className="num text-lg font-semibold text-foreground">{KES(billing.wallet_cents / 100, { decimals: 2 })}</div>
                <div className="text-xs text-muted-foreground">Renews {billing.renewalDate ? formatDate(billing.renewalDate) : "—"}</div>
              </div>
            </div>
          </div>

          {/* Payment method */}
          <div className="neu-raised p-6">
            <div className="mb-4 flex items-center justify-between">
              <SectionLabel>Payment method</SectionLabel>
              <button
                onClick={() => setShowPaymentModal(true)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
              >
                <Plus className="size-4" /> Add Payment Method
              </button>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="neu-soft grid size-10 place-items-center rounded-2xl">
                <Gauge className="size-4 text-foreground" />
              </div>
              <div>
                {billing.card ? (
                  <>
                    <div className="font-medium text-foreground">
                      {billing.card.brand} ···· {billing.card.number.slice(-4)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Renews {billing.renewalDate ? formatDate(billing.renewalDate) : "—"}
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-muted-foreground">No payment method added</div>
                )}
                <div className="font-medium text-foreground">Paystack</div>
                <div className="text-xs text-muted-foreground">
                  {billing.renewalDate ? `Renews ${formatDate(billing.renewalDate)}` : "No active subscription"}
                </div>
              </div>
            </div>
          </div>

          {/* Pro branding */}
          <div className="neu-raised p-6">
            <div className="mb-4 flex items-center justify-between">
              <SectionLabel>Pro branding</SectionLabel>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-medium text-foreground">Remove "Powered by Savannah Cloud"</div>
                <div className="text-xs text-muted-foreground">Hide the badge from your public deployments and stacks.</div>
              </div>
              <button
                onClick={handleToggleBranding}
                disabled={brandingLoading}
                className={`neu-soft inline-flex min-w-[4.5rem] items-center justify-center rounded-full px-4 py-2 text-sm font-medium transition-colors ${(org ?? emptyOrg).remove_branding ? "bg-primary text-primary-foreground" : "text-foreground"}`}
              >
                {brandingLoading ? <Loader2 className="size-4 animate-spin" /> : (org ?? emptyOrg).remove_branding ? "On" : "Off"}
              </button>
            </div>
          </div>

          {/* Recent transactions */}
          <div className="neu-raised p-6">
            <div className="mb-5 flex items-center justify-between">
              <SectionLabel>Recent charges</SectionLabel>
              <button className="neu-soft neu-pressable rounded-full px-3 py-1.5 text-xs text-muted-foreground">
                Sort by
              </button>
            </div>
            <div className="space-y-1">
              {billing.transactions?.length === 0 ? (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">No charges yet.</p>
              ) : (
                (billing.transactions ?? []).map((t, i) => {
                  const Icon = txIcons[i % txIcons.length];
                  return (
                    <div
                      key={t.id}
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl px-2 py-3 transition-colors hover:bg-muted/60"
                    >
                      <div className="neu-soft grid size-10 shrink-0 place-items-center rounded-2xl text-foreground">
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">{t.label}</div>
                        <div className="text-[11px] text-muted-foreground">{formatDate(t.at, true)}</div>
                      </div>
                      <div className="num text-sm font-semibold text-foreground">{KES(t.amount, { decimals: 0 })}</div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Usage */}
          <div className="neu-raised p-6">
            <SectionLabel>Usage this cycle</SectionLabel>
            <div className="mt-4 space-y-5">
              <UsageMeter label="Build minutes" used={billing.usage.buildMinutes.used} included={billing.usage.buildMinutes.included} unit="min" />
              <UsageMeter label="Bandwidth" used={billing.usage.bandwidthGb.used} included={billing.usage.bandwidthGb.included} unit="GB" />
              <UsageMeter label="Deployments" used={billing.usage.deployments.used} included={billing.usage.deployments.included} unit="" />
              <UsageMeter label="Emails" used={billing.usage.emails.used} included={billing.usage.emails.included} unit="" />
              <UsageMeter label="SMS" used={billing.usage.sms.used} included={billing.usage.sms.included} unit="" />
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          <div className="neu-raised p-6">
            <div className="flex items-start justify-between">
              <div className="text-sm text-muted-foreground">Spend this month</div>
              <MoreVertical className="size-4 text-muted-foreground" />
            </div>
            <div className="num mt-2 text-3xl font-bold text-foreground">
              {KES(billing.savedThisMonthUsd, { decimals: 2 })}
            </div>

            <div className="neu-inset mt-4 flex items-center gap-1 p-1">
              {ranges.map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`flex-1 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                    range === r
                      ? "bg-primary text-primary-foreground shadow-[3px_3px_8px_var(--neu-dark)]"
                      : "text-muted-foreground"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="mt-5 h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={billing.spendSeries} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--color-border)" }}
                    contentStyle={{
                      borderRadius: 14,
                      border: "none",
                      background: "var(--color-popover)",
                      boxShadow: "6px 6px 16px var(--neu-dark)",
                      fontSize: 12,
                    }}
                    formatter={(v: number) => [KES(v, { decimals: 0 }), "Spend"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="var(--color-chart-1)"
                    strokeWidth={2.5}
                    fill="url(#spendFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Plan completion */}
          <div className="card-anchor flex items-center justify-between gap-4 p-6">
            <div>
              <div className="text-xs text-anchor-foreground/60">
                Plan {billing.renewalDate ? `for ${new Date(billing.renewalDate).getFullYear()}` : ""}
              </div>
              <div className="display text-2xl">Completed</div>
              <div className="num mt-2 text-xs text-anchor-foreground/60">
                {billing.plan_name} · {billing.seats} seats · {KES(billing.plan_price_cents / 100, { decimals: 0 })}/mo
              </div>
            </div>
            <svg viewBox="0 0 80 80" className="size-24 shrink-0 -rotate-90">
              <circle cx="40" cy="40" r="34" fill="none" stroke="oklch(1 0 0 / 0.12)" strokeWidth="10" />
              <circle
                cx="40"
                cy="40"
                r="34"
                fill="none"
                stroke="oklch(0.97 0.002 250)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${(pct / 100) * dash} ${dash}`}
              />
              <text
                x="40"
                y="40"
                transform="rotate(90 40 40)"
                textAnchor="middle"
                dominantBaseline="central"
                fill="oklch(0.97 0.002 250)"
                fontSize="15"
                fontWeight="700"
              >
                {pct}%
              </text>
            </svg>
          </div>

          <div className="neu-raised p-6">
            <div className="flex items-center justify-between">
              <SectionLabel>Payment method</SectionLabel>
            </div>
            <div className="mt-4 flex items-center gap-3 text-sm">
              <div className="neu-soft grid size-10 place-items-center rounded-2xl">
                <Gauge className="size-4 text-foreground" />
              </div>
              <div>
                {billing.card ? (
                  <>
                    <div className="font-medium text-foreground">
                      {billing.card.brand} ···· {billing.card.number.slice(-4)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Renews {billing.renewalDate ? formatDate(billing.renewalDate) : "—"}
                    </div>
                  </>
                ) : (
                  <div className="font-medium text-foreground">No payment method on file</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Invoices */}
      <div className="neu-raised mt-6 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5">
          <SectionLabel>Invoice history</SectionLabel>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Timer className="size-3.5" /> Last 5 cycles
          </span>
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
              {billing.invoices?.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-sm text-muted-foreground">
                    No invoices yet.
                  </td>
                </tr>
              )}
              {(billing.invoices ?? []).map((inv) => (
                <tr key={inv.id} className="border-b border-border/60 last:border-0">
                  <td className="px-6 py-4 font-medium text-foreground">{inv.period}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{formatDate(inv.issuedAt)}</td>
                  <td className="num px-6 py-4 text-right font-medium">{KES(inv.amount)}</td>
                  <td className="px-6 py-4">
                    <StatusPill
                      status={inv.status}
                      tone={inv.status === "Paid" ? "success" : inv.status === "Failed" ? "danger" : "warning"}
                    />
                  </td>
                  <td className="px-6 py-4 text-right">
                    {inv.status === "Pending" && (
                      <button
                        onClick={() => handlePayInvoice(inv.id)}
                        disabled={paying === inv.id}
                        className="neu-soft neu-pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-foreground disabled:opacity-50"
                      >
                        {paying === inv.id ? <Loader2 className="size-3 animate-spin" /> : <CreditCard className="size-3" />} Pay
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="neu-raised w-full max-w-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Add Payment Method</h2>
              <button onClick={() => setShowPaymentModal(false)} className="text-muted-foreground hover:text-foreground">
                <X className="size-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm text-muted-foreground">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="neu-inset h-12 w-full px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                You will be redirected to Paystack to securely add your payment method.
              </p>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowPaymentModal(false)}
                  disabled={addingPayment}
                  className="flex-1 rounded-full border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddPaymentMethod}
                  disabled={addingPayment || !email.trim()}
                  className="flex-1 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
                >
                  {addingPayment ? <Loader2 className="inline size-4 animate-spin" /> : "Continue to Paystack"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
