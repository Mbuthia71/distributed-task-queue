import { useState, useEffect } from 'react'
import { BarChart3, TrendingUp, AlertCircle, CheckCircle, Zap, Database, Globe, Shield } from 'lucide-react'
import { api } from '../lib/api'

interface MetricCard {
  label: string
  value: string
  change: number
  icon: React.ReactNode
  status: 'healthy' | 'warning' | 'critical'
}

export default function DashboardHome() {
  const [metrics, setMetrics] = useState<MetricCard[]>([])
  const [deployments, setDeployments] = useState<any[]>([])
  const [alerts, setAlerts] = useState<Array<{ id: string; type: 'warning' | 'error' | 'info'; message: string; time: string }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const loadData = async () => {
      try {
        // Fetch real deployments from API
        const deploymentsList = await api.listDeployments()
        setDeployments(deploymentsList || [])

        // Fetch usage data
        const usage = await api.usage()

        // Calculate metrics from real data
        const activeCount = deploymentsList?.filter((d: any) => d.status === 'running').length || 0
        const totalDeployments = deploymentsList?.length || 0
        const cpuPercent = usage?.cpu_percent || 0
        const memoryPercent = usage?.memory_percent || 0

        setMetrics([
          {
            label: 'Active Deployments',
            value: activeCount.toString(),
            change: 0,
            icon: <Globe className="w-6 h-6" />,
            status: activeCount > 0 ? 'healthy' : 'warning'
          },
          {
            label: 'Total Deployments',
            value: totalDeployments.toString(),
            change: 0,
            icon: <BarChart3 className="w-6 h-6" />,
            status: 'healthy'
          },
          {
            label: 'CPU Usage',
            value: cpuPercent.toFixed(1) + '%',
            change: 0,
            icon: <Zap className="w-6 h-6" />,
            status: cpuPercent > 80 ? 'critical' : cpuPercent > 60 ? 'warning' : 'healthy'
          },
          {
            label: 'Memory Usage',
            value: memoryPercent.toFixed(1) + '%',
            change: 0,
            icon: <Database className="w-6 h-6" />,
            status: memoryPercent > 80 ? 'critical' : memoryPercent > 60 ? 'warning' : 'healthy'
          }
        ])

        // Generate alerts based on actual data
        const newAlerts: typeof alerts = []
        if (deploymentsList?.some((d: any) => d.status === 'failed')) {
          newAlerts.push({
            id: 'alert-failed',
            type: 'error',
            message: 'One or more deployments have failed',
            time: 'Just now'
          })
        }
        if (cpuPercent > 80) {
          newAlerts.push({
            id: 'alert-cpu',
            type: 'warning',
            message: 'CPU usage is critically high',
            time: 'Just now'
          })
        }
        if (memoryPercent > 80) {
          newAlerts.push({
            id: 'alert-memory',
            type: 'warning',
            message: 'Memory usage is critically high',
            time: 'Just now'
          })
        }
        if (newAlerts.length === 0) {
          newAlerts.push({
            id: 'alert-healthy',
            type: 'info',
            message: 'All systems operational',
            time: 'Just now'
          })
        }
        setAlerts(newAlerts)
        setLoading(false)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data')
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
      case 'running':
        return 'text-emerald-600'
      case 'warning':
        return 'text-amber-600'
      case 'critical':
      case 'failed':
        return 'text-rose-600'
      case 'deploying':
        return 'text-cyan-600'
      default:
        return 'text-neutral-600'
    }
  }

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'healthy':
      case 'running':
        return 'bg-emerald-50'
      case 'warning':
        return 'bg-amber-50'
      case 'critical':
      case 'failed':
        return 'bg-rose-50'
      case 'deploying':
        return 'bg-cyan-50'
      default:
        return 'bg-neutral-50'
    }
  }

  const getStatusIndicator = (status: string) => {
    switch (status) {
      case 'healthy':
      case 'running':
        return 'bg-emerald-500'
      case 'warning':
        return 'bg-amber-500'
      case 'critical':
      case 'failed':
        return 'bg-rose-500'
      case 'deploying':
        return 'bg-cyan-500'
      default:
        return 'bg-neutral-400'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin mx-auto mb-4"></div>
          <p className="text-neutral-600">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-neutral-900">Dashboard</h1>
          <p className="text-neutral-600 mt-2">Welcome back! Here's your infrastructure at a glance.</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-neutral-500">Last updated: Just now</p>
          <p className="text-2xl font-semibold text-emerald-600 mt-1">All Systems Operational</p>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric) => (
          <div key={metric.label} className={`card ${getStatusBg(metric.status)}`}>
            <div className="flex items-start justify-between mb-4">
              <div className={`p-3 rounded-lg ${getStatusBg(metric.status)}`}>
                <div className={getStatusColor(metric.status)}>
                  {metric.icon}
                </div>
              </div>
              <div className={`flex items-center gap-1 text-sm font-medium ${metric.change >= 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                <TrendingUp className="w-4 h-4" />
                {metric.change > 0 ? '+' : ''}{metric.change}%
              </div>
            </div>
            <p className="text-neutral-600 text-sm mb-1">{metric.label}</p>
            <p className="text-3xl font-bold text-neutral-900">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Active Deployments */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-neutral-900">Active Deployments</h2>
              <button className="btn btn-sm btn-ghost">View All</button>
            </div>

            <div className="space-y-4">
              {deployments.map((deployment) => (
                <div key={deployment.id} className="flex items-center justify-between p-4 rounded-lg border border-neutral-200 hover:border-neutral-300 transition-colors">
                  <div className="flex items-center gap-4 flex-1">
                    <div className={`w-3 h-3 rounded-full ${getStatusIndicator(deployment.status)}`}></div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-neutral-900">{deployment.name}</h3>
                        <span className="text-xs px-2 py-1 rounded-full bg-primary-100 text-primary-700 font-medium">
                          {deployment.framework}
                        </span>
                      </div>
                      <p className="text-sm text-neutral-500 mt-1">Uptime: {deployment.uptime} • Last deploy: {deployment.lastDeploy}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 text-right">
                    <div>
                      <p className="text-xs text-neutral-500">CPU</p>
                      <p className="text-sm font-semibold text-neutral-900">{deployment.cpuUsage}%</p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">Memory</p>
                      <p className="text-sm font-semibold text-neutral-900">{deployment.memoryUsage}%</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Alerts */}
        <div>
          <div className="card">
            <h2 className="text-xl font-bold text-neutral-900 mb-6">Recent Alerts</h2>

            <div className="space-y-4">
              {alerts.map((alert) => (
                <div key={alert.id} className={`p-4 rounded-lg border-l-4 ${
                  alert.type === 'error' ? 'border-l-rose-500 bg-rose-50' :
                  alert.type === 'warning' ? 'border-l-amber-500 bg-amber-50' :
                  'border-l-cyan-500 bg-cyan-50'
                }`}>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {alert.type === 'error' ? (
                        <AlertCircle className="w-5 h-5 text-rose-600" />
                      ) : alert.type === 'warning' ? (
                        <AlertCircle className="w-5 h-5 text-amber-600" />
                      ) : (
                        <CheckCircle className="w-5 h-5 text-cyan-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-neutral-900">{alert.message}</p>
                      <p className="text-xs text-neutral-500 mt-1">{alert.time}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Deployment Stats */}
      <div className="card">
        <h2 className="text-xl font-bold text-neutral-900 mb-6">Deployment Overview</h2>
        {deployments.length === 0 ? (
          <p className="text-neutral-600 text-center py-8">No deployments yet. Create your first deployment to get started.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {deployments.slice(0, 6).map((deployment) => (
              <div key={deployment.id} className="p-4 rounded-lg border border-neutral-200 hover:border-neutral-300 transition-colors">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-neutral-900 text-sm truncate">{deployment.name}</h3>
                    <p className="text-xs text-neutral-500 mt-1">{deployment.framework || 'Unknown'}</p>
                  </div>
                  <div className={`w-2 h-2 rounded-full ${getStatusIndicator(deployment.status)}`}></div>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-600">Status</span>
                    <span className={`font-medium capitalize ${getStatusColor(deployment.status)}`}>{deployment.status}</span>
                  </div>
                  {deployment.cpuUsage !== undefined && (
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-600">CPU</span>
                      <span className="font-medium text-neutral-900">{deployment.cpuUsage}%</span>
                    </div>
                  )}
                  {deployment.memoryUsage !== undefined && (
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-600">Memory</span>
                      <span className="font-medium text-neutral-900">{deployment.memoryUsage}%</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-primary-100">
              <BarChart3 className="w-6 h-6 text-primary-600" />
            </div>
            <div>
              <p className="text-neutral-600 text-sm">Monthly Requests</p>
              <p className="text-2xl font-bold text-neutral-900">2.4M</p>
              <p className="text-xs text-emerald-600 mt-1">↑ 12% from last month</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-emerald-100">
              <CheckCircle className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <p className="text-neutral-600 text-sm">Uptime</p>
              <p className="text-2xl font-bold text-neutral-900">99.98%</p>
              <p className="text-xs text-neutral-500 mt-1">Last 30 days</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-cyan-100">
              <Database className="w-6 h-6 text-cyan-600" />
            </div>
            <div>
              <p className="text-neutral-600 text-sm">Data Stored</p>
              <p className="text-2xl font-bold text-neutral-900">48.2 GB</p>
              <p className="text-xs text-neutral-500 mt-1">Across 3 replicas</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
