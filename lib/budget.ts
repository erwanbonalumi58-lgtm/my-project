import type { UsageWindow, XkiroUsage } from './types'

export interface BudgetSummary {
  kind: 'key' | 'plan' | 'wallet' | 'unknown'
  label: string
  limitUsd: number | null
  usedUsd: number | null
  remainingUsd: number | null
  usedPct: number | null
  resetsAt: Date | null
  exceeded: boolean
  note: string
  rows: { label: string; value: string }[]
}

function num(value: string | number | null | undefined): number | null {
  if (value == null) return null
  const parsed = typeof value === 'number' ? value : Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function formatUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  const digits = abs > 0 && abs < 0.01 ? 4 : 2
  const formatted = abs.toLocaleString('fr-FR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return `${value < 0 ? '-' : ''}$${formatted}`
}

export function formatTokens(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—'
  if (value >= 1_000_000) return `${(value / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`
  if (value >= 1_000) return `${(value / 1_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k`
  return value.toLocaleString('fr-FR')
}

function windowLabel(windowSec: number): string {
  if (!windowSec || windowSec <= 0) return 'période inconnue'
  if (windowSec >= 86400) {
    const days = Math.round(windowSec / 86400)
    return days === 1 ? '1 jour' : `${days} jours`
  }
  const hours = Math.round(windowSec / 3600)
  return hours <= 1 ? '1 heure' : `${hours} heures`
}

function pickWindow(windows: UsageWindow[]): UsageWindow | null {
  if (!windows?.length) return null
  return (
    windows.find((w) => w.kind === 'cycle') ??
    windows.find((w) => w.kind === 'long') ??
    windows[windows.length - 1]
  )
}

/**
 * Choisit la limite la plus pertinente pour la clé, dans l'ordre où xKiro les applique :
 * plafond mensuel de la clé, puis fenêtre de dépense de la formule, puis solde du portefeuille.
 */
export function summarizeBudget(usage: XkiroUsage | null | undefined): BudgetSummary | null {
  if (!usage) return null

  const rows: { label: string; value: string }[] = [
    { label: 'Formule', value: usage.plan_name ?? (usage.plan ? usage.plan : 'Pay-as-you-go') },
  ]
  const free = usage.free_tokens
  if (free?.remaining != null) {
    rows.push({ label: 'Jetons gratuits du jour', value: formatTokens(free.remaining) })
  }
  const wallet = usage.wallet
  if (wallet?.available_usd != null) {
    rows.push({ label: 'Portefeuille disponible', value: formatUsd(num(wallet.available_usd)) })
  }

  const keyLimit = usage.key_spend_limit
  if (keyLimit) {
    const limit = num(keyLimit.cap_usd) ?? 0
    const used = num(keyLimit.spent_usd) ?? 0
    const remaining = num(keyLimit.remaining_usd) ?? Math.max(limit - used, 0)
    return {
      kind: 'key',
      label: 'Limite mensuelle de la clé',
      limitUsd: limit,
      usedUsd: used,
      remainingUsd: remaining,
      usedPct: limit > 0 ? Math.min(100, (used / limit) * 100) : 0,
      resetsAt:
        keyLimit.resets_in_sec != null ? new Date(Date.now() + keyLimit.resets_in_sec * 1000) : null,
      exceeded: Boolean(keyLimit.exceeded),
      note: 'Plafond de dépense défini sur cette clé dans la console xKiro.',
      rows,
    }
  }

  const cycle = pickWindow(usage.windows ?? [])
  if (cycle) {
    const limit = num(cycle.cap_usd)
    const used = num(cycle.spent_usd)
    const remaining =
      num(cycle.remaining_usd) ??
      (limit != null && used != null ? Math.max(limit - used, 0) : null)
    const pct = typeof cycle.used_pct === 'number' ? cycle.used_pct : null
    return {
      kind: 'plan',
      label: `Fenêtre du plan (${windowLabel(cycle.window_sec)})`,
      limitUsd: limit,
      usedUsd: used,
      remainingUsd: remaining,
      usedPct: pct,
      resetsAt: cycle.resets_in_sec != null ? new Date(Date.now() + cycle.resets_in_sec * 1000) : null,
      exceeded: pct != null && pct >= 100,
      note:
        limit == null
          ? "Cette clé n'a pas de plafond mensuel : seul le pourcentage de la fenêtre du plan est publié."
          : 'Dépense de la période en cours, plafonnée par ta formule xKiro.',
      rows,
    }
  }

  if (wallet) {
    const balance = num(wallet.balance_usd)
    const available = num(wallet.available_usd)
    const held = num(wallet.held_usd) ?? 0
    const used = balance != null && available != null ? Math.max(balance - available, 0) : held
    return {
      kind: 'wallet',
      label: 'Solde du portefeuille',
      limitUsd: balance,
      usedUsd: used,
      remainingUsd: available,
      usedPct: balance && balance > 0 ? Math.min(100, (used / balance) * 100) : 0,
      resetsAt: null,
      exceeded: available != null && available <= 0,
      note: 'Aucune formule active : la dépense est plafonnée par le solde du portefeuille.',
      rows,
    }
  }

  return {
    kind: 'unknown',
    label: 'Limite USD indisponible',
    limitUsd: null,
    usedUsd: null,
    remainingUsd: null,
    usedPct: null,
    resetsAt: null,
    exceeded: false,
    note: "xKiro n'a renvoyé aucune limite pour cette clé.",
    rows,
  }
}
