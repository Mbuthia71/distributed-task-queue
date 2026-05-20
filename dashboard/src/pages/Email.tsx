import { useState, FormEvent } from 'react'
import { Mail, Send, CheckCircle, Loader2 } from 'lucide-react'
import { api } from '../lib/api'

export default function Email() {
  const [form, setForm] = useState({ to: '', subject: '', body: '' })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api.pushJob({ type: 'send_email', payload: { to: form.to, subject: form.subject, body: form.body } })
      setSuccess(`Email queued to ${form.to}`)
      setForm({ to: '', subject: '', body: '' })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const stats = [
    { label: 'Sent this month', value: '0' },
    { label: 'Delivered', value: '0' },
    { label: 'Bounced', value: '0' },
  ]

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-gray-900 text-2xl font-bold">Email</h1>
        <p className="text-gray-500 text-sm mt-1">Send transactional emails via Resend</p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-8">
        {stats.map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-5">
            <p className="text-gray-500 text-sm mb-1">{s.label}</p>
            <p className="text-gray-900 text-2xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Send form */}
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-gray-900 font-semibold mb-4 flex items-center gap-2">
            <Send className="w-4 h-4 text-gray-500" /> Send Email
          </h2>

          {success && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg px-4 py-3 mb-4 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 flex-shrink-0" /> {success}
            </div>
          )}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg px-4 py-3 mb-4">{error}</div>
          )}

          <form onSubmit={handleSend} className="space-y-4">
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1.5">To</label>
              <input type="email" value={form.to} onChange={e => setForm(f => ({ ...f, to: e.target.value }))} required placeholder="recipient@example.com"
                className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1.5">Subject</label>
              <input type="text" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} required placeholder="Email subject"
                className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1.5">Body</label>
              <textarea value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} required placeholder="Email body (plain text or HTML)" rows={5}
                className="w-full border border-gray-300 text-gray-900 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
            </div>
            <button type="submit" disabled={loading}
              className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Send
            </button>
          </form>
        </div>

        {/* Config */}
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-gray-900 font-semibold mb-4 flex items-center gap-2">
            <Mail className="w-4 h-4 text-gray-500" /> Configuration
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span className="text-sm text-emerald-700 font-medium">Resend connected</span>
              </div>
              <span className="text-emerald-600 text-xs">Active</span>
            </div>
            <div>
              <p className="text-gray-500 text-xs font-medium uppercase tracking-wide mb-2">Sender</p>
              <p className="text-gray-900 text-sm font-mono bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">noreply@savannahcloud.io</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs font-medium uppercase tracking-wide mb-2">API via</p>
              <p className="text-gray-900 text-sm">Jobs queue — fire and forget, with retry on failure</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
