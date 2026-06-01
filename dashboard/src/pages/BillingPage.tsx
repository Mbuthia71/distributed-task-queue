import { useState, useEffect } from 'react'
import { CreditCard, TrendingUp, AlertCircle, CheckCircle, Download, Eye, EyeOff } from 'lucide-react'

interface UsageMetric {
  name: string
  used: number
  limit: number
  unit: string
  percentage: number
  cost: number
  status: 'ok' | 'warning' | 'critical'
}

interface Invoice {
  id: string
  date: string
  amount: number
  status: 'paid' | 'pending' | 'overdue'
  items: number
  downloadUrl: string
}

interface CostForecast {
  month: string
  projected: number
  actual?: number
}

export default function BillingPage() {
  const [plan, setPlan] = useState('pro')
  const [usage, setUsage] = useState<Record<string, UsageMetric>>({})
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [forecast, setForecast] = useState<CostForecast[]>([])
  const [showCosts, setShowCosts] = useState(true)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setTimeout(() => {
      setUsage({
        cpu: {
          name: 'CPU Hours',
          used: 1240,
          limit: 2000,
          unit: 'hours',
          percentage: 62,
          cost: 124.00,
          status: 'ok'
        },
        memory: {
          name: 'Memory GB-Hours',
          used: 4850,
          limit: 8000,
          unit: 'GB-hours',
          percentage: 61,
          cost: 97.00,
          status: 'ok'
        },
        bandwidth: {
          name: 'Bandwidth',
          used: 450,
          limit: 1000,
          unit: 'GB',
          percentage: 45,
          cost: 45.00,
          status: 'ok'
        },
        storage: {
          name: 'Storage',
          used: 48.2,
          limit: 100,
          unit: 'GB',
          percentage: 48,
          cost: 24.10,
          status: 'ok'
        },
        requests: {
          name: 'API Requests',
          used: 2400000,
          limit: 10000000,
          unit: 'requests',
          percentage: 24,
          cost: 0,
          status: 'ok'
        },
        emails: {
          name: 'Emails Sent',
          used: 8500,
          limit: 50000,
          unit: 'emails',
          percentage: 17,
          cost: 42.50,
          status: 'ok'
        }
      })

      setInvoices([
        {
          id: 'INV-2026-06-001',
          date: 'June 1, 2026',
          amount: 332.60,
          status: 'paid',
          items: 6,
          downloadUrl: '#'
        },
        {
          id: 'INV-2026-05-001',
          date: 'May 1, 2026',
          amount: 318.45,
          status: 'paid',
          items: 6,
          downloadUrl: '#'
        },
        {
          id: 'INV-2026-04-001',
          date: 'April 1, 2026',
          amount: 325.20,
          status: 'paid',
          items: 6,
          downloadUrl: '#'
        }
      ])

      setForecast([
        { month: 'June', projected: 332.60, actual: 332.60 },
        { month: 'July', projected: 345.80 },
        { month: 'August', projected: 358.20 },
        { month: 'September', projected: 372.50 }
      ])

      setLoading(false)
    }, 600)
  }, [])

  const totalMonthlyUsage = Object.values(usage).reduce((sum, m) => sum + m.cost, 0)
  const projectedMonthlyUsage = totalMonthlyUsage * 1.15 // 15% buffer

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ok':
        return 'text-emerald-600'
      case 'warning':
        return 'text-amber-600'
      case 'critical':
        return 'text-rose-600'
      default:
        return 'text-neutral-600'
    }
  }

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'ok':
        return 'bg-emerald-50'
      case 'warning':
        return 'bg-amber-50'
      case 'critical':
        return 'bg-rose-50'
      default:
        return 'bg-neutral-50'
    }
  }

  const getInvoiceStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'text-emerald-600'
      case 'pending':
        return 'text-amber-600'
      case 'overdue':
        return 'text-rose-600'
      default:
        return 'text-neutral-600'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin mx-auto mb-4"></div>
          <p className="text-neutral-600">Loading billing information...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-neutral-900">Billing & Usage</h1>
          <p className="text-neutral-600 mt-2">Manage your plan, track usage, and view invoices</p>
        </div>
        <button className="btn btn-primary flex items-center gap-2">
          <CreditCard className="w-5 h-5" />
          Manage Payment Method
        </button>
      </div>

      {/* Current Plan & Cost Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-neutral-900 mb-2">Pro Plan</h2>
                <p className="text-neutral-600">Billed monthly on the 1st of each month</p>
              </div>
              <button className="btn btn-sm btn-secondary">Change Plan</button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 rounded-lg bg-neutral-50 mb-6">
              <div>
                <p className="text-neutral-600 text-sm mb-1">Plan Price</p>
                <p className="text-2xl font-bold text-neutral-900">$99/mo</p>
              </div>
              <div>
                <p className="text-neutral-600 text-sm mb-1">Current Usage</p>
                <p className="text-2xl font-bold text-neutral-900">${totalMonthlyUsage.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-neutral-600 text-sm mb-1">Projected Total</p>
                <p className="text-2xl font-bold text-neutral-900">${(99 + projectedMonthlyUsage).toFixed(2)}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-neutral-600">✓ 2 CPU cores per deployment</span>
                <span className="text-emerald-600 font-medium">Included</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-neutral-600">✓ 2 GB memory per deployment</span>
                <span className="text-emerald-600 font-medium">Included</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-neutral-600">✓ 1 TB bandwidth/month</span>
                <span className="text-emerald-600 font-medium">Included</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-neutral-600">✓ 50K emails/month</span>
                <span className="text-emerald-600 font-medium">Included</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-neutral-600">✓ 99.9% uptime SLA</span>
                <span className="text-emerald-600 font-medium">Included</span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="space-y-6">
          <div className="card">
            <p className="text-neutral-600 text-sm mb-2">Next Billing Date</p>
            <p className="text-2xl font-bold text-neutral-900">July 1, 2026</p>
            <p className="text-xs text-neutral-500 mt-2">30 days remaining</p>
          </div>

          <div className="card">
            <p className="text-neutral-600 text-sm mb-2">Account Status</p>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
              <p className="text-lg font-bold text-emerald-600">Active</p>
            </div>
            <p className="text-xs text-neutral-500 mt-2">All payments current</p>
          </div>

          <div className="card">
            <p className="text-neutral-600 text-sm mb-2">Payment Method</p>
            <p className="text-lg font-bold text-neutral-900">•••• 4242</p>
            <p className="text-xs text-neutral-500 mt-2">Visa • Expires 12/28</p>
          </div>
        </div>
      </div>

      {/* Usage Breakdown */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-neutral-900">Usage This Month</h2>
          <button
            onClick={() => setShowCosts(!showCosts)}
            className="p-2 hover:bg-neutral-100 rounded-lg transition-colors"
          >
            {showCosts ? (
              <EyeOff className="w-5 h-5 text-neutral-600" />
            ) : (
              <Eye className="w-5 h-5 text-neutral-600" />
            )}
          </button>
        </div>

        <div className="space-y-4">
          {Object.entries(usage).map(([key, metric]) => (
            <div key={key} className={`p-4 rounded-lg border border-neutral-200 ${getStatusBg(metric.status)}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <h3 className="font-semibold text-neutral-900">{metric.name}</h3>
                  <p className="text-sm text-neutral-600 mt-1">
                    {metric.used.toLocaleString()} / {metric.limit.toLocaleString()} {metric.unit}
                  </p>
                </div>
                <div className="text-right">
                  {showCosts && (
                    <p className="text-lg font-bold text-neutral-900">${metric.cost.toFixed(2)}</p>
                  )}
                  <p className={`text-sm font-medium ${getStatusColor(metric.status)}`}>
                    {metric.percentage}%
                  </p>
                </div>
              </div>

              <div className="w-full h-2 rounded-full bg-neutral-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    metric.status === 'ok' ? 'bg-emerald-500' :
                    metric.status === 'warning' ? 'bg-amber-500' :
                    'bg-rose-500'
                  }`}
                  style={{ width: `${Math.min(metric.percentage, 100)}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cost Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-xl font-bold text-neutral-900 mb-6">Cost Forecast</h2>

          <div className="space-y-4">
            {forecast.map((item, idx) => {
              const maxCost = Math.max(...forecast.map(f => Math.max(f.projected, f.actual || 0)))
              return (
                <div key={idx} className="flex items-center gap-4">
                  <div className="w-20">
                    <p className="text-sm font-medium text-neutral-900">{item.month}</p>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-end gap-2 h-12">
                      <div
                        className="flex-1 rounded-t bg-primary-500 opacity-60"
                        style={{ height: `${(item.actual || item.projected) / maxCost * 100}%` }}
                        title={`${item.actual ? 'Actual' : 'Projected'}: $${(item.actual || item.projected).toFixed(2)}`}
                      ></div>
                      {!item.actual && (
                        <div
                          className="flex-1 rounded-t bg-primary-300"
                          style={{ height: `${item.projected / maxCost * 100}%` }}
                          title={`Projected: $${item.projected.toFixed(2)}`}
                        ></div>
                      )}
                    </div>
                  </div>
                  <div className="w-20 text-right">
                    <p className="text-sm font-semibold text-neutral-900">
                      ${(item.actual || item.projected).toFixed(2)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-6 p-4 rounded-lg bg-neutral-50 flex items-center gap-3">
            <TrendingUp className="w-5 h-5 text-primary-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-neutral-900">Projected annual cost</p>
              <p className="text-lg font-bold text-neutral-900">${(99 * 12 + totalMonthlyUsage * 12).toFixed(2)}</p>
            </div>
          </div>
        </div>

        {/* Plan Comparison */}
        <div className="card">
          <h2 className="text-xl font-bold text-neutral-900 mb-6">Upgrade Options</h2>

          <div className="space-y-4">
            <div className="p-4 rounded-lg border-2 border-primary-500 bg-primary-50">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-bold text-neutral-900">Pro Plan</h3>
                  <p className="text-sm text-neutral-600 mt-1">Current plan</p>
                </div>
                <span className="text-lg font-bold text-primary-600">$99/mo</span>
              </div>
              <button className="w-full btn btn-sm btn-primary">Current Plan</button>
            </div>

            <div className="p-4 rounded-lg border border-neutral-200 hover:border-neutral-300 transition-colors">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-bold text-neutral-900">Enterprise</h3>
                  <p className="text-sm text-neutral-600 mt-1">Unlimited resources</p>
                </div>
                <span className="text-lg font-bold text-neutral-900">Custom</span>
              </div>
              <button className="w-full btn btn-sm btn-secondary">Contact Sales</button>
            </div>
          </div>
        </div>
      </div>

      {/* Invoices */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-neutral-900">Invoices</h2>
          <button className="btn btn-sm btn-secondary">View All</button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-neutral-200">
                <th className="text-left py-3 px-4 font-semibold text-neutral-900">Invoice</th>
                <th className="text-left py-3 px-4 font-semibold text-neutral-900">Date</th>
                <th className="text-left py-3 px-4 font-semibold text-neutral-900">Amount</th>
                <th className="text-left py-3 px-4 font-semibold text-neutral-900">Items</th>
                <th className="text-left py-3 px-4 font-semibold text-neutral-900">Status</th>
                <th className="text-left py-3 px-4 font-semibold text-neutral-900">Action</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="border-b border-neutral-200 hover:bg-neutral-50 transition-colors">
                  <td className="py-4 px-4 font-medium text-neutral-900">{invoice.id}</td>
                  <td className="py-4 px-4 text-neutral-600">{invoice.date}</td>
                  <td className="py-4 px-4 font-semibold text-neutral-900">${invoice.amount.toFixed(2)}</td>
                  <td className="py-4 px-4 text-neutral-600">{invoice.items} items</td>
                  <td className="py-4 px-4">
                    <span className={`inline-flex items-center gap-1 text-sm font-medium ${getInvoiceStatusColor(invoice.status)}`}>
                      {invoice.status === 'paid' && <CheckCircle className="w-4 h-4" />}
                      {invoice.status === 'pending' && <AlertCircle className="w-4 h-4" />}
                      {invoice.status === 'overdue' && <AlertCircle className="w-4 h-4" />}
                      {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <button className="p-2 hover:bg-neutral-200 rounded-lg transition-colors">
                      <Download className="w-4 h-4 text-neutral-600" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
