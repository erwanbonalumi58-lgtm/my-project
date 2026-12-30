import { cn } from '@/lib/utils'

/** Signature de l'app : une bulle de chat qui contient une jauge de budget. */
export function Emblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('size-8 shrink-0', className)} fill="none">
      <path
        d="M7 5h18a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9.5L10 27v-5H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Z"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="10" y="11" width="3.2" height="5" rx="1" fill="var(--primary)" />
      <rect x="14.4" y="11" width="3.2" height="5" rx="1" fill="var(--primary)" />
      <rect x="18.8" y="11" width="3.2" height="5" rx="1" fill="var(--primary)" fillOpacity="0.35" />
    </svg>
  )
}
