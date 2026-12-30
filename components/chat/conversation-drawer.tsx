'use client'

import { useEffect } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatRelativeTime } from '@/lib/format'
import type { Conversation } from '@/lib/types'
import { cn } from '@/lib/utils'

interface ConversationDrawerProps {
  open: boolean
  conversations: Conversation[]
  activeId: string | null
  onClose: () => void
  onNew: () => void
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  accountLabel: string | null
  planLabel: string
  keyHint: string
}

export function ConversationDrawer({
  open,
  conversations,
  activeId,
  onClose,
  onNew,
  onSelect,
  onDelete,
  accountLabel,
  planLabel,
  keyHint,
}: ConversationDrawerProps) {
  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-40">
      <button
        type="button"
        aria-label="Fermer le menu des discussions"
        onClick={onClose}
        className="absolute inset-0 bg-background/70 backdrop-blur-[2px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Discussions"
        className="absolute inset-y-0 left-0 flex w-80 max-w-[86vw] flex-col border-r border-border bg-card shadow-xl motion-safe:animate-in motion-safe:slide-in-from-left motion-safe:duration-200"
      >
        <div className="flex items-center justify-between px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Discussions</span>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Fermer les discussions"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-3 pb-3">
          <Button type="button" size="lg" onClick={onNew} className="w-full">
            <Plus aria-hidden="true" />
            Nouvelle discussion
          </Button>
        </div>

        <nav aria-label="Historique des discussions" className="scroll-slim min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {conversations.length === 0 ? (
            <p className="px-2 py-8 text-center text-xs leading-relaxed text-muted-foreground">
              Aucune discussion pour l&apos;instant. Elle apparaîtra ici dès ton premier message.
            </p>
          ) : (
            conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={cn(
                  'group flex items-center gap-1 rounded-lg transition-colors',
                  conversation.id === activeId ? 'bg-secondary' : 'hover:bg-secondary/50',
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelect(conversation.id)}
                  aria-current={conversation.id === activeId ? 'true' : undefined}
                  className="min-w-0 flex-1 rounded-lg px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="block truncate text-sm">{conversation.title}</span>
                  <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                    {formatRelativeTime(conversation.updatedAt)} ·{' '}
                    {conversation.messages.filter((message) => message.role === 'user').length} msg
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(conversation.id)}
                  aria-label={`Supprimer la discussion « ${conversation.title} »`}
                  className="mr-1.5 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            ))
          )}
        </nav>

        <div className="border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <p className="truncate text-xs text-foreground">{accountLabel ?? 'Compte xKiro'}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[10px] text-muted-foreground">
            <span>{planLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{keyHint}</span>
          </p>
        </div>
      </aside>
    </div>
  )
}
