import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  GitBranch, Plus, ExternalLink, RefreshCw, Trash2, X, Rocket,
  AlertCircle, CheckCircle2, XCircle, Clock, Terminal, KeyRound, Globe, Check, History, RotateCcw,
} from "lucide-react";

type StepStatus = 'pending' | 'active' | 'done' | 'failed';
interface BuildStep { key: string; label: string; status: StepStatus }

type Deployment = {
  id: string;
  name: string;
  slug: string;
  repo: string;
  branch: string;
  status: 'live' | 'building' | 'failed' | 'queued';
  url: string;
  logs: string;
  created_at: string;
  updated_at: string;
};

const STEPS = [
  { key: 'queued',   label: 'Queued',   hint: '' },
  { key: 'clone',    label: 'Clone',    hint: 'Cloning' },
  { key: 'install',  label: 'Install',  hint: 'Running npm install' },
  { key: 'build',    label: 'Build',    hint: 'Running npm run build' },
  { key: 'deploy',   label: 'Deploy',   hint: 'Deployed to' },
];

function parseSteps(logs: string, status: string): BuildStep[] {
  const started: Record<string, boolean> = { queued: true };
  for (const s of STEPS.slice(1)) if (logs.includes(s.hint)) started[s.key] = true;
  if (status === 'live') started.deploy = true;

  let lastIdx = 0;
  for (let i = STEPS.length - 1; i >= 0; i--) if (started[STEPS[i].key]) { lastIdx = i; break }

  return STEPS.map(({ key, label }, i) => {
    let s: StepStatus = 'pending';
    if (started[key]) {
      if (status === 'live') s = 'done';
      else if (status === 'failed') s = i === lastIdx ? 'failed' : 'done';
      else s = i === lastIdx ? 'active' : 'done';
    }
    return { key, label, status: s };
  });
}

