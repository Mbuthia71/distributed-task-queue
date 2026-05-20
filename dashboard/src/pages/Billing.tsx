import { CreditCard, Zap, TrendingUp, FileText, CheckCircle } from 'lucide-react'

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
    <div>
      <div className="mb-8">
        <h1 className="text-gray-900 text-2xl font-bold">Billing & Usage</h1>
        <p className="text-gray-500 text-sm mt-1">Manage your plan, monitor usage, and view invoices</p>
      </div>

      {/* Current plan banner */}
      <div className="bg-gray-900 rounded-xl p-6 mb-8 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-white font-semibold">Free Plan</p>
            <p className="text-gray-400 text-sm">5 deployments · 100 emails/mo · 1GB bandwidth</p>
          </div>
        </div>
        <button className="bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
          Upgrade plan
        </button>
      </div>

      {/* Usage meters */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 mb-8">
        <h2 className="text-gray-900 font-semibold mb-5 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-gray-500" /> Usage This Month
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {usage.map(u => {
            const pct = Math.min((u.used / u.limit) * 100, 100)
            return (
              <div key={u.label}>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-gray-600 text-sm">{u.label}</p>
                  <p className="text-gray-900 text-sm font-medium">{u.used}/{u.limit}{u.unit}</p>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${pct > 80 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Plans */}
      <div className="mb-8">
        <h2 className="text-gray-900 font-semibold mb-4">Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map(plan => (
            <div key={plan.name} className={`bg-white border rounded-xl p-5 relative ${plan.current ? 'border-emerald-400 ring-1 ring-emerald-400' : 'border-gray-200'}`}>
              {plan.current && (
                <span className="absolute -top-2.5 left-4 bg-emerald-500 text-white text-xs font-medium px-2.5 py-0.5 rounded-full">Current plan</span>
              )}
              <div className="mb-4">
                <p className="text-gray-900 font-semibold">{plan.name}</p>
                <p className="text-gray-900 text-2xl font-bold mt-1">{plan.price}<span className="text-gray-400 text-sm font-normal">{plan.price !== 'Custom' ? '/mo' : ''}</span></p>
              </div>
              <ul className="space-y-2 mb-5">
                {plan.features.map(f => (
                  <li key={f} className="flex items-center gap-2 text-gray-600 text-sm">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              {!plan.current && (
                <button className="w-full bg-gray-900 hover:bg-gray-800 text-white text-sm font-medium py-2 rounded-lg transition-colors">
                  {plan.name === 'Enterprise' ? 'Contact us' : 'Upgrade'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Invoices */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
          <FileText className="w-4 h-4 text-gray-500" />
          <h2 className="text-gray-900 font-semibold">Invoices</h2>
        </div>
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <CreditCard className="w-8 h-8 text-gray-300 mb-3" />
          <p className="text-gray-400 text-sm">No invoices yet — you're on the free plan</p>
        </div>
      </div>
    </div>
  )
}
