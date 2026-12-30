'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, RotateCcw } from 'lucide-react'
import { Emblem } from '@/components/emblem'
import { Markdown } from '@/components/markdown'
import type { ChatMessage, XkiroModel } from '@/lib/types'
import { modelLabel } from '@/lib/xkiro'
import { cn } from '@/lib/utils'

const SUGGESTIONS = [
  {
    title: 'Expliquer simplement',
    prompt: 'Explique-moi un concept compliqué avec des mots simples.',
  },
  {
    title: 'Écrire un e-mail',
    prompt: 'Aide-moi à écrire un e-mail professionnel pour relancer un client sans le braquer.',
  },
  {
    title: 'Résumer un texte',
    prompt: 'Résume ce texte en cinq points clés : ',
  },
  {
    title: 'Débloquer un projet',
    prompt: 'Donne-moi trois idées de projet à réaliser ce week-end avec un petit budget.',
  },
]

interface MessageListProps {
  conversationId: string
  messages: ChatMessage[]
  models: XkiroModel[]
  streamingId: string | null
  onRetry: (conversationId: string) => void
  onSuggestion: (prompt: string) => void
}

export function MessageList({
  conversationId,
  messages,
  models,
  streamingId,
  onRetry,
  onSuggestion,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef(true)

  const last = messages[messages.length - 1]
  const lastLength = last ? last.content.length + (last.reasoning?.length ?? 0) + (last.error?.length ?? 0) : 0

  useEffect(() => {
    stickRef.current = true
    const element = scrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [conversationId])

  useEffect(() => {
    if (!stickRef.current) return
    const element = scrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [lastLength, messages.length])

  if (messages.length === 0) {
    return (
      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto flex h-full w-full max-w-2xl flex-col items-center justify-center gap-6 py-6 text-center">
          <Emblem className="size-12" />
          <div className="space-y-2">
            <h2 className="text-balance text-xl font-semibold tracking-tight sm:text-2xl">
              Que veux-tu demander&nbsp;?
            </h2>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
              Le modèle choisi répond ici. Tes discussions sont enregistrées sur cet appareil et rangées dans le menu
              des discussions.
            </p>
          </div>
          <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion.title}
                type="button"
                onClick={() => onSuggestion(suggestion.prompt)}
                className="rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="block text-sm font-medium">{suggestion.title}</span>
                <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">
                  {suggestion.prompt}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={scrollRef}
      onScroll={(event) => {
        const element = event.currentTarget
        stickRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
      }}
      className="scroll-slim min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-7">
        {messages.map((message) =>
          message.role === 'user' ? (
            <UserMessage key={message.id} message={message} />
          ) : (
            <AssistantMessage
              key={message.id}
              message={message}
              model={models.find((item) => item.id === message.modelId)}
              streaming={streamingId === message.id}
              onRetry={() => onRetry(conversationId)}
            />
          ),
        )}
      </div>
    </div>
  )
}

function UserMessage({ message }: { message: ChatMessage }) {
  return (
    <article className="flex justify-end">
      <div className="max-w-[86%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-secondary px-4 py-2.5 text-sm leading-relaxed text-secondary-foreground">
        {message.content}
      </div>
    </article>
  )
}

function AssistantMessage({
  message,
  model,
  streaming,
  onRetry,
}: {
  message: ChatMessage
  model?: XkiroModel
  streaming: boolean
  onRetry: () => void
}) {
  const waiting = streaming && !message.content && !message.reasoning && !message.error

  return (
    <article aria-busy={streaming} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Emblem className="size-4" />
        <span className="truncate font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          {modelLabel(model, message.modelId)}
        </span>
        {!streaming && message.content && !message.error ? <CopyButton text={message.content} /> : null}
      </div>

      {message.reasoning ? (
        <details className="rounded-xl border border-border bg-card/70 px-3 py-2">
          <summary className="cursor-pointer select-none font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            {streaming && !message.content ? 'Réflexion en cours…' : 'Réflexion'}
          </summary>
          <p className="scroll-slim mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
            {message.reasoning}
          </p>
        </details>
      ) : null}

      {waiting ? (
        <div role="status" aria-label="Le modèle rédige" className="flex items-center gap-1.5 py-1">
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse"
              style={{ animationDelay: `${index * 160}ms` }}
            />
          ))}
        </div>
      ) : null}

      {message.content ? <Markdown content={message.content} /> : null}

      {streaming && message.content ? (
        <span aria-hidden="true" className="block h-1.5 w-6 motion-safe:animate-pulse rounded-full bg-primary" />
      ) : null}

      {message.error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm leading-relaxed"
        >
          <span className="min-w-0 flex-1">{message.error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Réessayer
          </button>
        </div>
      ) : null}

      {message.stopped && !message.error ? (
        <p className="text-xs text-muted-foreground">Réponse interrompue.</p>
      ) : null}
    </article>
  )
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      try {
        document.execCommand('copy')
      } catch {
        // copie non supportée
      }
      document.body.removeChild(area)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={copied ? 'Réponse copiée' : 'Copier la réponse'}
      className={cn(
        'ml-auto grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      )}
    >
      {copied ? (
        <Check className="size-3.5 text-primary" aria-hidden="true" />
      ) : (
        <Copy className="size-3.5" aria-hidden="true" />
      )}
    </button>
  )
}
