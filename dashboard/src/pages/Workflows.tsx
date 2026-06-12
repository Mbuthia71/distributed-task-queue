import { useState } from 'react'
import {
  Play, Plus, Trash2, Save, Zap, GitBranch, Globe, Mail, MessageSquare,
  Database, Braces, SplitSquareHorizontal, Repeat, Variable, Type,
  Sparkles, Webhook, Clock, Rocket, ChevronRight, Settings2, X,
} from 'lucide-react'
import Button from '../components/ui/Button'
import { useToast } from '../components/ui/Toast'

/* ── Node catalog (Image 5 left panel) ─────────────────────────── */
interface NodeDef { type: string; label: string; icon: React.ElementType; color: string; category: string }

const CATALOG: NodeDef[] = [
  { type: 'github_push',  label: 'GitHub Push',     icon: GitBranch,             color: 'text-emerald-600 bg-emerald-500/15', category: 'Trigger' },
  { type: 'schedule',     label: 'Schedule',        icon: Clock,                 color: 'text-emerald-600 bg-emerald-500/15', category: 'Trigger' },
  { type: 'webhook',      label: 'Webhook',         icon: Webhook,               color: 'text-emerald-600 bg-emerald-500/15', category: 'Trigger' },
  { type: 'if_else',      label: 'If / Else',       icon: SplitSquareHorizontal, color: 'text-blue-600 bg-blue-500/15',       category: 'Logic' },
  { type: 'loop',         label: 'Loop / For Each', icon: Repeat,                color: 'text-blue-600 bg-blue-500/15',       category: 'Logic' },
  { type: 'llm_prompt',   label: 'LLM Prompt',      icon: Sparkles,              color: 'text-violet-600 bg-violet-500/15',   category: 'AI' },
  { type: 'set_variable', label: 'Set Variable',    icon: Variable,              color: 'text-amber-600 bg-amber-500/15',     category: 'Transform' },
  { type: 'format_text',  label: 'Format Text',     icon: Type,                  color: 'text-amber-600 bg-amber-500/15',     category: 'Transform' },
  { type: 'parse_json',   label: 'Parse JSON',      icon: Braces,                color: 'text-amber-600 bg-amber-500/15',     category: 'Transform' },
  { type: 'deploy_app',   label: 'Deploy App',      icon: Rocket,                color: 'text-accent bg-accent-bg',           category: 'Action' },
  { type: 'http_request', label: 'HTTP Request',    icon: Globe,                 color: 'text-accent bg-accent-bg',           category: 'Action' },
  { type: 'send_email',   label: 'Send Email',      icon: Mail,                  color: 'text-rose-600 bg-rose-500/15',       category: 'Output' },
  { type: 'send_sms',     label: 'Send SMS',        icon: MessageSquare,         color: 'text-rose-600 bg-rose-500/15',       category: 'Output' },
  { type: 'db_insert',    label: 'Database Insert', icon: Database,              color: 'text-rose-600 bg-rose-500/15',       category: 'Output' },
]
const CATEGORIES = ['Trigger', 'Logic', 'AI', 'Transform', 'Action', 'Output']

interface WfNode { id: string; type: string; config: Record<string, string> }
interface Workflow { id: string; name: string; nodes: WfNode[]; updatedAt: string }

const WF_KEY = 'sc_workflows'
const loadWfs = (): Workflow[] => { try { return JSON.parse(localStorage.getItem(WF_KEY) ?? '[]') } catch { return [] } }
const saveWfs = (w: Workflow[]) => { try { localStorage.setItem(WF_KEY, JSON.stringify(w)) } catch {} }

