import { Activity, GitBranch, Play, Plus } from 'lucide-react'

export default function Pipelines() {
  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-gray-900 text-2xl font-bold">Pipelines</h1>
          <p className="text-gray-500 text-sm mt-1">Automate build, test, and deploy workflows</p>
        </div>
        <button className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
          <Plus className="w-4 h-4" />
          New Pipeline
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Total Runs', value: '0', icon: Activity, color: 'bg-blue-50 text-blue-600' },
          { label: 'Passing', value: '0', icon: Play, color: 'bg-emerald-50 text-emerald-600' },
          { label: 'Pipelines', value: '0', icon: GitBranch, color: 'bg-purple-50 text-purple-600' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-gray-500 text-sm">{label}</p>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-gray-900 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-gray-200 rounded-xl">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-gray-900 font-semibold">Your Pipelines</h2>
        </div>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
            <GitBranch className="w-7 h-7 text-gray-400" />
          </div>
          <h3 className="text-gray-700 font-semibold mb-1">No pipelines yet</h3>
          <p className="text-gray-400 text-sm max-w-xs">
            Create a pipeline to automate your CI/CD workflow — build, test, and deploy on every push.
          </p>
          <button className="mt-5 flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
            <Plus className="w-4 h-4" />
            Create pipeline
          </button>
        </div>
      </div>
    </div>
  )
}
