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
  Download,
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
import { billing as mockBilling } from "@/lib/api";
import { getBilling } from "@/lib/services";
import { useApiData } from "@/hooks/useApiData";
import { USD, Num, formatDate } from "@/lib/format";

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
      <div className="neu-inset h-2.5 w-full overflow-hidden">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function BillingPage() {
  const [range, setRange] = useState<(typeof ranges)[number]>("Month");
  const { data: fetchedBilling } = useApiData(getBilling, mockBilling, []);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [addingPayment, setAddingPayment] = useState(false);
  const [email, setEmail] = useState("");
  // The real endpoint may not have card/renewal data populated yet — fall back
  // to mock display values for those specific fields rather than crashing.
  const billing = {
    ...fetchedBilling,
    card: fetchedBilling.card ?? mockBilling.card,
    renewalDate: fetchedBilling.renewalDate || mockBilling.renewalDate,
  };
  const pct = billing.planCompletionPct;
  const dash = 2 * Math.PI * 34;

  async function handleAddPaymentMethod() {
    if (!email.trim()) return;
    setAddingPayment(true);
    try {
      // Initialize Paystack payment
      const response = await fetch("/api/billing/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();
      if (data.authorization_url) {
        window.location.href = data.authorization_url;
      } else {
        alert("Failed to initialize payment");
      }
    } catch (err) {
      alert("Failed to add payment method");
    } finally {
      setAddingPayment(false);
    }
  }

  return (
    <div>
      <PageHeader title="Billing" description="Spend, payments, plan usage and invoices." />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Left column */}
        <div className="space-y-6">
          <div className="grid gap-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.15fr)]">
            {/* Payment card */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="card-anchor relative overflow-hidden p-6"
            >
              <div className="flex items-start justify-between">
                <div className="h-8 w-11 rounded-md bg-linear-to-br from-warning to-warning-soft opacity-90" />
                <button
                  onClick={() => setShowPaymentModal(true)}
                  className="neu-soft neu-pressable grid size-8 place-items-center rounded-full text-anchor-foreground/70 hover:text-anchor-foreground"
                  title="Add payment method"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <div className="num mt-8 text-lg tracking-[0.14em] text-anchor-foreground">
                {billing.card.number}
              </div>
              <div className="mt-6 flex items-end justify-between">
                <div>
                  <div className="text-[9px] uppercase tracking-widest text-anchor-foreground/50">
                    Card holder
                  </div>
                  <div className="text-sm font-medium">{billing.card.holder}</div>
                </div>
                <div className="text-right">
                  <div className="text-[9px] uppercase tracking-widest text-anchor-foreground/50">
                    Expires
                  </div>
                  <div className="num text-sm font-medium">{billing.card.expires}</div>
                </div>
              </div>
              <div className="absolute bottom-5 right-6 flex items-center">
                <span className="size-6 rounded-full bg-danger/80" />
                <span className="-ml-2.5 size-6 rounded-full bg-warning/80" />
              </div>
            </motion.div>

            {/* Upcoming payments */}
            <div>
              <SectionLabel>Upcoming payments</SectionLabel>
              <div className="grid gap-4 sm:grid-cols-2">
                {billing.upcoming.map((u, i) => (
                  <div key={u.id} className="neu-raised p-5 text-center">
                    <div className="mx-auto grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground">
                      {i === 0 ? <Briefcase className="size-5" /> : <Zap className="size-5" />}
                    </div>
                    <div className="mt-3 text-sm font-semibold text-foreground">{u.label}</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">{u.detail}</div>
                    <div className="num mt-2 text-sm font-bold text-foreground">{USD(u.amount, { decimals: 0 })}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      due {formatDate(u.dueAt)}
                    </div>
                  </div>
                ))}
              </div>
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
              {billing.transactions.map((t, i) => {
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
                    <div className="num text-sm font-semibold text-foreground">{USD(t.amount, { decimals: 0 })}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Usage */}
          <div className="neu-raised p-6">
            <SectionLabel>Usage this cycle</SectionLabel>
            <div className="mt-4 space-y-5">
              <UsageMeter label="Build minutes" used={billing.usage.buildMinutes.used} included={billing.usage.buildMinutes.included} unit="min" />
              <UsageMeter label="Bandwidth" used={billing.usage.bandwidthGb.used} included={billing.usage.bandwidthGb.included} unit="GB" />
              <UsageMeter label="Edge invocations" used={billing.usage.edgeInvocationsMillions.used} included={billing.usage.edgeInvocationsMillions.included} unit="M" />
              <UsageMeter label="Serverless seconds" used={billing.usage.serverlessSecondsThousands.used} included={billing.usage.serverlessSecondsThousands.included} unit="K" />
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
              {USD(billing.savedThisMonthUsd, { decimals: 2 })}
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
                    formatter={(v: number) => [USD(v, { decimals: 0 }), "Spend"]}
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
              <div className="text-xs text-anchor-foreground/60">Plan for {new Date(billing.renewalDate).getFullYear()}</div>
              <div className="display text-2xl">Completed</div>
              <div className="num mt-2 text-xs text-anchor-foreground/60">
                {billing.plan} · {billing.seats} seats · {USD(billing.planSeatPriceUsd, { decimals: 0 })}/seat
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
              <button className="neu-soft neu-pressable inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-foreground">
                <CreditCard className="size-3.5" /> Manage
              </button>
            </div>
            <div className="mt-4 flex items-center gap-3 text-sm">
              <div className="neu-soft grid size-10 place-items-center rounded-2xl">
                <Gauge className="size-4 text-foreground" />
              </div>
              <div>
                <div className="font-medium text-foreground">{billing.card.brand} ···· 7852</div>
                <div className="text-xs text-muted-foreground">
                  Renews {formatDate(billing.renewalDate)}
                </div>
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
              {billing.invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-border/60 last:border-0">
                  <td className="px-6 py-4 font-medium text-foreground">{inv.period}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{formatDate(inv.issuedAt)}</td>
                  <td className="num px-6 py-4 text-right font-medium">{USD(inv.amount)}</td>
                  <td className="px-6 py-4">
                    <StatusPill
                      status={inv.status}
                      tone={inv.status === "Paid" ? "success" : inv.status === "Failed" ? "danger" : "warning"}
                    />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button className="neu-soft neu-pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-foreground">
                      <Download className="size-3" /> PDF
                    </button>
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
