import type { XkiroModel, XkiroUsage } from './types'

export const XKIRO_ORIGIN = 'https://api.xkiro.com'
export const XKIRO_CONSOLE_URL = 'https://xkiro.com'

interface NativeBridge {
  request(method: string, path: string, headersJson: string, body: string): string
  streamStart(path: string, headersJson: string, body: string): string
  streamPoll(id: string): string
  streamCancel(id: string): void
}

declare global {
  interface Window {
    XkiroNative?: NativeBridge
  }
}

export function isNativeApp(): boolean {
  return typeof window !== 'undefined' && typeof window.XkiroNative?.request === 'function'
}

export class XkiroError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'XkiroError'
    this.status = status
  }
}

function authHeaders(key: string) {
  return { Authorization: `Bearer ${key}`, Accept: 'application/json' }
}

function errorMessageFromBody(body: string, status: number): string {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } | string; message?: string }
    const message =
      typeof parsed.error === 'string' ? parsed.error : (parsed.error?.message ?? parsed.message)
    if (typeof message === 'string' && message.trim()) return message
  } catch {
    // corps non JSON
  }
  if (status === 401) return 'Clé API refusée par xKiro.'
  return `Erreur xKiro (${status}).`
}

export function describeKeyError(error: unknown): string {
  if (error instanceof XkiroError) {
    if (error.status === 0) return error.message
    if (error.status === 401) {
      return "Clé refusée par xKiro (401). Vérifie qu'elle est complète et active dans la console xKiro."
    }
    if (error.status === 403) return "Cette clé n'a pas accès à l'API xKiro (403)."
    if (error.status === 429) return 'Trop de requêtes vers xKiro (429). Réessaie dans un instant.'
    return `xKiro a répondu : ${error.message}`
  }
  return 'Impossible de joindre xKiro. Vérifie ta connexion puis réessaie.'
}

async function getJson<T>(key: string, path: string, signal?: AbortSignal): Promise<T> {
  if (isNativeApp()) {
    const raw = window.XkiroNative!.request('GET', path, JSON.stringify(authHeaders(key)), '')
    const envelope = JSON.parse(raw) as { status: number; body: string }
    if (envelope.status === 0) {
      throw new XkiroError(0, 'Impossible de joindre xKiro. Vérifie ta connexion.')
    }
    if (envelope.status < 200 || envelope.status >= 300) {
      throw new XkiroError(envelope.status, errorMessageFromBody(envelope.body, envelope.status))
    }
    return JSON.parse(envelope.body) as T
  }

  const response = await fetch(`/api/xkiro${path}`, {
    headers: { 'x-xkiro-key': key, Accept: 'application/json' },
    cache: 'no-store',
    signal,
  })
  const text = await response.text()
  if (!response.ok) {
    throw new XkiroError(response.status, errorMessageFromBody(text, response.status))
  }
  try {
    return JSON.parse(text) as T
  } catch {
    throw new XkiroError(502, 'Réponse illisible de xKiro.')
  }
}

/** Modèles de chat du catalogue, avec l'accès accordé à cette clé. */
export async function detectModels(key: string, signal?: AbortSignal): Promise<XkiroModel[]> {
  const payload = await getJson<{ data?: XkiroModel[] }>(key, '/v1/models?modality=chat', signal)
  return (payload.data ?? []).filter((model) => !model.modality || model.modality === 'chat')
}

/** Usage, fenêtres de dépense, portefeuille et plafond mensuel de la clé, en USD. */
export async function fetchUsage(key: string, signal?: AbortSignal): Promise<XkiroUsage> {
  return getJson<XkiroUsage>(key, '/v1/usage', signal)
}

export function isModelAvailable(model: XkiroModel): boolean {
  if (model.access?.available === false) return false
  if (model.maintenance_until) return false
  return true
}

export function availableModels(models: XkiroModel[]): XkiroModel[] {
  return models.filter(isModelAvailable)
}

export function modelLabel(model: XkiroModel | undefined, fallbackId?: string): string {
  return model?.display_name || model?.id || fallbackId || 'Modèle'
}

export function modelById(models: XkiroModel[], id: string): XkiroModel | undefined {
  return models.find((model) => model.id === id)
}

export function pickDefaultModel(models: XkiroModel[]): XkiroModel | undefined {
  const usable = availableModels(models)
  const pool = usable.length ? usable : models
  return (
    pool.find((model) => model.access_tier === 'free') ??
    pool.find((model) => model.access_tier === 'paid') ??
    pool[0]
  )
}

export function maskKey(key: string): string {
  const tail = key.slice(-4)
  return `sk-xt-••••${tail}`
}

