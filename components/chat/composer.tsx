'use client'

import { useEffect, useRef } from 'react'
import { ArrowUp, Square } from 'lucide-react'

interface ComposerProps {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  onStop: () => void
  streaming: boolean
}

export function Composer({ value, onChange, onSend, onStop, streaming }: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const element = textareaRef.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 176)}px`
  }, [value])

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey) return
    // Entrée valide une composition CJK (isComposing, ou keyCode 229 sur Safari Desktop) : on n'envoie pas.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    if (!streaming && value.trim()) onSend()
  }

  return (
    <div className="shrink-0 border-t border-border bg-background/90 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-4">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!streaming && value.trim()) onSend()
        }}
        className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-2xl border border-border bg-card p-2 transition-colors focus-within:border-primary/50"
      >
        <label htmlFor="xkiro-composer" className="sr-only">
          Message à envoyer
        </label>
        <textarea
          id="xkiro-composer"
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Écris ton message…"
          className="scroll-slim max-h-44 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-relaxed placeholder:text-muted-foreground focus:outline-none"
        />
        {streaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Arrêter la réponse"
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-secondary text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Square className="size-3.5 fill-current" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!value.trim()}
            aria-label="Envoyer le message"
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-colors hover:bg-primary/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowUp className="size-4" aria-hidden="true" />
          </button>
        )}
      </form>
      <p className="mx-auto mt-2 hidden max-w-3xl text-center font-mono text-[10px] tracking-wide text-muted-foreground sm:block">
        Entrée pour envoyer · Maj+Entrée pour un retour à la ligne
      </p>
    </div>
  )
}
