import { useState, FormEvent } from 'react'
import { Mail, Send, CheckCircle } from 'lucide-react'
import { api } from '../lib/api'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'
import { useToast } from '../components/ui/Toast'

export default function Email() {
  const { toast } = useToast()
  const [form, setForm] = useState({ to: '', subject: '', body: '' })
  const [loading, setLoading] = useState(false)

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await api.pushJob({ type: 'send_email', payload: { to: form.to, subject: form.subject, body: form.body } })
      toast(`Email queued to ${form.to}`, 'success')
      setForm({ to: '', subject: '', body: '' })
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-4xl">
      <div className="mb-8">
        <h1 className="text-ink text-4xl font-black tracking-tight">Email</h1>
        <p className="text-ink-tertiary text-sm mt-1.5">Send transactional emails via Resend</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[{ label: 'Sent this month', value: '0' }, { label: 'Delivered', value: '0' }, { label: 'Bounced', value: '0' }].map(s => (
          <div key={s.label} className="bg-surface rounded-card shadow-card border border-border p-5">
            <p className="text-ink-tertiary text-xs font-semibold uppercase tracking-wider mb-3">{s.label}</p>
            <p className="text-ink text-3xl font-black tracking-tight">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Send form */}
        <div className="lg:col-span-3 bg-surface rounded-card shadow-card border border-border p-6">
          <h2 className="text-ink font-bold text-base mb-5">Send Email</h2>
          <form onSubmit={handleSend} className="space-y-4">
            <Input label="To" type="email" value={form.to} onChange={e => setForm(f => ({ ...f, to: e.target.value }))}
              required placeholder="recipient@example.com" icon={<Mail className="w-4 h-4" />} />
            <Input label="Subject" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
              required placeholder="Email subject" />
            <div>
              <label className="block text-ink text-sm font-semibold mb-1.5">Body</label>
              <textarea value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
                required placeholder="Plain text or HTML body" rows={6}
                className="w-full rounded-card border border-border bg-surface text-ink text-sm px-4 py-3 placeholder:text-ink-disabled focus:outline-none focus:border-border-strong focus:ring-2 focus:ring-ink/8 resize-none transition-all" />
            </div>
            <Button type="submit" loading={loading} icon={<Send className="w-3.5 h-3.5" />} size="md">
              Send email
            </Button>
          </form>
        </div>

        {/* Config */}
        <div className="lg:col-span-2 bg-surface rounded-card shadow-card border border-border p-6">
          <h2 className="text-ink font-bold text-base mb-5">Configuration</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-accent-bg rounded-card">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-accent" />
                <span className="text-sm text-accent font-semibold">Resend connected</span>
              </div>
              <Badge variant="active">Active</Badge>
            </div>
            <div>
              <p className="text-ink-tertiary text-xs font-bold uppercase tracking-wider mb-2">Sender address</p>
              <p className="text-ink text-sm font-mono bg-canvas rounded-card px-3 py-2 border border-border">noreply@savannahcloud.io</p>
            </div>
            <div>
              <p className="text-ink-tertiary text-xs font-bold uppercase tracking-wider mb-2">Delivery</p>
              <p className="text-ink-secondary text-sm">Via jobs queue — async with automatic retry on failure.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
