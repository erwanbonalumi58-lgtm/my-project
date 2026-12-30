import type { Conversation, XkiroSettings } from './types'

// Application locale (APK + preview) : la clé et les discussions restent sur l'appareil.
const SETTINGS_KEY = 'xkiro.settings.v1'
const CONVERSATIONS_KEY = 'xkiro.conversations.v1'

function readJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Stockage plein ou désactivé : l'app continue sans persister.
  }
}

export function loadSettings(): XkiroSettings | null {
  const stored = readJson<XkiroSettings>(SETTINGS_KEY)
  if (
    !stored ||
    typeof stored.apiKey !== 'string' ||
    typeof stored.modelId !== 'string' ||
    !Array.isArray(stored.models)
  ) {
    return null
  }
  return stored
}

export function saveSettings(settings: XkiroSettings) {
  writeJson(SETTINGS_KEY, settings)
}

export function loadConversations(): Conversation[] {
  const stored = readJson<Conversation[]>(CONVERSATIONS_KEY)
  if (!Array.isArray(stored)) return []
  return stored
    .filter(
      (c) =>
        c &&
        typeof c.id === 'string' &&
        typeof c.title === 'string' &&
        typeof c.modelId === 'string' &&
        Array.isArray(c.messages),
    )
    .map((conversation) => ({
      ...conversation,
      // Un flux coupé par la fermeture de l'app laisse une réponse vide : on la signale comme interrompue.
      messages: conversation.messages.map((message) =>
        message && message.role === 'assistant' && !message.content && !message.error
          ? { ...message, stopped: true }
          : message,
      ),
    }))
}

export function saveConversations(conversations: Conversation[]) {
  writeJson(CONVERSATIONS_KEY, conversations)
}
