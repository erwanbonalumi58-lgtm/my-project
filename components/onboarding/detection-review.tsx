'use client'

import { useMemo, useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'
import { BudgetCard } from '@/components/budget-card'
import { ModelMeta, TierBadge } from '@/components/model-parts'
import { Button } from '@/components/ui/button'
import { summarizeBudget } from '@/lib/budget'
import type { XkiroModel, XkiroUsage } from '@/lib/types'
import { availableModels, modelLabel } from '@/lib/xkiro'
import { cn } from '@/lib/utils'

interface DetectionReviewProps {
  models: XkiroModel[]
  usage: XkiroUsage | null
  selectedId: string
  onSelect: (id: string) => void
  onConfirm: () => void
  onBack: () => void
}

export function DetectionReview({
  models,
  usage,
  selectedId,
  onSelect,
  onConfirm,
  onBack,
}: DetectionReviewProps) {
  const [query, setQuery] = useState('')

  const usable = useMemo(() => availableModels(models), [models])
  const list = usable.length ? usable : models
  const lockedCount = models.length - usable.length
  const freeCount = list.filter((model) => model.access_tier === 'free').length
  const budget = useMemo(() => summarizeBudget(usage), [usage])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return list
    return list.filter((model) =>
      `${model.display_name ?? ''} ${model.id} ${model.owned_by ?? ''}`.toLowerCase().includes(needle),
    )
  }, [list, query])

  const profile = usage?.user
  const accountName = profile?.name || profile?.email || 'Compte xKiro'
  const planName = usage?.plan_name ?? (usage?.plan ? usage.plan : 'Pay-as-you-go')
  const selected = list.find((model) => model.id === selectedId)

  return (
    <section className="flex flex-1 flex-col gap-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300">
      <header className="space-y-1.5">
        <h1 className="text-balance text-2xl font-semibold tracking-tight">Clé reconnue</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          xKiro a renvoyé les modèles accessibles avec cette clé et sa limite en USD. Choisis le modèle par défaut,
          puis appuie sur OK pour ouvrir le chat.
        </p>
      </header>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{accountName}</p>
          {profile?.email && profile.email !== accountName ? (
            <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
          ) : null}
        </div>
        <span className="shrink-0 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 font-mono text-[11px] text-primary">
          {planName}
        </span>
      </div>

      <BudgetCard budget={budget} />

      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="text-sm font-medium">Modèles détectés</h2>
            <p className="font-mono text-[11px] text-muted-foreground">
              {list.length} utilisables · {freeCount} gratuits
              {lockedCount > 0 ? ` · ${lockedCount} verrouillés` : ''}
            </p>
          </div>
          <div className="relative mt-2.5">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              type="search"
              placeholder="Rechercher un modèle ou un éditeur"
              aria-label="Rechercher un modèle"
              className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>
        </div>

        <div className="scroll-slim max-h-72 overflow-y-auto p-1.5" role="radiogroup" aria-label="Modèle par défaut">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Aucun modèle ne correspond à «&nbsp;{query}&nbsp;».
            </p>
          ) : (
            filtered.map((model) => {
              const isSelected = model.id === selectedId
              return (
                <label
                  key={model.id}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg px-2.5 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ring',
                    isSelected ? 'bg-primary/10' : 'hover:bg-secondary/60',
                  )}
                >
                  <input
                    type="radio"
                    name="detected-model"
                    value={model.id}
                    checked={isSelected}
                    onChange={() => onSelect(model.id)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-1 grid size-4 shrink-0 place-items-center rounded-full border peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
                      isSelected ? 'border-primary' : 'border-border',
                    )}
                  >
                    {isSelected ? <span className="size-2 rounded-full bg-primary" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-medium">{modelLabel(model)}</span>
                      <TierBadge tier={model.access_tier} />
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground">
                      {model.id}
                    </span>
                    <ModelMeta model={model} />
                  </span>
                </label>
              )
            })
          )}
        </div>
      </div>

      <div className="sticky bottom-0 z-10 -mx-5 mt-auto flex items-center gap-2 border-t border-border bg-background/90 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <Button type="button" variant="outline" size="lg" onClick={onBack} className="h-11 shrink-0">
          <ArrowLeft aria-hidden="true" />
          Changer de clé
        </Button>
        <Button type="button" size="lg" onClick={onConfirm} disabled={!selected} className="h-11 min-w-0 flex-1">
          OK — ouvrir le chat
        </Button>
      </div>
    </section>
  )
}
