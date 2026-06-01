import { useState, useEffect } from 'react'
import { BarChart3, TrendingUp, AlertCircle, CheckCircle, Zap, Database, Globe, Shield } from 'lucide-react'

interface MetricCard {
  label: string
  value: string
  change: number
  icon: React.ReactNode
  status: 'healthy' | 'warning' | 'critical'
}

interface Deployment {
  id: string
  name: string
  status: 'running' | 'deploying' | 'failed' | 'stopped'
  framework: string
  cpuUsage: number
  memoryUsage: number
  uptime: string
  lastDeploy: string
}

interface ClusterNode {
  id: string
  name: string
  status: 'healthy' | 'unhealthy' | 'offline'
  role: 'primary' | 'replica' | 'standby'
  service: 'postgres' | 'redis' | 'nameserver'
  cpuUsage: number
  memoryUsage: number
  lastHeartbeat: string
}

export default function DashboardHome() {
  const [metrics, setMetrics] = useState<MetricCard[]>([])
  const [deployments, setDeployments] = useState<Deployment[]>([])
  const [clusterNodes, setClusterNodes] = useState<ClusterNode[]>([])
  const [alerts, setAlerts] = useState<Array<{ id: string; type: 'warning' | 'error' | 'info'; message: string; time: string }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Simulate loading metrics
    setTimeout(() => {
      setMetrics([
        {
          label: 'Active Deployments',
          value: '24',
          change: 3,
          icon: <Globe className="w-6 h-6" />,
          status: 'healthy'
        },
        {
          label: 'CPU Usage',
          value: '45%',
          change: -5,
          icon: <Zap className="w-6 h-6" />,
          status: 'healthy'
        },
        {
          label: 'Memory Usage',
          value: '62%',
          change: 2,
          icon: <Database className="w-6 h-6" />,
          status: 'warning'
        },
        {
          label: 'Cluster Health',
          value: '9/9',
          change: 0,
          icon: <Shield className="w-6 h-6" />,
          status: 'healthy'
        }
      ])

      setDeployments([
        {
          id: '1',
          name: 'api.example.com',
          status: 'running',
          framework: 'FastAPI',
          cpuUsage: 32,
          memoryUsage: 48,
          uptime: '45d 12h',
          lastDeploy: '2 hours ago'
        },
        {
          id: '2',
          name: 'dashboard.example.com',
          status: 'running',
          framework: 'Nuxt',
          cpuUsage: 18,
          memoryUsage: 35,
          uptime: '60d 5h',
          lastDeploy: '5 days ago'
        },
        {
          id: '3',
          name: 'blog.example.com',
          status: 'running',
          framework: 'Astro',
          cpuUsage: 8,
          memoryUsage: 22,
          uptime: '120d 3h',
          lastDeploy: '2 weeks ago'
        },
        {
          id: '4',
          name: 'api-v2.example.com',
          status: 'deploying',
          framework: 'NestJS',
          cpuUsage: 0,
          memoryUsage: 0,
          uptime: '0h',
          lastDeploy: 'In progress'
        }
      ])

      setClusterNodes([
        {
          id: 'node-1',
          name: 'postgres-primary',
          status: 'healthy',
          role: 'primary',
          service: 'postgres',
          cpuUsage: 28,
          memoryUsage: 55,
          lastHeartbeat: '2s ago'
        },
        {
          id: 'node-2',
          name: 'postgres-replica-1',
          status: 'healthy',
          role: 'replica',
          service: 'postgres',
          cpuUsage: 22,
          memoryUsage: 48,
          lastHeartbeat: '2s ago'
        },
        {
          id: 'node-3',
          name: 'redis-cluster-1',
          status: 'healthy',
          role: 'primary',
          service: 'redis',
          cpuUsage: 15,
          memoryUsage: 42,
          lastHeartbeat: '1s ago'
        },
        {
          id: 'node-4',
          name: 'nameserver-primary',
          status: 'healthy',
          role: 'primary',
          service: 'nameserver',
          cpuUsage: 8,
          memoryUsage: 18,
          lastHeartbeat: '3s ago'
        }
      ])

      setAlerts([
        {
          id: '1',
          type: 'warning',
          message: 'Memory usage approaching limit on node postgres-replica-1',
          time: '5 minutes ago'
        },
        {
          id: '2',
          type: 'info',
          message: 'Deployment api-v2.example.com started successfully',
          time: '12 minutes ago'
        },
        {
          id: '3',
          type: 'info',
          message: 'Daily backup completed: 2.4 GB backed up',
          time: '1 hour ago'
        }
      ])

      setLoading(false)
    }, 800)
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

      {/* Cluster Status */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-neutral-900">Cluster Status</h2>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-sm text-emerald-600 font-medium">All nodes healthy</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {clusterNodes.map((node) => (
            <div key={node.id} className="p-4 rounded-lg border border-neutral-200 hover:border-neutral-300 transition-colors">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-neutral-900 text-sm">{node.name}</h3>
                  <p className="text-xs text-neutral-500 mt-1">{node.service}</p>
                </div>
                <div className={`w-2 h-2 rounded-full ${getStatusIndicator(node.status)}`}></div>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-600">Role</span>
                  <span className="font-medium text-neutral-900 capitalize">{node.role}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-600">CPU</span>
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-primary-500 to-primary-600"
                        style={{ width: `${node.cpuUsage}%` }}
                      ></div>
                    </div>
                    <span className="font-medium text-neutral-900 w-8 text-right">{node.cpuUsage}%</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-600">Memory</span>
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-primary-500 to-primary-600"
                        style={{ width: `${node.memoryUsage}%` }}
                      ></div>
                    </div>
                    <span className="font-medium text-neutral-900 w-8 text-right">{node.memoryUsage}%</span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-neutral-200">
                  <span className="text-neutral-600">Heartbeat</span>
                  <span className="font-medium text-emerald-600">{node.lastHeartbeat}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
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
