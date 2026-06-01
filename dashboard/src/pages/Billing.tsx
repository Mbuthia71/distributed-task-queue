import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CreditCard, Zap, CheckCircle, FileText, AlertCircle, Loader2 } from 'lucide-react'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import { useToast } from '../components/ui/Toast'
import { api } from '../lib/api'
import type { BillingPlan, Subscription, BillingTransaction } from '../types'

function fmtAmount(amount: number, currency: string) {
  if (amount === 0) return 'Free'
  return `${currency} ${amount.toLocaleString()}`
}

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Billing() {
  const [plans, setPlans] = useState<BillingPlan[]>([])
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [currentPlan, setCurrentPlan] = useState<BillingPlan | null>(null)
  const [transactions, setTransactions] = useState<BillingTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [upgrading, setUpgrading] = useState<string | null>(null)
  const { addToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    const status = searchParams.get('status')
    if (status === 'success') {
      addToast('Payment successful! Your plan has been upgraded.', 'success')
      setSearchParams({})
    } else if (status === 'failed') {
      addToast('Payment failed or was cancelled. Please try again.', 'error')
      setSearchParams({})
    }
  }, [])

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const [plansRes, subRes, txRes] = await Promise.all([
          api.getBillingPlans(),
          api.getSubscription(),
          api.getTransactions(),
        ])
        setPlans(plansRes)
        setSubscription(subRes.subscription)
        setCurrentPlan(subRes.plan)
        setTransactions(txRes)
      } catch {
        addToast('Failed to load billing info', 'error')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  async function handleUpgrade(planId: string) {
    setUpgrading(planId)
    try {
      const res = await api.initializeBilling(planId)
      if (res.authorization_url) {
        window.location.href = res.authorization_url
      } else {
        addToast('Switched to Starter plan', 'success')
        const subRes = await api.getSubscription()
        setSubscription(subRes.subscription)
        setCurrentPlan(subRes.plan)
      }
    } catch (e: any) {
      addToast(typeof e === 'string' ? e : e?.message || 'Failed to initialize payment', 'error')
    } finally {
      setUpgrading(null)
    }
  }

  const activePlanId = subscription?.plan_id ?? 'starter'

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-ink-tertiary" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Billing & Usage</h1>
        <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Manage your plan and view payment history</p>
      </div>

      {/* Current plan banner */}
      <div className="bg-gradient-to-r from-accent/10 to-orange-500/5 rounded-lg p-6 mb-8 flex items-center justify-between border border-accent/20 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-accent rounded-lg flex items-center justify-center flex-shrink-0">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-ink font-bold">{currentPlan?.name ?? 'Starter'} Plan</p>
            <p className="text-ink-tertiary text-sm">
              {currentPlan?.features?.slice(0, 3).join(' · ') ?? 'Free tier'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {subscription?.status === 'active' && subscription.plan_id !== 'starter' && (
            <span className="text-surface/60 text-xs">
              Renews {subscription.current_period_end ? fmtDate(subscription.current_period_end) : '—'}
            </span>
          )}
          <Badge variant={subscription?.status === 'active' ? 'active' : subscription?.status === 'cancelled' ? 'failed' : 'pending'}>
            {subscription?.status ?? 'active'}
          </Badge>
        </div>
      </div>

      {/* Plans */}
      <h2 className="text-ink font-bold text-base mb-4">Choose a Plan</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        {plans.map(plan => {
          const isCurrent = plan.id === activePlanId
          const isUpgrading = upgrading === plan.id
          return (
            <div key={plan.id} className={`bg-gradient-to-br from-surface-raised to-surface rounded-lg border p-6 relative flex flex-col transition-all duration-300 ${
              isCurrent ? 'border-accent shadow-lg ring-2 ring-accent/20' : 'border-border shadow-md hover:shadow-lg hover:border-accent/30'
            }`}>
              {isCurrent && (
                <span className="absolute -top-3 left-4">
                  <Badge variant="neutral">Current plan</Badge>
                </span>
              )}
              <div className="mb-4 pt-1">
                <p className="text-ink font-black text-base">{plan.name}</p>
                <p className="text-ink text-2xl font-black mt-1 tracking-tight">
                  {fmtAmount(plan.amount, plan.currency)}
                  {plan.amount > 0 && <span className="text-ink-tertiary text-sm font-normal">/mo</span>}
                </p>
              </div>
              <ul className="space-y-2 mb-5 flex-1">
                {plan.features.map(f => (
                  <li key={f} className="flex items-center gap-2 text-ink-secondary text-sm">
                    <CheckCircle className="w-3.5 h-3.5 text-accent flex-shrink-0" />{f}
                  </li>
                ))}
              </ul>
              {isCurrent ? (
                <div className="w-full text-center text-ink-tertiary text-sm py-2 font-semibold">Current plan</div>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full"
                  onClick={() => handleUpgrade(plan.id)}
                  disabled={isUpgrading}
                >
                  {isUpgrading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : plan.amount === 0 ? 'Switch to Free' : 'Upgrade →'}
                </Button>
              )}
            </div>
          )
        })}
      </div>

      {/* Transaction history */}
      <div className="bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border overflow-hidden">
        <div className="px-6 py-5 border-b border-border/50 flex items-center gap-2 bg-gradient-to-r from-transparent to-accent/5">
          <FileText className="w-4 h-4 text-accent" />
          <h2 className="text-ink font-bold text-base">Payment History</h2>
        </div>
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <CreditCard className="w-8 h-8 text-ink-disabled mb-3" />
            <p className="text-ink-secondary font-semibold text-sm">No payments yet</p>
            <p className="text-ink-tertiary text-xs mt-1">Upgrade your plan to see payment history here</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="px-5 py-3 text-left text-ink-tertiary font-semibold text-xs">Date</th>
                <th className="px-5 py-3 text-left text-ink-tertiary font-semibold text-xs">Plan</th>
                <th className="px-5 py-3 text-left text-ink-tertiary font-semibold text-xs">Amount</th>
                <th className="px-5 py-3 text-left text-ink-tertiary font-semibold text-xs">Status</th>
                <th className="px-5 py-3 text-left text-ink-tertiary font-semibold text-xs">Reference</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map(tx => (
                <tr key={tx.id} className="border-b border-border last:border-0 hover:bg-border/20 transition-colors">
                  <td className="px-5 py-3 text-ink-secondary">{fmtDate(tx.created_at)}</td>
                  <td className="px-5 py-3 text-ink font-semibold capitalize">{tx.plan_id}</td>
                  <td className="px-5 py-3 text-ink">{fmtAmount(tx.amount, tx.currency)}</td>
                  <td className="px-5 py-3">
                    <Badge variant={tx.status === 'success' ? 'active' : tx.status === 'failed' ? 'failed' : 'pending'}>
                      {tx.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-3 text-ink-tertiary font-mono text-xs">{tx.ps_reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Info box */}
      <div className="mt-6 flex items-start gap-3 p-4 bg-gradient-to-br from-surface-raised to-surface border border-border rounded-lg text-sm text-ink-secondary shadow-sm">
        <AlertCircle className="w-4 h-4 text-ink-tertiary flex-shrink-0 mt-0.5" />
        <p>
          Payments are processed securely via <strong className="text-ink">Paystack</strong>.
          All prices are in <strong className="text-ink">KES</strong> and billed monthly.
          For billing support contact <strong className="text-ink">support@savannahcloud.com</strong>.
        </p>
      </div>
    </div>
  )
}
