export type AccessTier = 'free' | 'paid' | 'premium'

export interface ModelPricing {
  currency?: string
  unit?: string
  input?: number
  output?: number
  cache_read?: number
  cache_write?: number
}

export interface ModelAccess {
  available?: boolean
  reason?: string
  actions?: string[]
  retry_at?: string
  effective_context_length?: number
}

export interface XkiroModel {
  id: string
  display_name?: string
  owned_by?: string
  modality?: string
  access_tier?: AccessTier
  pricing?: ModelPricing
  context_length?: number
  max_output_tokens?: number
  capabilities?: { vision?: boolean; tools?: boolean; reasoning?: boolean }
  billing?: string
  access?: ModelAccess
  min_plan_usd?: number
  min_plan_names?: string[]
  maintenance_until?: string
}

export interface UsageWindow {
  kind: string
  window_sec: number
  used_pct: number
  resets_at: string
  resets_in_sec: number
  /** Champs dépréciés côté xKiro, encore publiés par certaines fenêtres. */
  spent_usd?: string
  cap_usd?: string
  remaining_usd?: string
}

export interface KeySpendLimit {
  cap_usd: string
  spent_usd: string
  remaining_usd: string
  exceeded: boolean
  resets_in_sec: number
}

export interface XkiroUsage {
  object?: string
  plan: string | null
  plan_name: string | null
  user: { name?: string | null; email?: string | null; avatar_url?: string | null } | null
  windows: UsageWindow[]
  subscription: {
    status?: string
    current_period_end?: string
    renews?: boolean
    cancel_at_period_end?: boolean
    access_ends_at?: string
  } | null
  free_tokens?: {
    used_today?: number
    limit_per_day?: number | null
    remaining?: number | null
    used_this_month?: number | null
    limit_per_month?: number | null
    remaining_this_month?: number | null
    month_resets_at?: string | null
  } | null
  wallet?: {
    balance_usd?: string
    held_usd?: string
    available_usd?: string
    available_premium_usd?: string
  } | null
  key_spend_limit: KeySpendLimit | null
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  reasoning?: string
  modelId?: string
  createdAt: number
  error?: string
  stopped?: boolean
}

export interface Conversation {
  id: string
  title: string
  modelId: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

export interface XkiroSettings {
  apiKey: string
  modelId: string
  models: XkiroModel[]
  detectedAt: number
  lastUsage: XkiroUsage | null
}
