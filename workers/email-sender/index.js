export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
      })
    }

    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 })
    }

    const auth = request.headers.get('Authorization') || ''
    if (!auth.startsWith('Bearer ') || auth.slice(7) !== env.WORKER_SECRET) {
      return new Response('Unauthorized', { status: 401 })
    }

    let body
    try {
      body = await request.json()
    } catch {
      return new Response('Invalid JSON', { status: 400 })
    }

    const { to, from, subject, html, text } = body
    if (!to || !from || !subject) {
      return new Response('Missing required fields: to, from, subject', { status: 400 })
    }

    const payload = {
      personalizations: [{ to: [{ email: to }] }],
      from: { email: from, name: 'Savannah Cloud' },
      subject,
      content: [
        ...(html ? [{ type: 'text/html', value: html }] : []),
        ...(text ? [{ type: 'text/plain', value: text }] : []),
        ...(!html && !text ? [{ type: 'text/plain', value: subject }] : []),
      ],
    }

    const mc = await fetch('https://api.mailchannels.net/tx/v1/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!mc.ok) {
      const err = await mc.text()
      return new Response(JSON.stringify({ error: err }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
