import { CreditCard, Zap, TrendingUp, FileText, CheckCircle } from 'lucide-react'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'

const plans = [
  { name: 'Free', price: '$0', features: ['5 deployments/mo', '1GB bandwidth', '100 emails/mo', '1 team member'], current: true },
  { name: 'Pro', price: '$19', features: ['Unlimited deployments', '50GB bandwidth', '10,000 emails/mo', '10 team members', 'Custom domains'], current: false },
  { name: 'Enterprise', price: 'Custom', features: ['Everything in Pro', 'SLA guarantee', 'Priority support', 'SSO / SAML', 'Audit logs'], current: false },
]

const usage = [
  { label: 'API Calls', used: 0, limit: 10000, unit: '' },
  { label: 'Emails', used: 0, limit: 100, unit: '' },
  { label: 'Bandwidth', used: 0, limit: 1, unit: 'GB' },
  { label: 'Deployments', used: 0, limit: 5, unit: '' },
]

export default function Billing() {
  return (
    <div className="max-w-4xl">
      <div className="mb-8">
        <h1 className="text-ink text-4xl font-black tracking-tight">Billing & Usage</h1>
        <p className="text-ink-tertiary text-sm mt-1.5">Manage your plan, monitor usage, and view invoices</p>
      </div>

      {/* Current plan banner */}
      <div className="bg-ink rounded-card p-5 mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-accent rounded-lg flex items-center justify-center flex-shrink-0">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-surface font-bold">Free Plan</p>
            <p className="text-surface/50 text-sm">5 deployments · 100 emails/mo · 1 GB bandwidth</p>
          </div>
        </div>
        <Button variant="secondary" className="border-surface/20 text-surface hover:bg-surface/10">Upgrade plan</Button>
      </div>

      {/* Usage meters */}
      <div className="bg-surface rounded-card shadow-card border border-border p-6 mb-8">
        <h2 className="text-ink font-bold text-base mb-5">Usage this month</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {usage.map(u => {
            const pct = Math.min((u.used / u.limit) * 100, 100)
            return (
              <div key={u.label}>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-ink-secondary text-sm font-semibold">{u.label}</p>
                  <p className="text-ink-tertiary text-xs">{u.used}/{u.limit}{u.unit}</p>
                </div>
                <div className="h-1.5 bg-border rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${pct > 80 ? 'bg-danger' : 'bg-accent'}`} style={{ width: `${pct || 0}%` }} />
                </div>
                <p className="text-ink-disabled text-xs mt-1">{pct.toFixed(0)}% used</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Plans */}
      <h2 className="text-ink font-bold text-base mb-4">Plans</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {plans.map(plan => (
          <div key={plan.name} className={`bg-surface rounded-card border p-5 relative ${
            plan.current ? 'border-ink shadow-card-md' : 'border-border shadow-card'
          }`}>
            {plan.current && (
              <span className="absolute -top-3 left-4">
                <Badge variant="neutral">Current plan</Badge>
              </span>
            )}
            <div className="mb-4 pt-1">
              <p className="text-ink font-black text-base">{plan.name}</p>
              <p className="text-ink text-2xl font-black mt-1 tracking-tight">
                {plan.price}<span className="text-ink-tertiary text-sm font-normal">{plan.price !== 'Custom' ? '/mo' : ''}</span>
              </p>
            </div>
            <ul className="space-y-2 mb-5">
              {plan.features.map(f => (
                <li key={f} className="flex items-center gap-2 text-ink-secondary text-sm">
                  <CheckCircle className="w-3.5 h-3.5 text-accent flex-shrink-0" />{f}
                </li>
              ))}
            </ul>
            {!plan.current && (
              <Button variant="primary" size="sm" className="w-full">
                {plan.name === 'Enterprise' ? 'Contact us' : 'Upgrade'}
              </Button>
            )}
          </div>
        ))}
      </div>

      {/* Invoices */}
      <div className="bg-surface rounded-card shadow-card border border-border overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <FileText className="w-4 h-4 text-ink-tertiary" />
          <h2 className="text-ink font-bold text-base">Invoices</h2>
        </div>
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <CreditCard className="w-8 h-8 text-ink-disabled mb-3" />
          <p className="text-ink-secondary font-semibold text-sm">No invoices yet</p>
          <p className="text-ink-tertiary text-xs mt-1">You're on the free plan</p>
        </div>
      </div>
    </div>
  )
}
