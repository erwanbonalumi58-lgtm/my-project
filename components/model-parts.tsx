import type { AccessTier, XkiroModel } from '@/lib/types'
import { formatModelPrice } from '@/lib/xkiro'
import { cn } from '@/lib/utils'

export function TierBadge({ tier, className }: { tier?: AccessTier; className?: string }) {
  const label = tier === 'free' ? 'Gratuit' : tier === 'premium' ? 'Premium' : 'Payant'
  const tone =
    tier === 'free'
      ? 'border-primary/45 text-primary'
      : tier === 'premium'
        ? 'border-destructive/50 text-destructive'
        : 'border-border text-muted-foreground'
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-1.5 py-px font-mono text-[10px] uppercase tracking-wider',
        tone,
        className,
      )}
    >
      {label}
    </span>
  )
}

function reasonLabel(reason: string): string {
  switch (reason) {
    case 'plan_required':
      return 'formule requise'
    case 'insufficient_balance':
      return 'solde insuffisant'
    case 'plan_limit_reached':
      return 'limite du plan atteinte'
    case 'maintenance':
      return 'maintenance'
    default:
      return 'indisponible'
  }
}

export function ModelMeta({ model }: { model: XkiroModel }) {
  const locked = model.access?.available === false
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-muted-foreground">
      <span className={locked ? 'line-through' : undefined}>{formatModelPrice(model)}</span>
      {model.context_length ? (
        <>
          <span aria-hidden="true">·</span>
          <span>{Math.round(model.context_length / 1000)}k contexte</span>
        </>
      ) : null}
      {locked && model.access?.reason ? (
        <>
          <span aria-hidden="true">·</span>
          <span className="text-destructive">{reasonLabel(model.access.reason)}</span>
        </>
      ) : null}
    </span>
  )
}
