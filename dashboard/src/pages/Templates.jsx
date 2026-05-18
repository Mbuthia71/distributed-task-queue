import { useState } from 'react'
import { api } from '../lib/api'

const TEMPLATES = [
  {
    id: 'send_email',
    name: 'Send Email',
    icon: '✉️',
    desc: 'Send transactional email via any SMTP or API provider.',
    color: 'bg-blue-50 border-blue-200',
    badge: 'bg-blue-100 text-blue-700',
    fields: [
      { key: 'to',      label: 'To',      placeholder: 'user@example.com' },
      { key: 'subject', label: 'Subject', placeholder: 'Welcome to Savannah Cloud' },
      { key: 'body',    label: 'Body',    placeholder: 'Hello, ...' },
    ],
  },
  {
    id: 'send_whatsapp',
    name: 'WhatsApp Message',
    icon: '💬',
    desc: 'Send a WhatsApp message via Twilio or Meta Cloud API.',
    color: 'bg-green-50 border-green-200',
    badge: 'bg-green-100 text-green-700',
    fields: [
      { key: 'to',      label: 'Phone',   placeholder: '+254700000000' },
      { key: 'message', label: 'Message', placeholder: 'Your order has been confirmed.' },
    ],
  },
  {
    id: 'webhook',
    name: 'Webhook',
    icon: '🔗',
    desc: 'POST a JSON payload to any HTTP endpoint with retries.',
    color: 'bg-purple-50 border-purple-200',
    badge: 'bg-purple-100 text-purple-700',
    fields: [
      { key: 'url',     label: 'URL',     placeholder: 'https://your-app.com/hooks/payment' },
      { key: 'payload', label: 'Payload', placeholder: '{"event":"payment.success","amount":1000}' },
    ],
  },
  {
    id: 'generate_pdf',
    name: 'Generate PDF',
    icon: '📄',
    desc: 'Render an HTML template or URL to a PDF document.',
    color: 'bg-orange-50 border-orange-200',
    badge: 'bg-orange-100 text-orange-700',
    fields: [
      { key: 'template', label: 'Template', placeholder: 'invoice_v1' },
      { key: 'data',     label: 'Data',     placeholder: '{"invoice_no":"INV-001","amount":5000}' },
    ],
  },
  {
    id: 'compress_image',
    name: 'Image Compression',
    icon: '🖼️',
    desc: 'Resize and compress images on upload, store result in bucket.',
    color: 'bg-pink-50 border-pink-200',
    badge: 'bg-pink-100 text-pink-700',
    fields: [
      { key: 'url',     label: 'Image URL', placeholder: 'https://cdn.example.com/photo.jpg' },
      { key: 'width',   label: 'Max width', placeholder: '800' },
      { key: 'quality', label: 'Quality',   placeholder: '80' },
    ],
  },
  {
    id: 'ai_summarize',
    name: 'AI Summarizer',
    icon: '🤖',
    desc: 'Summarise long text or documents using OpenAI GPT.',
    color: 'bg-indigo-50 border-indigo-200',
    badge: 'bg-indigo-100 text-indigo-700',
    fields: [
      { key: 'text',   label: 'Text', placeholder: 'Paste your article or document here…' },
      { key: 'length', label: 'Max words', placeholder: '150' },
    ],
  },
  {
    id: 'mpesa_stk',
    name: 'M-Pesa STK Push',
    icon: '💰',
    desc: 'Trigger an M-Pesa STK push payment request asynchronously.',
    color: 'bg-emerald-50 border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-700',
    fields: [
      { key: 'phone',  label: 'Phone',  placeholder: '0712345678' },
      { key: 'amount', label: 'Amount', placeholder: '100' },
      { key: 'ref',    label: 'Ref',    placeholder: 'Order #1234' },
    ],
  },
  {
    id: 'slack_notify',
    name: 'Slack Notification',
    icon: '🔔',
    desc: 'Send a message to a Slack channel via webhook.',
    color: 'bg-yellow-50 border-yellow-200',
    badge: 'bg-yellow-100 text-yellow-700',
    fields: [
      { key: 'channel', label: 'Channel', placeholder: '#alerts' },
      { key: 'text',    label: 'Message', placeholder: 'Deployment succeeded ✅' },
    ],
  },
]

function TemplateModal({ tpl, onClose }) {
  const [form, setForm] = useState({})
  const [jobId] = useState(() => `${tpl.id}-${Date.now()}`)
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      const payload = { ...form }
      if (tpl.id === 'webhook' && form.payload) {
        try { payload.payload = JSON.parse(form.payload) } catch {}
      }
      if (tpl.id === 'ai_summarize' && form.data) {
        try { payload.data = JSON.parse(form.data) } catch {}
      }
      await api.pushJob({ ID: jobId, Type: tpl.id, Payload: payload, MaxRetries: 3 })
      setStatus('queued')
    } catch (e) {
      setStatus('error:' + e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{tpl.icon}</span>
            <div>
              <h2 className="font-semibold text-gray-900">{tpl.name}</h2>
              <p className="text-xs text-gray-400">{tpl.desc}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>

        {status === 'queued' ? (
          <div className="px-6 py-8 text-center">
            <div className="text-4xl mb-3">✅</div>
            <p className="font-semibold text-gray-800">Job queued!</p>
            <p className="text-sm text-gray-500 mt-1 font-mono">{jobId}</p>
            <button onClick={onClose} className="mt-4 text-sm text-indigo-600 hover:underline">Close</button>
          </div>
        ) : (
          <form onSubmit={submit} className="px-6 py-5 space-y-4">
            {tpl.fields.map((f) => (
              <div key={f.key}>
                <label className="block text-sm font-medium text-gray-700 mb-1">{f.label}</label>
                <input
                  type="text"
                  placeholder={f.placeholder}
                  value={form[f.key] || ''}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            ))}
            {status?.startsWith('error') && (
              <p className="text-red-600 text-sm">{status.slice(6)}</p>
            )}
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose}
                className="flex-1 border border-gray-300 text-gray-600 text-sm py-2 rounded-lg hover:bg-gray-50">
                Cancel
              </button>
              <button type="submit" disabled={loading}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium py-2 rounded-lg">
                {loading ? 'Queueing…' : 'Queue job →'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default function Templates() {
  const [active, setActive] = useState(null)

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Worker Templates</h1>
        <p className="text-sm text-gray-500 mt-0.5">One-click job types. Configure and queue instantly.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            onClick={() => setActive(tpl)}
            className={`text-left p-5 rounded-xl border-2 hover:shadow-md transition-all ${tpl.color}`}
          >
            <div className="flex items-start justify-between mb-3">
              <span className="text-3xl">{tpl.icon}</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${tpl.badge}`}>
                {tpl.id}
              </span>
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">{tpl.name}</h3>
            <p className="text-xs text-gray-500 leading-relaxed">{tpl.desc}</p>
            <p className="text-xs font-semibold text-indigo-600 mt-3">Configure & queue →</p>
          </button>
        ))}
      </div>

      {active && <TemplateModal tpl={active} onClose={() => setActive(null)} />}
    </div>
  )
}
