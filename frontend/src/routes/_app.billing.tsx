import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Download, CreditCard, Zap, CheckCircle, Loader2 } from "lucide-react";
import { SurfaceCard, SectionLabel } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { savannah, type Invoice, type Usage } from "@/lib/savannah-client";
import { USD, Num, formatDate } from "@/lib/format";
import { useEffect, useState } from "react";

type BillingPlan = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  features: string[];
};

type Subscription = {
  plan_id: string;
  status: 'active' | 'cancelled' | 'pending';
  current_period_end: string;
};

function fmtAmount(amount: number, currency: string) {
  if (amount === 0) return 'Free';
  return `${currency} ${amount.toLocaleString()}`;
}

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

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
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [currentPlan, setCurrentPlan] = useState<BillingPlan | null>(null);
  const [upgrading, setUpgrading] = useState<string | null>(null);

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

  // Mock plans data - replace with actual API call
  useEffect(() => {
    setPlans([
      {
        id: 'starter',
        name: 'Starter',
        amount: 0,
        currency: 'KES',
        features: ['1 deployment', '100 build minutes', '1 GB bandwidth', 'Community support'],
      },
      {
        id: 'pro',
        name: 'Pro',
        amount: 2500,
        currency: 'KES',
        features: ['10 deployments', '1000 build minutes', '10 GB bandwidth', 'Priority support', 'Custom domains'],
      },
      {
        id: 'enterprise',
        name: 'Enterprise',
        amount: 10000,
        currency: 'KES',
        features: ['Unlimited deployments', 'Unlimited build minutes', '100 GB bandwidth', '24/7 support', 'SLA guarantee', 'Dedicated support'],
      },
    ]);
    setSubscription({
      plan_id: 'starter',
      status: 'active',
      current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
    setCurrentPlan({
      id: 'starter',
      name: 'Starter',
      amount: 0,
      currency: 'KES',
      features: ['1 deployment', '100 build minutes', '1 GB bandwidth', 'Community support'],
    });
  }, []);

  async function handleUpgrade(planId: string) {
    setUpgrading(planId);
    // Implement API call to upgrade plan
    setTimeout(() => {
      setUpgrading(null);
      setSubscription(prev => prev ? { ...prev, plan_id: planId } : null);
      const plan = plans.find(p => p.id === planId);
      if (plan) setCurrentPlan(plan);
    }, 2000);
  }

  const activePlanId = subscription?.plan_id ?? 'starter';

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  if (!billingData) {
    return <div className="flex items-center justify-center min-h-screen">Failed to load billing data</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-3xl font-bold text-foreground">Billing & Usage</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your plan and view payment history</p>
      </div>

      {/* Current plan banner */}
      <div className="card-elev p-6 flex items-center justify-between bg-gradient-to-r from-primary/10 to-orange-500/5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
            <Zap className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <p className="text-foreground font-bold">{currentPlan?.name ?? 'Starter'} Plan</p>
            <p className="text-muted-foreground text-sm">
              {currentPlan?.features?.slice(0, 3).join(' · ') ?? 'Free tier'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {subscription?.status === 'active' && subscription.plan_id !== 'starter' && (
            <span className="text-muted-foreground/60 text-xs">
              Renews {subscription.current_period_end ? fmtDate(subscription.current_period_end) : '—'}
            </span>
          )}
          <span className={`text-xs font-semibold px-2 py-1 rounded ${
            subscription?.status === 'active' ? 'bg-success-soft text-success-foreground' :
            subscription?.status === 'cancelled' ? 'bg-danger-soft text-danger-foreground' :
            'bg-warning-soft text-warning-foreground'
          }`}>
            {subscription?.status ?? 'active'}
          </span>
        </div>
      </div>

      {/* Plans */}
      <div>
        <h2 className="display text-lg font-bold text-foreground mb-4">Choose a Plan</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map(plan => {
            const isCurrent = plan.id === activePlanId;
            const isUpgrading = upgrading === plan.id;
            return (
              <div key={plan.id} className={`card-elev relative flex flex-col transition-all duration-300 ${
                isCurrent ? 'border-2 border-primary' : 'hover:border-primary/50'
              }`}>
                {isCurrent && (
                  <span className="absolute -top-3 left-4">
                    <span className="text-xs font-semibold px-2 py-1 rounded-full bg-primary text-primary-foreground">Current plan</span>
                  </span>
                )}
                <div className="mb-4 pt-1">
                  <p className="display text-base font-bold text-foreground">{plan.name}</p>
                  <p className="display text-2xl font-black mt-1 tracking-tight text-foreground">
                    {fmtAmount(plan.amount, plan.currency)}
                    {plan.amount > 0 && <span className="text-muted-foreground text-sm font-normal">/mo</span>}
                  </p>
                </div>
                <ul className="space-y-2 mb-5 flex-1">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-center gap-2 text-sm text-foreground">
                      <CheckCircle className="w-3.5 h-3.5 text-primary flex-shrink-0" />{f}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => handleUpgrade(plan.id)}
                  disabled={isCurrent || isUpgrading}
                  className={`btn-pill-frost w-full ${isCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isUpgrading ? 'Processing...' : isCurrent ? 'Current' : 'Upgrade'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Usage */}
      {billingData && (
        <SurfaceCard>
          <SectionLabel>Usage this cycle</SectionLabel>
          <div className="space-y-5">
            <UsageMeter label="Build minutes" used={billingData.usage.buildMinutes.used} included={billingData.usage.buildMinutes.included} unit="min" />
            <UsageMeter label="Bandwidth" used={billingData.usage.bandwidthGb.used} included={billingData.usage.bandwidthGb.included} unit="GB" />
            <UsageMeter label="Edge invocations" used={billingData.usage.edgeInvocationsMillions.used} included={billingData.usage.edgeInvocationsMillions.included} unit="M" />
            <UsageMeter label="Serverless seconds" used={billingData.usage.serverlessSecondsThousands.used} included={billingData.usage.serverlessSecondsThousands.included} unit="K" />
          </div>
        </SurfaceCard>
      )}

      {/* Invoices */}
      {billingData && (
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
      )}
    </div>
  );
}
