import { useState } from 'react'

const INTEGRATIONS = [
  {
    name: 'Resend',
    icon: '✉️',
    category: 'Email',
    desc: 'Send transactional emails with a modern developer API.',
    docs: 'https://resend.com/docs',
    color: 'bg-black',
    status: 'available',
  },
  {
    name: 'Twilio',
    icon: '📱',
    category: 'SMS / WhatsApp',
    desc: 'SMS, WhatsApp, and voice calls via Twilio programmable APIs.',
    docs: 'https://www.twilio.com/docs',
    color: 'bg-red-600',
    status: 'available',
  },
  {
    name: 'OpenAI',
    icon: '🤖',
    category: 'AI',
    desc: 'GPT-4, DALL·E, embeddings and more for background AI tasks.',
    docs: 'https://platform.openai.com/docs',
    color: 'bg-emerald-600',
    status: 'available',
  },
  {
    name: 'Supabase',
    icon: '⚡',
    category: 'Database',
    desc: 'Trigger background jobs from Supabase database webhooks.',
    docs: 'https://supabase.com/docs/guides/database/webhooks',
    color: 'bg-emerald-500',
    status: 'available',
  },
  {
    name: 'M-Pesa',
    icon: '💰',
    category: 'Payments',
    desc: 'STK push, C2B callbacks and B2C payouts via Safaricom Daraja.',
    docs: 'https://developer.safaricom.co.ke/',
    color: 'bg-green-600',
    status: 'available',
  },
  {
    name: 'Paystack',
    icon: '💳',
    category: 'Payments',
    desc: 'Accept payments and trigger invoice or fulfilment jobs automatically.',
    docs: 'https://paystack.com/docs',
    color: 'bg-blue-600',
    status: 'available',
  },
  {
    name: 'Slack',
    icon: '🔔',
    category: 'Notifications',
    desc: 'Post messages to Slack channels when jobs complete or fail.',
    docs: 'https://api.slack.com/messaging/webhooks',
    color: 'bg-purple-600',
    status: 'available',
  },
  {
    name: 'Discord',
    icon: '💬',
    category: 'Notifications',
    desc: 'Send job status alerts to Discord channels via webhooks.',
    docs: 'https://discord.com/developers/docs/resources/webhook',
    color: 'bg-indigo-600',
    status: 'available',
  },
  {
    name: 'GitHub',
    icon: '🐙',
    category: 'DevOps',
    desc: 'Run background jobs on push, PR, and release events.',
    docs: 'https://docs.github.com/en/developers/webhooks-and-events',
    color: 'bg-gray-900',
    status: 'available',
  },
  {
    name: 'Firebase',
    icon: '🔥',
    category: 'Database',
    desc: 'Trigger queued tasks from Firestore document changes.',
    docs: 'https://firebase.google.com/docs',
    color: 'bg-orange-500',
    status: 'coming_soon',
  },
  {
    name: 'Stripe',
    icon: '💳',
    category: 'Payments',
    desc: 'Queue invoice generation and fulfilment on Stripe payment events.',
    docs: 'https://stripe.com/docs/webhooks',
    color: 'bg-violet-600',
    status: 'coming_soon',
  },
  {
    name: 'AWS S3',
    icon: '🪣',
    category: 'Storage',
    desc: 'Queue image processing or archival jobs on S3 upload events.',
    docs: 'https://docs.aws.amazon.com/s3',
    color: 'bg-yellow-600',
    status: 'coming_soon',
  },
]

const CATEGORIES = ['All', ...Array.from(new Set(INTEGRATIONS.map((i) => i.category)))]

function IntegrationCard({ item }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-lg ${item.color} flex items-center justify-center text-xl text-white`}>
          {item.icon}
        </div>
        {item.status === 'coming_soon' ? (
          <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Coming soon</span>
        ) : (
          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Available</span>
        )}
      </div>
      <h3 className="font-semibold text-gray-900">{item.name}</h3>
      <span className="text-xs text-gray-400 mb-2">{item.category}</span>
      <p className="text-xs text-gray-500 leading-relaxed flex-1">{item.desc}</p>
      {item.status === 'available' && (
        <a
          href={item.docs}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 text-xs font-semibold text-indigo-600 hover:underline"
        >
          View docs →
        </a>
      )}
    </div>
  )
}

export default function Integrations() {
  const [cat, setCat] = useState('All')

  const filtered = cat === 'All'
    ? INTEGRATIONS
    : INTEGRATIONS.filter((i) => i.category === cat)

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Integrations</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Connect Savannah Cloud to the tools your stack already uses.
        </p>
      </div>

      {/* Webhook quick-start */}
      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-5 mb-6">
        <h2 className="text-sm font-semibold text-indigo-800 mb-1">Universal Webhook Integration</h2>
        <p className="text-xs text-indigo-700 mb-3">
          Any service that can send an HTTP POST can queue a job. Use your API key in the header.
        </p>
        <pre className="bg-white rounded-lg border border-indigo-100 p-3 text-xs text-gray-700 overflow-auto">
{`POST https://your-api/jobs
X-API-Key: rtq_your_key_here
Content-Type: application/json

{
  "ID":      "evt-payment-1234",
  "Type":    "send_email",
  "Payload": { "to": "user@example.com", "event": "payment_success" }
}`}
        </pre>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap mb-5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors ${
              cat === c
                ? 'bg-gray-900 text-white border-gray-900'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => (
          <IntegrationCard key={item.name} item={item} />
        ))}
      </div>
    </div>
  )
}
