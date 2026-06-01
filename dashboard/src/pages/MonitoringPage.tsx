import { useState, useEffect } from 'react'
import { TrendingUp, TrendingDown, Activity, AlertCircle, CheckCircle, Clock, Zap, Database } from 'lucide-react'

interface MetricDataPoint {
  timestamp: string
  value: number
}

interface PerformanceMetric {
  name: string
  current: number
  average: number
  peak: number
  unit: string
  trend: 'up' | 'down' | 'stable'
  change: number
  data: MetricDataPoint[]
}

export default function MonitoringPage() {
  const [metrics, setMetrics] = useState<Record<string, PerformanceMetric>>({})
  const [timeRange, setTimeRange] = useState<'1h' | '24h' | '7d' | '30d'>('24h')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Generate mock time-series data
    const generateData = (baseValue: number, variance: number, points: number) => {
      const data: MetricDataPoint[] = []
      const now = Date.now()
      const interval = timeRange === '1h' ? 60000 : timeRange === '24h' ? 3600000 : timeRange === '7d' ? 86400000 : 604800000
      
      for (let i = points - 1; i >= 0; i--) {
        const value = baseValue + (Math.random() - 0.5) * variance
        data.push({
          timestamp: new Date(now - i * interval).toLocaleTimeString(),
          value: Math.max(0, Math.round(value * 100) / 100)
        })
      }
      return data
    }

    const points = timeRange === '1h' ? 60 : timeRange === '24h' ? 24 : timeRange === '7d' ? 7 : 30

    setTimeout(() => {
      setMetrics({
        cpuUsage: {
          name: 'CPU Usage',
          current: 45,
          average: 42,
          peak: 78,
          unit: '%',
          trend: 'stable',
          change: -2,
          data: generateData(42, 20, points)
        },
        memoryUsage: {
          name: 'Memory Usage',
          current: 62,
          average: 58,
          peak: 85,
          unit: '%',
          trend: 'up',
          change: 3,
          data: generateData(58, 15, points)
        },
        diskIO: {
          name: 'Disk I/O',
          current: 125.4,
          average: 118.2,
          peak: 245.8,
          unit: 'MB/s',
          trend: 'stable',
          change: 1,
          data: generateData(118, 50, points)
        },
        networkIn: {
          name: 'Network In',
          current: 542.1,
          average: 520.5,
          peak: 892.3,
          unit: 'MB/s',
          trend: 'down',
          change: -5,
          data: generateData(520, 100, points)
        },
        networkOut: {
          name: 'Network Out',
          current: 512.4,
          average: 495.2,
          peak: 821.5,
          unit: 'MB/s',
          trend: 'stable',
          change: 0,
          data: generateData(495, 90, points)
        },
        requestsPerSecond: {
          name: 'Requests/sec',
          current: 1245,
          average: 1180,
          peak: 2450,
          unit: 'req/s',
          trend: 'up',
          change: 8,
          data: generateData(1180, 300, points)
        },
        errorRate: {
          name: 'Error Rate',
          current: 0.12,
          average: 0.08,
          peak: 0.45,
          unit: '%',
          trend: 'down',
          change: -0.04,
          data: generateData(0.08, 0.1, points)
        },
        latency: {
          name: 'Avg Latency',
          current: 145,
          average: 138,
          peak: 285,
          unit: 'ms',
          trend: 'stable',
          change: 2,
          data: generateData(138, 40, points)
        }
      })
      setLoading(false)
    }, 600)
  }, [timeRange])

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="w-4 h-4 text-rose-600" />
      case 'down':
        return <TrendingDown className="w-4 h-4 text-emerald-600" />
      default:
        return <Activity className="w-4 h-4 text-neutral-600" />
    }
  }

  const getTrendColor = (trend: string, change: number) => {
    if (trend === 'up') return change > 0 ? 'text-rose-600' : 'text-emerald-600'
    if (trend === 'down') return change < 0 ? 'text-emerald-600' : 'text-rose-600'
    return 'text-neutral-600'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin mx-auto mb-4"></div>
          <p className="text-neutral-600">Loading metrics...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-neutral-900">Monitoring</h1>
          <p className="text-neutral-600 mt-2">Real-time performance metrics and analytics</p>
        </div>
        <div className="flex gap-2">
          {(['1h', '24h', '7d', '30d'] as const).map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                timeRange === range
                  ? 'bg-primary-600 text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Object.entries(metrics).slice(0, 4).map(([key, metric]) => (
          <div key={key} className="card">
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-neutral-600 text-sm mb-1">{metric.name}</p>
                <p className="text-3xl font-bold text-neutral-900">
                  {metric.current}{metric.unit}
                </p>
              </div>
              <div className={`p-2 rounded-lg ${
                metric.trend === 'up' ? 'bg-rose-100' :
                metric.trend === 'down' ? 'bg-emerald-100' :
                'bg-neutral-100'
              }`}>
                {getTrendIcon(metric.trend)}
              </div>
            </div>

            <div className="flex items-center gap-4 text-sm">
              <div>
                <p className="text-neutral-500">Avg</p>
                <p className="font-semibold text-neutral-900">{metric.average}{metric.unit}</p>
              </div>
              <div>
                <p className="text-neutral-500">Peak</p>
                <p className="font-semibold text-neutral-900">{metric.peak}{metric.unit}</p>
              </div>
              <div className={`ml-auto font-semibold ${getTrendColor(metric.trend, metric.change)}`}>
                {metric.change > 0 ? '+' : ''}{metric.change}{metric.unit}
              </div>
            </div>

            {/* Mini Chart */}
            <div className="mt-4 h-12 flex items-end gap-0.5">
              {metric.data.map((point, idx) => {
                const maxValue = Math.max(...metric.data.map(d => d.value))
                const height = (point.value / maxValue) * 100
                return (
                  <div
                    key={idx}
                    className="flex-1 rounded-t bg-gradient-to-t from-primary-500 to-primary-400 hover:from-primary-600 hover:to-primary-500 transition-colors"
                    style={{ height: `${Math.max(height, 5)}%` }}
                    title={`${point.value}${metric.unit}`}
                  ></div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Detailed Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Object.entries(metrics).map(([key, metric]) => (
          <div key={key} className="card">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-neutral-900">{metric.name}</h3>
              <div className={`flex items-center gap-2 px-3 py-1 rounded-full ${
                metric.trend === 'up' ? 'bg-rose-100' :
                metric.trend === 'down' ? 'bg-emerald-100' :
                'bg-neutral-100'
              }`}>
                {getTrendIcon(metric.trend)}
                <span className={`text-sm font-medium ${getTrendColor(metric.trend, metric.change)}`}>
                  {metric.change > 0 ? '+' : ''}{metric.change}{metric.unit}
                </span>
              </div>
            </div>

            {/* Large Chart */}
            <div className="h-48 flex items-end gap-1 mb-6 p-4 bg-neutral-50 rounded-lg">
              {metric.data.map((point, idx) => {
                const maxValue = Math.max(...metric.data.map(d => d.value))
                const height = (point.value / maxValue) * 100
                return (
                  <div
                    key={idx}
                    className="flex-1 rounded-t bg-gradient-to-t from-primary-500 to-primary-400 hover:from-primary-600 hover:to-primary-500 transition-all group relative"
                    style={{ height: `${Math.max(height, 2)}%` }}
                  >
                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-neutral-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                      {point.value}{metric.unit}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="p-3 rounded-lg bg-neutral-50">
                <p className="text-neutral-500 mb-1">Current</p>
                <p className="text-lg font-bold text-neutral-900">{metric.current}{metric.unit}</p>
              </div>
              <div className="p-3 rounded-lg bg-neutral-50">
                <p className="text-neutral-500 mb-1">Average</p>
                <p className="text-lg font-bold text-neutral-900">{metric.average}{metric.unit}</p>
              </div>
              <div className="p-3 rounded-lg bg-neutral-50">
                <p className="text-neutral-500 mb-1">Peak</p>
                <p className="text-lg font-bold text-neutral-900">{metric.peak}{metric.unit}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Alerts & Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-xl font-bold text-neutral-900 mb-6">Recent Alerts</h2>

          <div className="space-y-4">
            <div className="p-4 rounded-lg border-l-4 border-l-amber-500 bg-amber-50">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold text-neutral-900">Memory usage approaching limit</p>
                  <p className="text-sm text-neutral-600 mt-1">postgres-replica-1 at 85% capacity</p>
                  <p className="text-xs text-neutral-500 mt-2">5 minutes ago</p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg border-l-4 border-l-cyan-500 bg-cyan-50">
              <div className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-cyan-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold text-neutral-900">Deployment completed</p>
                  <p className="text-sm text-neutral-600 mt-1">api-v2.example.com deployed successfully</p>
                  <p className="text-xs text-neutral-500 mt-2">12 minutes ago</p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg border-l-4 border-l-emerald-500 bg-emerald-50">
              <div className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold text-neutral-900">Backup completed</p>
                  <p className="text-sm text-neutral-600 mt-1">Daily backup: 2.4 GB backed up</p>
                  <p className="text-xs text-neutral-500 mt-2">1 hour ago</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="text-xl font-bold text-neutral-900 mb-6">System Health</h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-neutral-50">
              <div className="flex items-center gap-3">
                <Database className="w-5 h-5 text-blue-600" />
                <div>
                  <p className="font-semibold text-neutral-900">PostgreSQL</p>
                  <p className="text-sm text-neutral-600">3/3 nodes healthy</p>
                </div>
              </div>
              <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg bg-neutral-50">
              <div className="flex items-center gap-3">
                <Zap className="w-5 h-5 text-amber-600" />
                <div>
                  <p className="font-semibold text-neutral-900">Redis Cluster</p>
                  <p className="text-sm text-neutral-600">2/2 nodes healthy</p>
                </div>
              </div>
              <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg bg-neutral-50">
              <div className="flex items-center gap-3">
                <Activity className="w-5 h-5 text-cyan-600" />
                <div>
                  <p className="font-semibold text-neutral-900">DNS Servers</p>
                  <p className="text-sm text-neutral-600">2/2 nodes healthy</p>
                </div>
              </div>
              <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg bg-neutral-50">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-purple-600" />
                <div>
                  <p className="font-semibold text-neutral-900">Uptime</p>
                  <p className="text-sm text-neutral-600">99.98% (30 days)</p>
                </div>
              </div>
              <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