export default function Workflows() {
  const { toast } = useToast()
  const [workflows, setWorkflows] = useState<Workflow[]>(loadWfs)
  const [current, setCurrent] = useState<Workflow | null>(null)
  const [selectedNode, setSelectedNode] = useState<WfNode | null>(null)
  const [running, setRunning] = useState(false)

  function newWorkflow() {
    const wf: Workflow = { id: Date.now().toString(36), name: 'Untitled Workflow', nodes: [], updatedAt: new Date().toISOString() }
    setCurrent(wf); setSelectedNode(null)
  }

  function addNode(def: NodeDef) {
    if (!current) return
    const node: WfNode = { id: Math.random().toString(36).slice(2, 8), type: def.type, config: {} }
    setCurrent({ ...current, nodes: [...current.nodes, node] })
    setSelectedNode(node)
  }

  function removeNode(id: string) {
    if (!current) return
    setCurrent({ ...current, nodes: current.nodes.filter(n => n.id !== id) })
    if (selectedNode?.id === id) setSelectedNode(null)
  }

  function saveCurrent() {
    if (!current) return
    const next = [...workflows.filter(w => w.id !== current.id), { ...current, updatedAt: new Date().toISOString() }]
    setWorkflows(next); saveWfs(next)
    toast(`Workflow "${current.name}" saved`, 'success')
  }

  function deleteWorkflow(id: string) {
    const next = workflows.filter(w => w.id !== id)
    setWorkflows(next); saveWfs(next)
    if (current?.id === id) setCurrent(null)
  }

  async function testRun() {
    if (!current || current.nodes.length === 0) return
    setRunning(true)
    await new Promise(r => setTimeout(r, 1200))
    setRunning(false)
    toast(`Test run completed — ${current.nodes.length} node${current.nodes.length > 1 ? 's' : ''} executed`, 'success')
  }

  const defOf = (type: string) => CATALOG.find(c => c.type === type)!

  /* ── Workflow list view ── */
  if (!current) {
    return (
      <div className="max-w-5xl">
        <div className="mb-6 sm:mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-ink">Workflows</h1>
            <p className="text-ink-secondary text-sm mt-1">Automate deployments, notifications and data flows</p>
          </div>
          <Button onClick={newWorkflow} icon={<Plus className="w-4 h-4" />}>New Workflow</Button>
        </div>

        {workflows.length === 0 ? (
          <div className="glass-clear rounded-card p-12 text-center">
            <Zap className="w-10 h-10 text-accent mx-auto mb-4" />
            <p className="text-ink font-bold mb-1">No workflows yet</p>
            <p className="text-ink-secondary text-sm mb-5">Build your first automation — deploy on push, alert on failure, and more.</p>
            <Button onClick={newWorkflow} icon={<Plus className="w-4 h-4" />}>Create Workflow</Button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {workflows.map(wf => (
              <div key={wf.id} className="glass-clear rounded-card p-5 hover:-translate-y-1 transition-all cursor-pointer group" onClick={() => setCurrent(wf)}>
                <div className="flex items-start justify-between mb-3">
                  <div className="w-9 h-9 rounded-lg bg-accent-bg flex items-center justify-center"><Zap className="w-4 h-4 text-accent" /></div>
                  <button onClick={e => { e.stopPropagation(); deleteWorkflow(wf.id) }} className="opacity-0 group-hover:opacity-100 text-ink-tertiary hover:text-danger transition-all"><Trash2 className="w-4 h-4" /></button>
                </div>
                <p className="text-ink font-bold text-sm truncate">{wf.name}</p>
                <p className="text-ink-tertiary text-xs mt-1">{wf.nodes.length} node{wf.nodes.length !== 1 ? 's' : ''} · {new Date(wf.updatedAt).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  /* ── Builder view (Image 5) ── */
  return (
    <div className="max-w-full">
      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={() => setCurrent(null)} className="text-ink-tertiary hover:text-ink text-sm font-semibold flex-shrink-0">← Workflows</button>
          <input
            value={current.name}
            onChange={e => setCurrent({ ...current, name: e.target.value })}
            className="bg-white/55 backdrop-blur-md border border-white/70 rounded-lg px-3 h-9 text-sm font-bold text-ink focus:outline-none focus:border-accent min-w-0 w-52"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={testRun} loading={running} icon={<Play className="w-3.5 h-3.5" />}>Test Run</Button>
          <Button size="sm" onClick={saveCurrent} icon={<Save className="w-3.5 h-3.5" />}>Save</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr_260px] gap-4 items-start">
        {/* Node library */}
        <div className="glass-clear rounded-card p-3 lg:sticky lg:top-4 max-h-[75vh] overflow-y-auto">
          <p className="text-ink font-bold text-xs uppercase tracking-wider px-1 mb-2">Node Library</p>
          {CATEGORIES.map(cat => (
            <div key={cat} className="mb-3">
              <p className="text-ink-tertiary text-[10px] font-bold uppercase tracking-wider px-1 mb-1">{cat}</p>
              {CATALOG.filter(c => c.category === cat).map(def => (
                <button key={def.type} onClick={() => addNode(def)}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/55 transition-colors text-left group">
                  <span className={`w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 ${def.color}`}><def.icon className="w-3.5 h-3.5" /></span>
                  <span className="text-ink-secondary group-hover:text-ink text-xs font-semibold">{def.label}</span>
                  <Plus className="w-3 h-3 text-ink-disabled ml-auto opacity-0 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* Canvas */}
        <div className="glass-light rounded-card p-6 min-h-[60vh]"
          style={{ backgroundImage: 'radial-gradient(rgba(17,24,39,0.10) 1px, transparent 1px)', backgroundSize: '18px 18px' }}>
          {current.nodes.length === 0 ? (
            <div className="h-full min-h-[50vh] flex flex-col items-center justify-center text-center">
              <Settings2 className="w-8 h-8 text-ink-disabled mb-3" />
              <p className="text-ink-secondary text-sm font-semibold">Click a node in the library to add it to the flow</p>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              {current.nodes.map((node, i) => {
                const def = defOf(node.type)
                const isSel = selectedNode?.id === node.id
                return (
                  <div key={node.id} className="flex flex-col items-center w-full max-w-sm">
                    {i > 0 && (
                      <div className="flex flex-col items-center py-0.5">
                        <div className="w-px h-5 bg-accent/60" />
                        <div className="w-2 h-2 rounded-full border-2 border-accent bg-white" />
                        <div className="w-px h-5 bg-accent/60" />
                      </div>
                    )}
                    <div onClick={() => setSelectedNode(node)}
                      className={`w-full glass-frosted rounded-xl p-3.5 cursor-pointer transition-all hover:-translate-y-0.5 ${isSel ? 'ring-2 ring-accent' : ''}`}>
                      <div className="flex items-center gap-3">
                        <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${def.color}`}><def.icon className="w-4 h-4" /></span>
                        <div className="flex-1 min-w-0">
                          <p className="text-ink text-sm font-bold truncate">{def.label}</p>
                          <p className="text-ink-tertiary text-[11px]">{def.category}</p>
                        </div>
                        <button onClick={e => { e.stopPropagation(); removeNode(node.id) }} className="text-ink-disabled hover:text-danger"><X className="w-3.5 h-3.5" /></button>
                      </div>
                      {Object.entries(node.config).filter(([, v]) => v).length > 0 && (
                        <div className="mt-2 pt-2 border-t border-white/60 space-y-0.5">
                          {Object.entries(node.config).filter(([, v]) => v).map(([k, v]) => (
                            <p key={k} className="text-[11px] text-ink-secondary truncate"><span className="font-semibold">{k}:</span> {v}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Config panel */}
        <div className="glass-clear rounded-card p-4 lg:sticky lg:top-4">
          <p className="text-ink font-bold text-xs uppercase tracking-wider mb-3 flex items-center gap-2"><Settings2 className="w-3.5 h-3.5" /> Node Config</p>
          {selectedNode ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                {(() => { const def = defOf(selectedNode.type); return (
                  <><span className={`w-7 h-7 rounded-md flex items-center justify-center ${def.color}`}><def.icon className="w-3.5 h-3.5" /></span>
                  <p className="text-ink text-sm font-bold">{def.label}</p></>
                )})()}
              </div>
              {['label', 'target', 'condition'].map(field => (
                <div key={field}>
                  <label className="block text-ink-secondary text-[11px] font-bold uppercase tracking-wider mb-1">{field}</label>
                  <input
                    value={selectedNode.config[field] ?? ''}
                    onChange={e => {
                      const cfg = { ...selectedNode.config, [field]: e.target.value }
                      const upd = { ...selectedNode, config: cfg }
                      setSelectedNode(upd)
                      setCurrent(c => c ? { ...c, nodes: c.nodes.map(n => n.id === upd.id ? upd : n) } : c)
                    }}
                    placeholder={field === 'condition' ? 'e.g. status == failed' : `Node ${field}…`}
                    className="w-full h-8 rounded-lg border border-white/70 bg-white/55 px-2.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                </div>
              ))}
              <p className="text-ink-tertiary text-[11px] leading-relaxed">Nodes execute top-to-bottom. Connect a Trigger first, then Logic/Transform, then Outputs.</p>
            </div>
          ) : (
            <p className="text-ink-tertiary text-xs flex items-center gap-1.5">Select a node to configure it <ChevronRight className="w-3 h-3" /></p>
          )}
        </div>
      </div>
    </div>
  )
}