function statusVariant(s: string): 'success' | 'warning' | 'danger' {
  if (s === 'live') return 'success';
  if (s === 'building' || s === 'queued') return 'warning';
  return 'danger';
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const Route = createFileRoute("/_app/compute/deployments")({ component: Deps });

function Deps() {
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selected, setSelected] = useState<Deployment | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // New deployment form
  const [repo, setRepo] = useState('');
  const [branch, setBranch] = useState('main');
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  // Mock data - replace with actual API calls
  useEffect(() => {
    setDeployments([]);
    setLoading(false);
    pollRef.current = setInterval(() => {
      setDeployments(prev => {
        const hasActive = prev.some(d => d.status === 'building' || d.status === 'queued');
        if (hasActive) {
          // Reload deployments
        }
        return prev;
      });
    }, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current) };
  }, []);

  async function handleCreate() {
    setCreating(true);
    // Implement API call to create deployment
    setCreating(false);
    setShowModal(false);
  }

  async function handleDelete(id: string) {
    // Implement API call to delete deployment
    setDeployments(p => p.filter(d => d.id !== id));
    if (selected?.id === id) setSelected(null);
  }

  async function handleRedeploy(d: Deployment) {
    // Implement API call to redeploy
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="display text-3xl font-bold text-foreground">Deployments</h1>
          <p className="text-muted-foreground text-sm mt-1">Deploy Vite / React apps directly from GitHub</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="btn-pill-frost"
        >
          <Plus className="size-4" /> New deployment
        </button>
      </div>

      {loading ? (
        <div className="card-soft p-10 text-center text-muted-foreground text-sm">Loading…</div>
      ) : deployments.length === 0 ? (
        <div className="card-elev p-12 text-center">
          <GitBranch className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-foreground font-semibold mb-1">No deployments yet</p>
          <p className="text-muted-foreground text-sm mb-5">Connect a GitHub repo to deploy your first Vite app.</p>
          <button onClick={() => setShowModal(true)} className="btn-pill-frost">
            <Plus className="size-4" /> New deployment
          </button>
        </div>
      ) : (
        <div className="card-soft overflow-hidden">
          <div className="divide-y divide-border/6">
            {deployments.map(d => {
              const isActive = d.status === 'building' || d.status === 'queued';
              const steps = parseSteps(d.logs, d.status);
              const statusTone = statusVariant(d.status);

              return (
                <div key={d.id} className="p-5 hover:bg-muted/40 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-foreground font-semibold text-lg">{d.name}</h3>
                        <span className={`text-xs font-semibold px-2 py-1 rounded ${
                          statusTone === 'success' ? 'bg-success-soft text-success-foreground' :
                          statusTone === 'warning' ? 'bg-warning-soft text-warning-foreground' :
                          'bg-danger-soft text-danger-foreground'
                        }`}>
                          {d.status}
                        </span>
                        {isActive && <RefreshCw className="w-4 h-4 text-primary animate-spin" />}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-3">
                        <span className="flex items-center gap-1.5">
                          <GitBranch className="w-3.5 h-3.5" />
                          {d.branch}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5" />
                          {d.slug}.savannahcloud.com
                        </span>
                        <span>{fmtDate(d.created_at)}</span>
                      </div>

                      {/* Build steps */}
                      <div className="flex items-center gap-2 mt-3">
                        {steps.map((step, i) => (
                          <div key={step.key} className="flex items-center gap-2">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                              step.status === 'done' ? 'bg-success text-success-foreground' :
                              step.status === 'active' ? 'bg-primary text-primary-foreground' :
                              step.status === 'failed' ? 'bg-danger text-danger-foreground' :
                              'bg-muted text-muted-foreground'
                            }`}>
                              {step.status === 'done' ? <Check className="w-3.5 h-3.5" /> :
                               step.status === 'active' ? <Clock className="w-3.5 h-3.5 animate-pulse" /> :
                               step.status === 'failed' ? <XCircle className="w-3.5 h-3.5" /> :
                               <div className="w-2 h-2 rounded-full bg-current" />}
                            </div>
                            <span className={`text-xs font-medium ${
                              step.status === 'done' ? 'text-success-foreground' :
                              step.status === 'active' ? 'text-foreground' :
                              step.status === 'failed' ? 'text-danger-foreground' :
                              'text-muted-foreground'
                            }`}>
                              {step.label}
                            </span>
                            {i < steps.length - 1 && <div className="w-4 h-px bg-border" />}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {d.status === 'live' && (
                        <a
                          href={`https://${d.slug}.savannahcloud.com`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        onClick={() => handleRedeploy(d)}
                        className="p-2 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Redeploy"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(d.id)}
                        className="p-2 rounded-md hover:bg-danger-soft text-muted-foreground hover:text-danger transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* NEW DEPLOYMENT MODAL */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="card-elev w-full max-w-md p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="display text-xl font-bold text-foreground">New Deployment</h2>
                <button onClick={() => setShowModal(false)} className="p-1 rounded-md hover:bg-muted">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={e => { e.preventDefault(); handleCreate(); }} className="space-y-4">
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">GitHub Repository</label>
                  <input
                    type="text"
                    value={repo}
                    onChange={e => setRepo(e.target.value)}
                    placeholder="username/repo"
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Branch</label>
                  <input
                    type="text"
                    value={branch}
                    onChange={e => setBranch(e.target.value)}
                    placeholder="main"
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Slug</label>
                  <input
                    type="text"
                    value={slug}
                    onChange={e => setSlug(e.target.value)}
                    placeholder="my-app"
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <p className="text-muted-foreground text-xs mt-1">Your app will be at: {slug || 'my-app'}.savannahcloud.com</p>
                </div>
                <div>
                  <label className="label-caps text-muted-foreground block mb-2">Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="My App"
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creating}
                  className="w-full btn-pill-frost"
                >
                  {creating ? 'Creating...' : 'Create Deployment'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