export function formatModelPrice(model: XkiroModel): string {
  const pricing = model.pricing
  if (!pricing || (pricing.input == null && pricing.output == null)) return 'Tarif non communiqué'
  if ((pricing.input ?? 0) === 0 && (pricing.output ?? 0) === 0) return 'Gratuit'
  const money = (value: number | undefined) =>
    value == null
      ? '—'
      : `$${value.toLocaleString('fr-FR', { maximumFractionDigits: 3 })}`
  const unit = pricing.unit ? pricing.unit.replace(/_/g, ' ').replace('per 1m tokens', 'par 1M tokens') : 'par 1M tokens'
  return `${money(pricing.input)} / ${money(pricing.output)} ${unit}`
}

export async function streamCompletion(options: {
  key: string
  model: string
  messages: { role: 'user' | 'assistant'; content: string }[]
  signal: AbortSignal
  handlers: {
    onContent: (delta: string) => void
    onReasoning: (delta: string) => void
    onError: (message: string) => void
  }
}): Promise<void> {
  const { key, model, messages, signal, handlers } = options
  const payload = {
    model,
    messages,
    stream: true,
    stream_options: { include_usage: true },
  }

  let finished = false
  let failed = false
  const complete = () => {
    finished = true
  }
  const fail = (message: string) => {
    if (failed || finished) return
    failed = true
    handlers.onError(message)
  }

  const dataLines: string[] = []
  const dispatch = () => {
    if (!dataLines.length) return
    const data = dataLines.join('\n')
    dataLines.length = 0
    if (data === '[DONE]') {
      complete()
      return
    }
    let chunk: {
      error?: { message?: string } | string
      choices?: { delta?: { content?: string; reasoning_content?: string; reasoning?: string } }[]
    }
    try {
      chunk = JSON.parse(data)
    } catch {
      return
    }
    if (chunk.error) {
      fail(typeof chunk.error === 'string' ? chunk.error : (chunk.error.message ?? 'Erreur xKiro.'))
      return
    }
    const delta = chunk.choices?.[0]?.delta
    if (!delta) return
    const reasoning = delta.reasoning_content ?? delta.reasoning
    if (typeof reasoning === 'string' && reasoning) handlers.onReasoning(reasoning)
    if (typeof delta.content === 'string' && delta.content) handlers.onContent(delta.content)
  }
  const pushLine = (line: string) => {
    if (line === '') {
      dispatch()
      return
    }
    if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''))
  }

  if (isNativeApp()) {
    const bridge = window.XkiroNative!
    const streamId = bridge.streamStart(
      '/v1/chat/completions',
      JSON.stringify({
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      }),
      JSON.stringify(payload),
    )

    await new Promise<void>((resolve) => {
      let stopped = false
      const stop = () => {
        if (stopped) return
        stopped = true
        resolve()
      }
      signal.addEventListener(
        'abort',
        () => {
          try {
            bridge.streamCancel(streamId)
          } catch {
            // flux déjà terminé
          }
          stop()
        },
        { once: true },
      )

      let status = 200
      let errorBody = ''
      const poll = () => {
        if (stopped) return
        let snapshot: { events: string[]; done: boolean; status: number; error: string | null }
        try {
          snapshot = JSON.parse(bridge.streamPoll(streamId))
        } catch {
          fail('Le pont natif Android ne répond plus.')
          stop()
          return
        }
        if (typeof snapshot.status === 'number' && snapshot.status > 0) status = snapshot.status
        if (status >= 400) {
          errorBody += snapshot.events.join('\n')
        } else {
          for (const line of snapshot.events) pushLine(line)
        }
        if (snapshot.done) {
          if (status >= 400) {
            fail(errorMessageFromBody(errorBody, status))
          } else {
            if (dataLines.length) dispatch()
            if (!finished && !failed && snapshot.error) fail(snapshot.error)
            complete()
          }
          stop()
          return
        }
        if (snapshot.error && !stopped) {
          fail(snapshot.error)
          stop()
          return
        }
        setTimeout(poll, 50)
      }
      poll()
    })
    return
  }

  let response: Response
  try {
    response = await fetch('/api/xkiro/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-xkiro-key': key,
        Accept: 'text/event-stream',
      },
      body: JSON.stringify(payload),
      signal,
    })
  } catch (error) {
    if (signal.aborted) return
    fail(error instanceof Error ? error.message : 'Connexion à xKiro impossible.')
    return
  }

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => '')
    fail(errorMessageFromBody(text, response.status))
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let newline = buffer.indexOf('\n')
      while (newline >= 0) {
        pushLine(buffer.slice(0, newline).replace(/\r$/, ''))
        buffer = buffer.slice(newline + 1)
        newline = buffer.indexOf('\n')
      }
    }
  } catch (error) {
    if (signal.aborted) return
    fail(error instanceof Error ? error.message : 'Flux interrompu.')
    return
  }
  if (signal.aborted) return
  const rest = buffer.trim()
  if (rest) pushLine(rest)
  dispatch()
}
