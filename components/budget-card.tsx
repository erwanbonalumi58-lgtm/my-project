import { RefreshCw } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { formatUsd, type BudgetSummary } from '@/lib/budget'
import { cn } from '@/lib/utils'

interface BudgetCardProps {
  budget: BudgetSummary | null
  refreshing?: boolean
  onRefresh?: () => void
  className?: string
}

export function BudgetCard({ budget, refreshing = false, onRefresh, className }: BudgetCardProps) {
  if (!budget) {
    return (
      <p className={cn('rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground', className)}>
        Aucune donnée en USD n&apos;a été renvoyée pour cette clé.
      </p>
    )
  }

  const segments = 14
  const pct = Math.min(100, Math.max(0, budget.usedPct ?? 0))
  const filled = Math.round((pct / 100) * segments)
  const resetLabel = budget.resetsAt?.toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className={cn('rounded-xl border border-border bg-card p-4', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{budget.label}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
            {budget.remainingUsd != null ? formatUsd(budget.remainingUsd) : '—'}
            {budget.limitUsd != null ? (
              <span className="ml-1.5 text-sm font-normal text-muted-foreground sm:text-base">
                / {formatUsd(budget.limitUsd)}
              </span>
            ) : null}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {budget.exceeded ? 'Limite atteinte' : 'restants en USD'}
          </p>
        </div>
        {onRefresh ? (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Actualiser la limite en USD"
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
          >
            {refreshing ? <Spinner /> : <RefreshCw className="size-3.5" />}
          </button>
        ) : null}
      </div>

      <div className="mt-4 flex gap-1" aria-hidden="true">
        {Array.from({ length: segments }).map((_, index) => (
          <span
            key={index}
            className={cn(
              'h-1.5 flex-1 rounded-full',
              index < filled ? (budget.exceeded ? 'bg-destructive' : 'bg-primary') : 'bg-border',
            )}
          />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
        <span>{budget.usedPct != null ? `${Math.round(budget.usedPct)} % consommé` : 'Consommation inconnue'}</span>
        {resetLabel ? <span>Réinit. {resetLabel}</span> : null}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-border pt-3 text-xs">
        {budget.usedUsd != null ? <BudgetRow label="Dépensé" value={formatUsd(budget.usedUsd)} /> : null}
        {budget.limitUsd != null ? <BudgetRow label="Limite" value={formatUsd(budget.limitUsd)} /> : null}
        {budget.rows.map((row) => (
          <BudgetRow key={row.label} label={row.label} value={row.value} />
        ))}
      </dl>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">{budget.note}</p>
    </div>
  )
}

function BudgetRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono text-foreground">{value}</dd>
    </div>
  )
}
