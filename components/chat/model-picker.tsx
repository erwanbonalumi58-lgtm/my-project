'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { TierBadge } from '@/components/model-parts'
import type { XkiroModel } from '@/lib/types'
import { formatModelPrice, modelLabel } from '@/lib/xkiro'
import { cn } from '@/lib/utils'

interface ModelPickerProps {
  models: XkiroModel[]
  value: string
  onChange: (id: string) => void
}

export function ModelPicker({ models, value, onChange }: ModelPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const current = models.find((model) => model.id === value)

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return models
    return models.filter((model) =>
      `${model.display_name ?? ''} ${model.id} ${model.owned_by ?? ''}`.toLowerCase().includes(needle),
    )
  }, [models, query])

  return (
    <div ref={containerRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => {
          setQuery('')
          setOpen((value) => !value)
        }}
        disabled={models.length === 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-9 min-w-0 max-w-[50vw] items-center gap-1.5 rounded-lg px-2 text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:max-w-[280px]"
      >
        <span className="truncate">{current ? modelLabel(current) : value || 'Aucun modèle'}</span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-30 mt-1.5 w-[min(23rem,calc(100vw-1.25rem))] overflow-hidden rounded-xl border border-border bg-popover shadow-xl motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-150">
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher un modèle"
                aria-label="Rechercher un modèle"
                className="h-9 w-full rounded-lg border border-input bg-background pl-8 pr-2.5 text-sm placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
            </div>
          </div>
          <ul role="listbox" aria-label="Modèles disponibles" className="scroll-slim max-h-72 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <li className="px-3 py-5 text-center text-xs text-muted-foreground">Aucun modèle trouvé.</li>
            ) : (
              filtered.map((model) => {
                const isCurrent = model.id === value
                return (
                  <li key={model.id} role="option" aria-selected={isCurrent}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(model.id)
                        setOpen(false)
                      }}
                      className={cn(
                        'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                        isCurrent ? 'bg-primary/10' : 'hover:bg-secondary/70',
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-medium">{modelLabel(model)}</span>
                          <TierBadge tier={model.access_tier} />
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground">
                          {model.id}
                        </span>
                        <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                          {formatModelPrice(model)}
                        </span>
                      </span>
                      {isCurrent ? (
                        <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                      ) : null}
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
