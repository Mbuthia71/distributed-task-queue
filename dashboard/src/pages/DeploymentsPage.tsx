import { useState, useEffect } from 'react'
import { Plus, Search, Filter, MoreVertical, Zap, Database, Globe, Clock, AlertCircle, CheckCircle, Play, Pause, Trash2, Copy } from 'lucide-react'

interface DeploymentDetail {
  id: string
  name: string
  domain: string
  status: 'running' | 'deploying' | 'failed' | 'stopped'
  framework: string
  plan: 'starter' | 'pro' | 'enterprise'
  cpuLimit: number
  memoryLimit: number
  cpuUsage: number
  memoryUsage: number
  diskUsage: number
  uptime: string
  lastDeploy: string
  deployTime: string
  replicas: number
  healthCheck: 'healthy' | 'degraded' | 'unhealthy'
  requests24h: number
  errors24h: number
  avgResponseTime: number
}

export default function DeploymentsPage() {
  const [deployments, setDeployments] = useState<DeploymentDetail[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterFramework, setFilterFramework] = useState<string>('all')
  const [loading, setLoading] = useState(true)
  const [selectedDeployment, setSelectedDeployment] = useState<string | null>(null)

  useEffect(() => {
    setTimeout(() => {
      setDeployments([
        {
          id: '1',
          name: 'Production API',
          domain: 'api.example.com',
          status: 'running',
          framework: 'FastAPI',
          plan: 'pro',
          cpuLimit: 2.0,
          memoryLimit: 2048,
          cpuUsage: 32,
          memoryUsage: 48,
          diskUsage: 2.4,
          uptime: '45d 12h',
          lastDeploy: '2 hours ago',
          deployTime: '3m 24s',
          replicas: 3,
          healthCheck: 'healthy',
          requests24h: 1240000,
          errors24h: 12,
          avgResponseTime: 145
        },
        {
          id: '2',
          name: 'Dashboard',
          domain: 'dashboard.example.com',
          status: 'running',
          framework: 'Nuxt',
          plan: 'pro',
          cpuLimit: 1.0,
          memoryLimit: 1024,
          cpuUsage: 18,
          memoryUsage: 35,
          diskUsage: 1.2,
          uptime: '60d 5h',
          lastDeploy: '5 days ago',
          deployTime: '2m 15s',
          replicas: 2,
          healthCheck: 'healthy',
          requests24h: 450000,
          errors24h: 2,
          avgResponseTime: 89
        },
        {
          id: '3',
          name: 'Blog',
          domain: 'blog.example.com',
          status: 'running',
          framework: 'Astro',
          plan: 'starter',
          cpuLimit: 0.5,
          memoryLimit: 512,
          cpuUsage: 8,
          memoryUsage: 22,
          diskUsage: 0.8,
          uptime: '120d 3h',
          lastDeploy: '2 weeks ago',
          deployTime: '1m 45s',
          replicas: 1,
          healthCheck: 'healthy',
          requests24h: 125000,
          errors24h: 0,
          avgResponseTime: 52
        },
        {
          id: '4',
          name: 'API v2',
          domain: 'api-v2.example.com',
          status: 'deploying',
          framework: 'NestJS',
          plan: 'enterprise',
          cpuLimit: 4.0,
          memoryLimit: 8192,
          cpuUsage: 0,
          memoryUsage: 0,
          diskUsage: 0,
          uptime: '0h',
          lastDeploy: 'In progress',
          deployTime: '1m 30s',
          replicas: 5,
          healthCheck: 'unhealthy',
          requests24h: 0,
          errors24h: 0,
          avgResponseTime: 0
        },
        {
          id: '5',
          name: 'Worker Service',
          domain: 'worker.example.com',
          status: 'stopped',
          framework: 'Rust',
          plan: 'starter',
          cpuLimit: 0.5,
          memoryLimit: 512,
          cpuUsage: 0,
          memoryUsage: 0,
          diskUsage: 0.5,
          uptime: '0h',
          lastDeploy: '1 week ago',
          deployTime: '2m 10s',
          replicas: 0,
          healthCheck: 'unhealthy',
          requests24h: 0,
          errors24h: 0,
          avgResponseTime: 0
        },
        {
          id: '6',
          name: 'Admin Panel',
          domain: 'admin.example.com',
          status: 'running',
          framework: 'SvelteKit',
          plan: 'pro',
          cpuLimit: 1.0,
          memoryLimit: 1024,
          cpuUsage: 12,
          memoryUsage: 28,
          diskUsage: 0.9,
          uptime: '30d 18h',
          lastDeploy: '3 days ago',
          deployTime: '2m 5s',
          replicas: 2,
          healthCheck: 'healthy',
          requests24h: 85000,
          errors24h: 1,
          avgResponseTime: 76
        }
      ])
      setLoading(false)
    }, 600)
  }, [])

  const filteredDeployments = deployments.filter(d => {
    const matchesSearch = d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         d.domain.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = filterStatus === 'all' || d.status === filterStatus
    const matchesFramework = filterFramework === 'all' || d.framework === filterFramework
    return matchesSearch && matchesStatus && matchesFramework
  })

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return 'text-emerald-600'
      case 'deploying':
        return 'text-cyan-600'
      case 'failed':
        return 'text-rose-600'
      case 'stopped':
        return 'text-neutral-600'
      default:
        return 'text-neutral-600'
    }
  }

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'running':
        return 'bg-emerald-50'
      case 'deploying':
        return 'bg-cyan-50'
      case 'failed':
        return 'bg-rose-50'
      case 'stopped':
        return 'bg-neutral-50'
      default:
        return 'bg-neutral-50'
    }
  }

  const getHealthColor = (health: string) => {
    switch (health) {
      case 'healthy':
        return 'text-emerald-600'
      case 'degraded':
        return 'text-amber-600'
      case 'unhealthy':
        return 'text-rose-600'
      default:
        return 'text-neutral-600'
    }
  }

  const getPlanBadgeColor = (plan: string) => {
    switch (plan) {
      case 'starter':
        return 'bg-blue-100 text-blue-700'
      case 'pro':
        return 'bg-purple-100 text-purple-700'
      case 'enterprise':
        return 'bg-amber-100 text-amber-700'
      default:
        return 'bg-neutral-100 text-neutral-700'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin mx-auto mb-4"></div>
          <p className="text-neutral-600">Loading deployments...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-neutral-900">Deployments</h1>
          <p className="text-neutral-600 mt-2">Manage and monitor all your deployed applications</p>
        </div>
        <button className="btn btn-primary flex items-center gap-2">
          <Plus className="w-5 h-5" />
          New Deployment
        </button>
      </div>

      {/* Search and Filters */}
      <div className="card">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral-400" />
            <input
              type="text"
              placeholder="Search deployments by name or domain..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
          >
            <option value="all">All Status</option>
            <option value="running">Running</option>
            <option value="deploying">Deploying</option>
            <option value="stopped">Stopped</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={filterFramework}
            onChange={(e) => setFilterFramework(e.target.value)}
            className="px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
          >
            <option value="all">All Frameworks</option>
            <option value="FastAPI">FastAPI</option>
            <option value="Nuxt">Nuxt</option>
            <option value="Astro">Astro</option>
            <option value="NestJS">NestJS</option>
            <option value="SvelteKit">SvelteKit</option>
            <option value="Rust">Rust</option>
          </select>
        </div>
      </div>

      {/* Deployments Grid */}
      <div className="grid grid-cols-1 gap-6">
        {filteredDeployments.map((deployment) => (
          <div
            key={deployment.id}
            className="card interactive cursor-pointer"
            onClick={() => setSelectedDeployment(selectedDeployment === deployment.id ? null : deployment.id)}
          >
            {/* Main Row */}
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <div className={`w-3 h-3 rounded-full ${
                    deployment.status === 'running' ? 'bg-emerald-500' :
                    deployment.status === 'deploying' ? 'bg-cyan-500 animate-pulse' :
                    deployment.status === 'failed' ? 'bg-rose-500' :
                    'bg-neutral-400'
                  }`}></div>
                  <h3 className="text-lg font-bold text-neutral-900">{deployment.name}</h3>
                  <span className={`text-xs px-3 py-1 rounded-full font-medium ${getPlanBadgeColor(deployment.plan)}`}>
                    {deployment.plan.toUpperCase()}
                  </span>
                  <span className="text-xs px-3 py-1 rounded-full bg-primary-100 text-primary-700 font-medium">
                    {deployment.framework}
                  </span>
                </div>
                <p className="text-neutral-600 text-sm">{deployment.domain}</p>
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-sm font-semibold ${getStatusColor(deployment.status)} capitalize`}>
                  {deployment.status}
                </span>
                <button className="p-2 hover:bg-neutral-100 rounded-lg transition-colors">
                  <MoreVertical className="w-5 h-5 text-neutral-400" />
                </button>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4 pb-4 border-b border-neutral-200">
              <div>
                <p className="text-xs text-neutral-500 mb-1">CPU Usage</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary-500 to-primary-600"
                      style={{ width: `${Math.min(deployment.cpuUsage, 100)}%` }}
                    ></div>
                  </div>
                  <span className="text-sm font-semibold text-neutral-900 w-10 text-right">{deployment.cpuUsage}%</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-neutral-500 mb-1">Memory Usage</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary-500 to-primary-600"
                      style={{ width: `${Math.min(deployment.memoryUsage, 100)}%` }}
                    ></div>
                  </div>
                  <span className="text-sm font-semibold text-neutral-900 w-10 text-right">{deployment.memoryUsage}%</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-neutral-500 mb-1">Uptime</p>
                <p className="text-sm font-semibold text-neutral-900">{deployment.uptime}</p>
              </div>
              <div>
                <p className="text-xs text-neutral-500 mb-1">Health</p>
                <p className={`text-sm font-semibold capitalize ${getHealthColor(deployment.healthCheck)}`}>
                  {deployment.healthCheck}
                </p>
              </div>
            </div>

            {/* Detailed Stats (Expandable) */}
            {selectedDeployment === deployment.id && (
              <div className="space-y-4 pt-4 border-t border-neutral-200 animate-slide-in-down">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-3 rounded-lg bg-neutral-50">
                    <p className="text-xs text-neutral-500 mb-1">Requests (24h)</p>
                    <p className="text-lg font-bold text-neutral-900">{(deployment.requests24h / 1000).toFixed(0)}K</p>
                  </div>
                  <div className="p-3 rounded-lg bg-neutral-50">
                    <p className="text-xs text-neutral-500 mb-1">Errors (24h)</p>
                    <p className="text-lg font-bold text-neutral-900">{deployment.errors24h}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-neutral-50">
                    <p className="text-xs text-neutral-500 mb-1">Avg Response Time</p>
                    <p className="text-lg font-bold text-neutral-900">{deployment.avgResponseTime}ms</p>
                  </div>
                  <div className="p-3 rounded-lg bg-neutral-50">
                    <p className="text-xs text-neutral-500 mb-1">Disk Usage</p>
                    <p className="text-lg font-bold text-neutral-900">{deployment.diskUsage}GB</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-4 border-t border-neutral-200">
                  <button className="btn btn-sm btn-secondary flex items-center justify-center gap-2">
                    <Play className="w-4 h-4" />
                    Restart
                  </button>
                  <button className="btn btn-sm btn-secondary flex items-center justify-center gap-2">
                    <Copy className="w-4 h-4" />
                    Clone
                  </button>
                  <button className="btn btn-sm btn-danger flex items-center justify-center gap-2">
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {filteredDeployments.length === 0 && (
        <div className="card text-center py-12">
          <Globe className="w-12 h-12 text-neutral-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-neutral-900 mb-2">No deployments found</h3>
          <p className="text-neutral-600 mb-6">Try adjusting your search or filters</p>
          <button className="btn btn-primary">Create Your First Deployment</button>
        </div>
      )}
    </div>
  )
}
