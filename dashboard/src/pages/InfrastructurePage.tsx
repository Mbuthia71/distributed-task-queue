import { useState, useEffect } from 'react'
import { Server, Database, Globe, AlertCircle, CheckCircle, Clock, Activity, TrendingUp, Zap } from 'lucide-react'

interface ClusterNodeDetail {
  id: string
  name: string
  hostname: string
  ipAddress: string
  role: 'primary' | 'replica' | 'standby' | 'worker'
  serviceType: 'postgres' | 'redis' | 'nameserver' | 'app'
  status: 'healthy' | 'unhealthy' | 'offline'
  cpuUsage: number
  memoryUsage: number
  diskUsage: number
  networkIn: number
  networkOut: number
  lastHeartbeat: string
  uptime: string
  connections: number
}

interface FailoverEvent {
  id: string
  failedNode: string
  promotedNode: string
  service: string
  reason: string
  status: 'completed' | 'in_progress' | 'failed'
  duration: number
  timestamp: string
}

export default function InfrastructurePage() {
  const [nodes, setNodes] = useState<ClusterNodeDetail[]>([])
  const [failoverEvents, setFailoverEvents] = useState<FailoverEvent[]>([])
  const [selectedNode, setSelectedNode] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setTimeout(() => {
      setNodes([
        {
          id: 'node-1',
          name: 'postgres-primary',
          hostname: 'db1.savannahcloud.com',
          ipAddress: '178.105.152.34',
          role: 'primary',
          serviceType: 'postgres',
          status: 'healthy',
          cpuUsage: 28,
          memoryUsage: 55,
          diskUsage: 42,
          networkIn: 125.4,
          networkOut: 89.2,
          lastHeartbeat: '2s ago',
          uptime: '180d 5h',
          connections: 247
        },
        {
          id: 'node-2',
          name: 'postgres-replica-1',
          hostname: 'db2.savannahcloud.com',
          ipAddress: '178.105.152.35',
          role: 'replica',
          serviceType: 'postgres',
          status: 'healthy',
          cpuUsage: 22,
          memoryUsage: 48,
          diskUsage: 42,
          networkIn: 125.4,
          networkOut: 12.1,
          lastHeartbeat: '2s ago',
          uptime: '175d 12h',
          connections: 0
        },
        {
          id: 'node-3',
          name: 'postgres-replica-2',
          hostname: 'db3.savannahcloud.com',
          ipAddress: '178.105.152.36',
          role: 'replica',
          serviceType: 'postgres',
          status: 'healthy',
          cpuUsage: 19,
          memoryUsage: 45,
          diskUsage: 42,
          networkIn: 125.4,
          networkOut: 11.8,
          lastHeartbeat: '2s ago',
          uptime: '160d 8h',
          connections: 0
        },
        {
          id: 'node-4',
          name: 'redis-cluster-1',
          hostname: 'cache1.savannahcloud.com',
          ipAddress: '178.105.152.37',
          role: 'primary',
          serviceType: 'redis',
          status: 'healthy',
          cpuUsage: 15,
          memoryUsage: 42,
          diskUsage: 8,
          networkIn: 245.8,
          networkOut: 234.2,
          lastHeartbeat: '1s ago',
          uptime: '200d 2h',
          connections: 1842
        },
        {
          id: 'node-5',
          name: 'redis-cluster-2',
          hostname: 'cache2.savannahcloud.com',
          ipAddress: '178.105.152.38',
          role: 'replica',
          serviceType: 'redis',
          status: 'healthy',
          cpuUsage: 14,
          memoryUsage: 41,
          diskUsage: 8,
          networkIn: 245.8,
          networkOut: 234.1,
          lastHeartbeat: '1s ago',
          uptime: '195d 18h',
          connections: 1841
        },
        {
          id: 'node-6',
          name: 'nameserver-primary',
          hostname: 'ns1.savannahcloud.com',
          ipAddress: '178.105.152.39',
          role: 'primary',
          serviceType: 'nameserver',
          status: 'healthy',
          cpuUsage: 8,
          memoryUsage: 18,
          diskUsage: 2,
          networkIn: 542.1,
          networkOut: 512.4,
          lastHeartbeat: '3s ago',
          uptime: '210d 15h',
          connections: 0
        },
        {
          id: 'node-7',
          name: 'nameserver-secondary',
          hostname: 'ns2.savannahcloud.com',
          ipAddress: '178.105.152.40',
          role: 'standby',
          serviceType: 'nameserver',
          status: 'healthy',
          cpuUsage: 7,
          memoryUsage: 16,
          diskUsage: 2,
          networkIn: 542.1,
          networkOut: 512.3,
          lastHeartbeat: '3s ago',
          uptime: '205d 10h',
          connections: 0
        }
      ])

      setFailoverEvents([
        {
          id: '1',
          failedNode: 'postgres-replica-3',
          promotedNode: 'postgres-replica-2',
          service: 'PostgreSQL',
          reason: 'Node disk space critical',
          status: 'completed',
          duration: 45,
          timestamp: '2 days ago'
        },
        {
          id: '2',
          failedNode: 'redis-cluster-3',
          promotedNode: 'redis-cluster-1',
          service: 'Redis',
          reason: 'Network connectivity loss',
          status: 'completed',
          duration: 12,
          timestamp: '1 week ago'
        },
        {
          id: '3',
          failedNode: 'nameserver-secondary',
          promotedNode: 'nameserver-primary',
          service: 'DNS',
          reason: 'Heartbeat timeout',
          status: 'completed',
          duration: 8,
          timestamp: '2 weeks ago'
        }
      ])

      setLoading(false)
    }, 600)
  }, [])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'text-emerald-600'
      case 'unhealthy':
        return 'text-amber-600'
      case 'offline':
        return 'text-rose-600'
      default:
        return 'text-neutral-600'
    }
  }

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'bg-emerald-50'
      case 'unhealthy':
        return 'bg-amber-50'
      case 'offline':
        return 'bg-rose-50'
      default:
        return 'bg-neutral-50'
    }
  }

  const getServiceIcon = (service: string) => {
    switch (service) {
      case 'postgres':
        return <Database className="w-5 h-5" />
      case 'redis':
        return <Zap className="w-5 h-5" />
      case 'nameserver':
        return <Globe className="w-5 h-5" />
      default:
        return <Server className="w-5 h-5" />
    }
  }

  const groupedNodes = {
    postgres: nodes.filter(n => n.serviceType === 'postgres'),
    redis: nodes.filter(n => n.serviceType === 'redis'),
    nameserver: nodes.filter(n => n.serviceType === 'nameserver')
  }

  const healthyCount = nodes.filter(n => n.status === 'healthy').length
  const totalNodes = nodes.length

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin mx-auto mb-4"></div>
          <p className="text-neutral-600">Loading infrastructure...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-neutral-900">Infrastructure</h1>
          <p className="text-neutral-600 mt-2">Monitor your cluster nodes and failover history</p>
        </div>
        <div className="text-right">
          <div className="flex items-center gap-2 justify-end mb-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-sm font-medium text-emerald-600">{healthyCount}/{totalNodes} Nodes Healthy</span>
          </div>
          <p className="text-sm text-neutral-500">Last updated: Just now</p>
        </div>
      </div>

      {/* Cluster Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-blue-100">
              <Database className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-neutral-600 text-sm">PostgreSQL Nodes</p>
              <p className="text-2xl font-bold text-neutral-900">{groupedNodes.postgres.length}</p>
              <p className="text-xs text-emerald-600 mt-1">All healthy</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-amber-100">
              <Zap className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <p className="text-neutral-600 text-sm">Redis Nodes</p>
              <p className="text-2xl font-bold text-neutral-900">{groupedNodes.redis.length}</p>
              <p className="text-xs text-emerald-600 mt-1">All healthy</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-cyan-100">
              <Globe className="w-6 h-6 text-cyan-600" />
            </div>
            <div>
              <p className="text-neutral-600 text-sm">Nameservers</p>
              <p className="text-2xl font-bold text-neutral-900">{groupedNodes.nameserver.length}</p>
              <p className="text-xs text-emerald-600 mt-1">All healthy</p>
            </div>
          </div>
        </div>
      </div>

      {/* PostgreSQL Cluster */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <Database className="w-6 h-6 text-blue-600" />
          <h2 className="text-xl font-bold text-neutral-900">PostgreSQL Cluster</h2>
        </div>

        <div className="space-y-4">
          {groupedNodes.postgres.map((node) => (
            <div
              key={node.id}
              className="p-4 rounded-lg border border-neutral-200 hover:border-neutral-300 cursor-pointer transition-colors"
              onClick={() => setSelectedNode(selectedNode === node.id ? null : node.id)}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${node.status === 'healthy' ? 'bg-emerald-500' : node.status === 'unhealthy' ? 'bg-amber-500' : 'bg-rose-500'}`}></div>
                  <div>
                    <h3 className="font-semibold text-neutral-900">{node.name}</h3>
                    <p className="text-sm text-neutral-500">{node.hostname} • {node.ipAddress}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-semibold capitalize ${getStatusColor(node.status)}`}>{node.status}</p>
                  <p className="text-xs text-neutral-500 mt-1">{node.role}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                <div>
                  <p className="text-neutral-500 mb-1">CPU</p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                      <div className="h-full bg-primary-500" style={{ width: `${node.cpuUsage}%` }}></div>
                    </div>
                    <span className="font-semibold text-neutral-900 w-8 text-right">{node.cpuUsage}%</span>
                  </div>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Memory</p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                      <div className="h-full bg-primary-500" style={{ width: `${node.memoryUsage}%` }}></div>
                    </div>
                    <span className="font-semibold text-neutral-900 w-8 text-right">{node.memoryUsage}%</span>
                  </div>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Disk</p>
                  <p className="font-semibold text-neutral-900">{node.diskUsage}%</p>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Uptime</p>
                  <p className="font-semibold text-neutral-900">{node.uptime}</p>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Heartbeat</p>
                  <p className="font-semibold text-emerald-600">{node.lastHeartbeat}</p>
                </div>
              </div>

              {selectedNode === node.id && (
                <div className="mt-4 pt-4 border-t border-neutral-200 grid grid-cols-2 md:grid-cols-4 gap-4 animate-slide-in-down">
                  <div className="p-3 rounded-lg bg-neutral-50">
                    <p className="text-xs text-neutral-500 mb-1">Network In</p>
                    <p className="text-lg font-bold text-neutral-900">{node.networkIn}MB/s</p>
                  </div>
                  <div className="p-3 rounded-lg bg-neutral-50">
                    <p className="text-xs text-neutral-500 mb-1">Network Out</p>
                    <p className="text-lg font-bold text-neutral-900">{node.networkOut}MB/s</p>
                  </div>
                  <div className="p-3 rounded-lg bg-neutral-50">
                    <p className="text-xs text-neutral-500 mb-1">Connections</p>
                    <p className="text-lg font-bold text-neutral-900">{node.connections}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-neutral-50">
                    <p className="text-xs text-neutral-500 mb-1">Status</p>
                    <p className="text-lg font-bold text-emerald-600">Operational</p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Redis Cluster */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <Zap className="w-6 h-6 text-amber-600" />
          <h2 className="text-xl font-bold text-neutral-900">Redis Cluster</h2>
        </div>

        <div className="space-y-4">
          {groupedNodes.redis.map((node) => (
            <div
              key={node.id}
              className="p-4 rounded-lg border border-neutral-200 hover:border-neutral-300 cursor-pointer transition-colors"
              onClick={() => setSelectedNode(selectedNode === node.id ? null : node.id)}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${node.status === 'healthy' ? 'bg-emerald-500' : node.status === 'unhealthy' ? 'bg-amber-500' : 'bg-rose-500'}`}></div>
                  <div>
                    <h3 className="font-semibold text-neutral-900">{node.name}</h3>
                    <p className="text-sm text-neutral-500">{node.hostname} • {node.ipAddress}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-semibold capitalize ${getStatusColor(node.status)}`}>{node.status}</p>
                  <p className="text-xs text-neutral-500 mt-1">{node.role}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                <div>
                  <p className="text-neutral-500 mb-1">CPU</p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                      <div className="h-full bg-primary-500" style={{ width: `${node.cpuUsage}%` }}></div>
                    </div>
                    <span className="font-semibold text-neutral-900 w-8 text-right">{node.cpuUsage}%</span>
                  </div>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Memory</p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                      <div className="h-full bg-primary-500" style={{ width: `${node.memoryUsage}%` }}></div>
                    </div>
                    <span className="font-semibold text-neutral-900 w-8 text-right">{node.memoryUsage}%</span>
                  </div>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Connections</p>
                  <p className="font-semibold text-neutral-900">{node.connections}</p>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Uptime</p>
                  <p className="font-semibold text-neutral-900">{node.uptime}</p>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Heartbeat</p>
                  <p className="font-semibold text-emerald-600">{node.lastHeartbeat}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Failover History */}
      <div className="card">
        <h2 className="text-xl font-bold text-neutral-900 mb-6">Failover History</h2>

        <div className="space-y-4">
          {failoverEvents.map((event) => (
            <div key={event.id} className="p-4 rounded-lg border border-neutral-200">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  {event.status === 'completed' ? (
                    <CheckCircle className="w-5 h-5 text-emerald-600" />
                  ) : event.status === 'in_progress' ? (
                    <Activity className="w-5 h-5 text-cyan-600 animate-pulse" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-rose-600" />
                  )}
                  <div>
                    <h3 className="font-semibold text-neutral-900">{event.service} Failover</h3>
                    <p className="text-sm text-neutral-500 mt-1">{event.reason}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-semibold capitalize ${
                    event.status === 'completed' ? 'text-emerald-600' :
                    event.status === 'in_progress' ? 'text-cyan-600' :
                    'text-rose-600'
                  }`}>
                    {event.status}
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">{event.timestamp}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-neutral-500 mb-1">Failed Node</p>
                  <p className="font-semibold text-neutral-900">{event.failedNode}</p>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Promoted Node</p>
                  <p className="font-semibold text-neutral-900">{event.promotedNode}</p>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Duration</p>
                  <p className="font-semibold text-neutral-900">{event.duration}s</p>
                </div>
                <div>
                  <p className="text-neutral-500 mb-1">Status</p>
                  <p className={`font-semibold capitalize ${
                    event.status === 'completed' ? 'text-emerald-600' :
                    event.status === 'in_progress' ? 'text-cyan-600' :
                    'text-rose-600'
                  }`}>
                    {event.status}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
