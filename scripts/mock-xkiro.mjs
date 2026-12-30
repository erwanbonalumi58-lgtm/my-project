// Serveur xKiro simulé pour tester localement le proxy et le streaming sans vraie clé.
//   node scripts/mock-xkiro.mjs &
//   XKIRO_API_ORIGIN=http://127.0.0.1:4010 pnpm run dev
// Clé acceptée : sk-xt-mock-test-key
import { createServer } from 'node:http'

const PORT = Number(process.env.MOCK_XKIRO_PORT ?? 4010)
const VALID_KEY = 'sk-xt-mock-test-key'

const models = [
  { id: 'deepseek/deepseek-v4.1-flash', display_name: 'DeepSeek V4.1 Flash', owned_by: 'deepseek', modality: 'chat', access_tier: 'free', context_length: 1000000, max_output_tokens: 65536, pricing: { currency: 'USD', unit: 'per_1m_tokens', input: 0, output: 0 }, access: { available: true }, billing: 'free' },
  { id: 'z-ai/glm-5.4', display_name: 'GLM-5.4', owned_by: 'glm', modality: 'chat', access_tier: 'paid', context_length: 1000000, max_output_tokens: 65536, pricing: { currency: 'USD', unit: 'per_1m_tokens', input: 1.4, output: 4.4 }, access: { available: true }, billing: 'plan' },
  { id: 'qwen/qwen4-max', display_name: 'Qwen4 Max', owned_by: 'qwen', modality: 'chat', access_tier: 'paid', context_length: 1000000, max_output_tokens: 32768, pricing: { currency: 'USD', unit: 'per_1m_tokens', input: 1.425, output: 4.275 }, access: { available: true }, billing: 'plan' },
  { id: 'openai/gpt-6.3-astra', display_name: 'GPT-6.3 Astra', owned_by: 'openai', modality: 'chat', access_tier: 'premium', context_length: 1050000, max_output_tokens: 65536, pricing: { currency: 'USD', unit: 'per_1m_tokens', input: 8, output: 40 }, access: { available: false, reason: 'plan_required', actions: ['upgrade'] }, billing: 'wallet' },
  { id: 'openai/gpt-6.1-sol', display_name: 'GPT-6.1 Sol', owned_by: 'openai', modality: 'chat', access_tier: 'paid', context_length: 1050000, max_output_tokens: 65536, pricing: { currency: 'USD', unit: 'per_1m_tokens', input: 2, output: 10 }, access: { available: false, reason: 'plan_required', actions: ['upgrade'] }, billing: 'wallet' },
]

const usage = {
  object: 'usage',
  plan: 'max',
  plan_name: 'Max',
  user: { name: 'Compte de test', email: 'test@example.com', avatar_url: null },
  windows: [
    { kind: 'short', window_sec: 18000, used_pct: 12.4, resets_at: new Date(Date.now() + 5000 * 1000).toISOString(), resets_in_sec: 5000 },
    { kind: 'long', window_sec: 604800, used_pct: 41.7, resets_at: new Date(Date.now() + 113005 * 1000).toISOString(), resets_in_sec: 113005 },
    { kind: 'cycle', window_sec: 2592000, used_pct: 41.7, resets_at: new Date(Date.now() + 1524969 * 1000).toISOString(), resets_in_sec: 1524969, spent_usd: '25.020000', cap_usd: '60.000000', remaining_usd: '34.980000' },
  ],
  subscription: { status: 'active', renews: true, cancel_at_period_end: false },
  free_tokens: { used_today: 412030, limit_per_day: 200000000, remaining: 199587970, bonus_remaining: 0 },
  wallet: { balance_usd: '40.000000', held_usd: '0.000000', available_usd: '40.000000', available_premium_usd: '12.000000' },
  key_spend_limit: { cap_usd: '25.000000', spent_usd: '3.800000', remaining_usd: '21.200000', exceeded: false, resets_in_sec: 1900000 },
}

const REPLY = `Voici une réponse **de test** en Markdown, envoyée par le serveur xKiro simulé.

- Premier point avec du \`code inline\`
- Deuxième point

\`\`\`js
console.log('xKiro Chat')
\`\`\`

> Le vrai contenu viendra de api.xkiro.com avec ta clé.`

function sendJson(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json', 'x-mock': 'xkiro' })
  res.end(JSON.stringify(payload))
}

function authorized(req) {
  const header = req.headers.authorization ?? ''
  return header === `Bearer ${VALID_KEY}`
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`)

  if (req.method === 'GET' && url.pathname === '/v1/models') {
    if (!authorized(req)) return sendJson(res, 200, { object: 'list', data: models })
    return sendJson(res, 200, { object: 'list', data: models })
  }

  if (req.method === 'GET' && url.pathname === '/v1/usage') {
    if (!authorized(req)) {
      return sendJson(res, 401, { error: { message: 'Invalid or disabled API key.', type: 'authentication_error', code: 'authentication_error' } })
    }
    return sendJson(res, 200, usage)
  }

  if (req.method === 'POST' && url.pathname === '/v1/chat/completions') {
    if (!authorized(req)) {
      return sendJson(res, 401, { error: { message: 'Invalid or disabled API key.', type: 'authentication_error' } })
    }
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
    })
    req.on('end', () => {
      let payload = {}
      try {
        payload = JSON.parse(body)
      } catch {}
      const model = payload.model ?? models[0].id
      if (!payload.stream) {
        return sendJson(res, 200, {
          id: 'chatcmpl-mock',
          object: 'chat.completion',
          model,
          choices: [{ index: 0, message: { role: 'assistant', content: REPLY }, finish_reason: 'stop' }],
        })
      }
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
      res.flushHeaders()
      const send = (delta, extra = {}) => {
        res.write(`data: ${JSON.stringify({ id: 'chatcmpl-mock', object: 'chat.completion.chunk', model, choices: [{ index: 0, delta, finish_reason: null }], ...extra })}\n\n`)
      }
      const reasoning = 'Je vérifie la demande, puis je prépare une réponse de test.'
      const tokens = REPLY.match(/(\s+|\S+)/g) ?? [REPLY]
      let index = 0
      let step = 0
      const timer = setInterval(() => {
        if (res.writableEnded) return clearInterval(timer)
        if (step < reasoning.length) {
          send({ reasoning_content: reasoning.slice(step, step + 6) })
          step += 6
          return
        }
        if (index < tokens.length) {
          send({ content: tokens.slice(index, index + 3).join('') })
          index += 3
          return
        }
        clearInterval(timer)
        res.write(`data: ${JSON.stringify({ id: 'chatcmpl-mock', object: 'chat.completion.chunk', model, choices: [], usage: { prompt_tokens: 12, completion_tokens: 48, total_tokens: 60 } })}\n\n`)
        res.write('data: [DONE]\n\n')
        res.end()
      }, 35)
      // res 'close' (et non req 'close') : côté Node 18+, req émet close dès que le corps est lu.
      res.on('close', () => clearInterval(timer))
    })
    return
  }

  sendJson(res, 404, { error: { message: 'Not found', type: 'not_found_error' } })
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[mock-xkiro] http://127.0.0.1:${PORT} — clé valide : ${VALID_KEY}`)
})
