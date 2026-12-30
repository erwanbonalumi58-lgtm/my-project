import { formatUsd, type BudgetSummary } from '@/lib/budget'
import { cn } from '@/lib/utils'

export function BudgetIndicator({ budget, onOpen }: { budget: BudgetSummary | null; onOpen: () => void }) {
  if (!budget) return null

  const remaining = budget.remainingUsd
  const pct = Math.min(100, Math.max(0, budget.usedPct ?? 0))
  const width = remaining == null ? 0 : Math.max(3, pct)
  const description =
    remaining != null
      ? `${budget.label} : ${formatUsd(remaining)} restants${budget.limitUsd != null ? ` sur ${formatUsd(budget.limitUsd)}` : ''}.`
      : `${budget.label} indisponible.`

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${description} Ouvrir les paramètres.`}
      title={description}
      className="flex shrink-0 flex-col items-end gap-1 rounded-lg px-1.5 py-1 transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex items-baseline gap-1 font-mono leading-none">
        <span className="text-[10px] tracking-[0.12em] text-muted-foreground">USD</span>
        <span
          className={cn(
            'text-[13px] font-semibold tabular-nums',
            budget.exceeded ? 'text-destructive' : 'text-primary',
          )}
        >
          {remaining != null ? formatUsd(remaining) : '—'}
        </span>
      </span>
      <span aria-hidden="true" className="h-[3px] w-16 overflow-hidden rounded-full bg-border">
        <span
          className={cn('block h-full rounded-full', budget.exceeded ? 'bg-destructive' : 'bg-primary')}
          style={{ width: `${width}%` }}
        />
      </span>
    </button>
  )
}
