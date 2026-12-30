'use client'

import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Eye, EyeOff, KeyRound, X } from 'lucide-react'
import { BudgetCard } from '@/components/budget-card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { summarizeBudget } from '@/lib/budget'
import type { XkiroSettings, XkiroUsage } from '@/lib/types'
import {
  XKIRO_CONSOLE_URL,
  XkiroError,
  availableModels,
  describeKeyError,
  detectModels,
  fetchUsage,
  maskKey,
  modelLabel,
  pickDefaultModel,
} from '@/lib/xkiro'

interface SettingsSheetProps {
  open: boolean
  onClose: () => void
  settings: XkiroSettings
  usage: XkiroUsage | null
  refreshing: boolean
  onRefresh: () => void
  onSettingsChange: (settings: XkiroSettings) => void
  onClearConversations: () => void
}

export function SettingsSheet({
  open,
  onClose,
  settings,
  usage,
  refreshing,
  onRefresh,
  onSettingsChange,
  onClearConversations,
}: SettingsSheetProps) {
  const [editingKey, setEditingKey] = useState(false)
  const [draftKey, setDraftKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setEditingKey(false)
      setDraftKey('')
      setShowKey(false)
      setError(null)
      setSaving(false)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const budget = useMemo(() => summarizeBudget(usage), [usage])
  const models = useMemo(() => availableModels(settings.models), [settings.models])

  async function saveKey() {
    const key = draftKey.trim()
    if (key.length < 8 || saving) return
    setSaving(true)
    setError(null)
    try {
      // /v1/models est public : c'est /v1/usage qui rejette une clé invalide (401).
      const [detected, freshUsage] = await Promise.all([detectModels(key), fetchUsage(key)])
      if (!detected.length) throw new XkiroError(0, 'Aucun modèle de chat détecté pour cette clé.')
      const usable = availableModels(detected)
      const keepCurrent = usable.some((model) => model.id === settings.modelId)
      onSettingsChange({
        apiKey: key,
        modelId: keepCurrent ? settings.modelId : (pickDefaultModel(detected)?.id ?? settings.modelId),
        models: detected,
        detectedAt: Date.now(),
        lastUsage: freshUsage ?? settings.lastUsage,
      })
      setEditingKey(false)
      setDraftKey('')
      setShowKey(false)
    } catch (err) {
      setError(describeKeyError(err))
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  const planLabel = usage?.plan_name ?? (usage?.plan ? usage.plan : 'Pay-as-you-go')

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Fermer les paramètres"
        onClick={onClose}
        className="absolute inset-0 bg-background/75 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-xl motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-3 motion-safe:duration-200 sm:max-w-lg sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <h2 id="settings-title" className="text-base font-semibold tracking-tight">
            Paramètres
          </h2>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="scroll-slim min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <section aria-labelledby="settings-key">
            <h3
              id="settings-key"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
            >
              Clé API
            </h3>
            {!editingKey ? (
              <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-3.5 py-3">
                <span className="flex min-w-0 items-center gap-2 font-mono text-sm">
                  <KeyRound className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">{maskKey(settings.apiKey)}</span>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDraftKey('')
                    setError(null)
                    setEditingKey(true)
                  }}
                >
                  Modifier la clé
                </Button>
              </div>
            ) : (
              <form
                className="mt-2.5 space-y-2.5 rounded-xl border border-border bg-background/50 p-3.5"
                onSubmit={(event) => {
                  event.preventDefault()
                  void saveKey()
                }}
              >
                <label htmlFor="settings-api-key" className="block text-sm font-medium">
                  Nouvelle clé API
                </label>
                <div className="relative">
                  <input
                    id="settings-api-key"
                    type={showKey ? 'text' : 'password'}
                    value={draftKey}
                    onChange={(event) => {
                      setDraftKey(event.target.value)
                      setError(null)
                    }}
                    placeholder="sk-xt-..."
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-invalid={Boolean(error)}
                    className="h-11 w-full rounded-lg border border-input bg-card pl-3 pr-11 font-mono text-sm placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-ring/40 aria-invalid:border-destructive/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((value) => !value)}
                    aria-label={showKey ? 'Masquer la clé' : 'Afficher la clé'}
                    aria-pressed={showKey}
                    className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    {showKey ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {error ? (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm leading-relaxed"
                  >
                    {error}
                  </p>
                ) : (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Les modèles et la limite USD sont redétectés avant d&apos;enregistrer la nouvelle clé.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={draftKey.trim().length < 8 || saving} className="h-9">
                    {saving ? (
                      <>
                        <Spinner />
                        Détection…
                      </>
                    ) : (
                      'Détecter et enregistrer'
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={saving}
                    onClick={() => {
                      setEditingKey(false)
                      setError(null)
                    }}
                    className="h-9"
                  >
                    Annuler
                  </Button>
                </div>
              </form>
            )}
          </section>

          <section aria-labelledby="settings-budget">
            <h3
              id="settings-budget"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
            >
              Limite en USD
            </h3>
            <BudgetCard
              budget={budget}
              refreshing={refreshing}
              onRefresh={onRefresh}
              className="mt-2.5"
            />
          </section>

          <section aria-labelledby="settings-model">
            <h3
              id="settings-model"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
            >
              Modèle par défaut
            </h3>
            <label htmlFor="settings-model-select" className="sr-only">
              Modèle par défaut pour les nouvelles discussions
            </label>
            <select
              id="settings-model-select"
              value={models.some((model) => model.id === settings.modelId) ? settings.modelId : ''}
              onChange={(event) => onSettingsChange({ ...settings, modelId: event.target.value })}
              className="mt-2.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-ring/40"
            >
              {!models.some((model) => model.id === settings.modelId) ? (
                <option value="" disabled>
                  Modèle actuel indisponible
                </option>
              ) : null}
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {modelLabel(model)} — {model.id}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Utilisé pour les nouvelles discussions. Tu peux aussi changer de modèle à tout moment en haut du chat.
            </p>
          </section>

          <section aria-labelledby="settings-account">
            <h3
              id="settings-account"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
            >
              Compte xKiro
            </h3>
            <div className="mt-2.5 space-y-1.5 rounded-xl border border-border bg-background/50 p-3.5 text-xs">
              <SettingRow label="Titulaire" value={usage?.user?.name || '—'} />
              <SettingRow label="E-mail" value={usage?.user?.email || '—'} />
              <SettingRow label="Formule" value={planLabel} />
              <SettingRow label="Modèles utilisables" value={String(models.length)} />
            </div>
          </section>

          <section aria-labelledby="settings-data">
            <h3
              id="settings-data"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
            >
              Données sur cet appareil
            </h3>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Effacer toutes les discussions enregistrées sur cet appareil ?')) {
                  onClearConversations()
                  onClose()
                }
              }}
              className="mt-2.5 text-sm text-destructive underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Effacer toutes les discussions
            </button>
          </section>

          <footer className="border-t border-border pt-4 font-mono text-[11px] leading-relaxed text-muted-foreground">
            <p>xKiro Chat 1.0.0 · api.xkiro.com</p>
            <a
              href={XKIRO_CONSOLE_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-1 inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"
            >
              Console xKiro
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          </footer>
        </div>
      </div>
    </div>
  )
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="truncate font-mono text-foreground">{value}</span>
    </div>
  )
}
