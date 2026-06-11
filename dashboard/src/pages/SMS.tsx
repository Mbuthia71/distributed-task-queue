import { useState, FormEvent } from 'react'
import { MessageSquare, Send, CheckCircle, Phone } from 'lucide-react'
import { api } from '../lib/api'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'
import { useToast } from '../components/ui/Toast'

interface SentSMS {
  id: string
  to: string
  message: string
  sentAt: Date
  status: 'sent' | 'failed'
}

// Persist SMS history per organization in localStorage so it survives page
// refreshes AND logout/login.
function smsCacheKey(): string {
  try {
    const o = JSON.parse(localStorage.getItem('sc_org') || 'null')
    return o?.id ? `sc_sms_history_${o.id}` : 'sc_sms_history'
  } catch {
    return 'sc_sms_history'
  }
}

function loadHistory(): SentSMS[] {
  try {
    const raw = JSON.parse(localStorage.getItem(smsCacheKey()) ?? '[]')
    return raw.map((s: any) => ({ ...s, sentAt: new Date(s.sentAt) }))
  } catch {
    return []
  }
}

export default function SMS() {
  const { toast } = useToast()
  const [form, setForm] = useState({ to: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<SentSMS[]>(loadHistory)

  function persist(next: SentSMS[]) {
    try { localStorage.setItem(smsCacheKey(), JSON.stringify(next.slice(0, 100))) } catch {}
    return next
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await api.sendSMS(form.to, form.message)
      toast(`SMS sent to ${form.to}`, 'success')
      setHistory(prev => persist([{
        id: Date.now().toString(),
        to: form.to,
        message: form.message,
        sentAt: new Date(),
        status: 'sent',
      }, ...prev]))
      setForm({ to: '', message: '' })
    } catch (err) {
      toast((err as Error).message, 'error')
      setHistory(prev => persist([{
        id: Date.now().toString(),
        to: form.to,
        message: form.message,
        sentAt: new Date(),
        status: 'failed',
      }, ...prev]))
    } finally {
      setLoading(false)
    }
  }

  const remaining = 160 - form.message.length

  return (
    <div className="max-w-4xl">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-ink text-2xl sm:text-4xl font-black tracking-tight">SMS</h1>
        <p className="text-ink-tertiary text-xs sm:text-sm mt-1">Send SMS messages across Africa with the Savannah Cloud SMS Engine</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 sm:mb-8">
        {[
          { label: 'Sent today', value: String(history.filter(s => s.status === 'sent').length) },
          { label: 'Failed', value: String(history.filter(s => s.status === 'failed').length) },
          { label: 'Network', value: 'Savannah Cloud' },
        ].map(s => (
          <div key={s.label} className="bg-surface rounded-card shadow-card border border-border p-5">
            <p className="text-ink-tertiary text-xs font-semibold uppercase tracking-wider mb-2">{s.label}</p>
            <p className="text-ink text-2xl font-black tracking-tight">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 bg-surface rounded-card shadow-card border border-border p-6">
          <h2 className="text-ink font-bold text-base mb-5">Send SMS</h2>
          <form onSubmit={handleSend} className="space-y-4">
            <Input
              label="To (phone number)"
              type="tel"
              value={form.to}
              onChange={e => setForm(f => ({ ...f, to: e.target.value }))}
              required
              placeholder="+254712345678"
              icon={<Phone className="w-4 h-4" />}
            />
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-ink text-sm font-semibold">Message</label>
                <span className={`text-xs font-medium ${remaining < 20 ? 'text-red-500' : 'text-ink-tertiary'}`}>
                  {remaining} chars left
                </span>
              </div>
              <textarea
                value={form.message}
                onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                required
                maxLength={160}
                placeholder="Type your SMS message here…"
                rows={4}
                className="w-full rounded-card border border-border bg-surface text-ink text-sm px-4 py-3 placeholder:text-ink-disabled focus:outline-none focus:border-border-strong focus:ring-2 focus:ring-ink/8 resize-none transition-all"
              />
            </div>
            <Button type="submit" loading={loading} icon={<Send className="w-3.5 h-3.5" />} size="md">
              Send SMS
            </Button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="bg-surface rounded-card shadow-card border border-border p-6">
            <h2 className="text-ink font-bold text-base mb-5">Configuration</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-accent-bg rounded-card">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-accent" />
                  <span className="text-sm text-accent font-semibold">Savannah SMS Engine</span>
                </div>
                <Badge variant="active">Active</Badge>
              </div>
              <div>
                <p className="text-ink-tertiary text-xs font-bold uppercase tracking-wider mb-2">Sender ID</p>
                <p className="text-ink text-sm font-mono bg-canvas rounded-card px-3 py-2 border border-border">
                  SAVANNAH
                </p>
              </div>
              <div>
                <p className="text-ink-tertiary text-xs font-bold uppercase tracking-wider mb-2">Delivery</p>
                <p className="text-ink-secondary text-sm">Direct delivery — synchronous with instant status feedback.</p>
              </div>
            </div>
          </div>

          {history.length > 0 && (
            <div className="bg-surface rounded-card shadow-card border border-border p-5">
              <h3 className="text-ink font-bold text-sm mb-3">Recent</h3>
              <div className="space-y-2.5">
                {history.slice(0, 5).map(s => (
                  <div key={s.id} className="flex items-start gap-3">
                    <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${s.status === 'sent' ? 'bg-green-500' : 'bg-red-400'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-ink truncate">{s.to}</p>
                      <p className="text-xs text-ink-tertiary truncate">{s.message.slice(0, 50)}{s.message.length > 50 ? '…' : ''}</p>
                    </div>
                    <span className="text-xs text-ink-disabled flex-shrink-0">
                      {s.sentAt.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
