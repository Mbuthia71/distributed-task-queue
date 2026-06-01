import { Activity, GitBranch, Play, Plus } from 'lucide-react'
import Button from '../components/ui/Button'

export default function Pipelines() {
  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-6 sm:mb-8 gap-3">
        <div>
          <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">Pipelines</h1>
          <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Automate build, test, and deploy workflows</p>
        </div>
        <Button icon={<Plus className="w-3.5 h-3.5" />}><span className="hidden sm:inline">New pipeline</span><span className="sm:hidden">New</span></Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 sm:mb-8">
        {[
          { label: 'Total runs', value: '0' },
          { label: 'Passing', value: '0' },
          { label: 'Pipelines', value: '0' },
        ].map(s => (
          <div key={s.label} className="bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border p-6 hover:shadow-lg hover:border-accent/30 transition-all duration-300 hover-lift">
            <p className="text-ink-tertiary text-xs font-semibold uppercase tracking-wider mb-3">{s.label}</p>
            <p className="text-ink text-3xl font-black tracking-tight">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-gradient-to-br from-surface-raised to-surface rounded-lg shadow-md border border-border overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="text-ink font-bold text-base">Your Pipelines</h2>
        </div>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-14 h-14 bg-canvas rounded-2xl flex items-center justify-center mb-4">
            <GitBranch className="w-7 h-7 text-ink-disabled" />
          </div>
          <h3 className="text-ink font-bold mb-1.5">No pipelines yet</h3>
          <p className="text-ink-tertiary text-sm max-w-xs">
            Create a pipeline to automate your CI/CD workflow — build, test, and deploy on every push.
          </p>
          <Button className="mt-6" icon={<Plus className="w-3.5 h-3.5" />}>Create pipeline</Button>
        </div>
      </div>
    </div>
  )
}
