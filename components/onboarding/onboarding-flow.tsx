'use client'

import { useState, type ReactNode } from 'react'
import { ArrowLeft, Eye, EyeOff, ExternalLink, Gauge, KeyRound, ShieldCheck } from 'lucide-react'
import { Emblem } from '@/components/emblem'
import { DetectionReview } from '@/components/onboarding/detection-review'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import type { XkiroModel, XkiroSettings, XkiroUsage } from '@/lib/types'
import {
  XKIRO_CONSOLE_URL,
  XkiroError,
  describeKeyError,
  detectModels,
  fetchUsage,
  pickDefaultModel,
} from '@/lib/xkiro'
import { cn } from '@/lib/utils'

interface Detection {
  models: XkiroModel[]
  usage: XkiroUsage | null
}

export function OnboardingFlow({ onComplete }: { onComplete: (settings: XkiroSettings) => void }) {
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [authorized, setAuthorized] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [detection, setDetection] = useState<Detection | null>(null)
  const [selectedId, setSelectedId] = useState('')

  const trimmedKey = apiKey.trim()

  async function detect() {
    if (!trimmedKey || detecting) return
    setDetecting(true)
    setError(null)
    try {
      // /v1/models est public : c'est /v1/usage qui rejette une clé invalide (401).
      const [models, usage] = await Promise.all([detectModels(trimmedKey), fetchUsage(trimmedKey)])
      if (!models.length) throw new XkiroError(0, 'Aucun modèle de chat détecté pour cette clé.')
      setDetection({ models, usage })
      setSelectedId(pickDefaultModel(models)?.id ?? '')
      setStep(2)
    } catch (err) {
      setError(describeKeyError(err))
    } finally {
      setDetecting(false)
    }
  }

  function confirm() {
    if (!detection || !selectedId) return
    onComplete({
      apiKey: trimmedKey,
      modelId: selectedId,
      models: detection.models,
      detectedAt: Date.now(),
      lastUsage: detection.usage,
    })
  }

  return (
    <main className="bg-dots min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-3 pb-5">
          <div className="flex items-center gap-2.5">
            <Emblem className="size-7" />
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              xKiro Chat
            </span>
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">Étape {step + 1}/3</span>
        </div>

        <div className="mb-7 flex gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              className={cn(
                'h-0.5 flex-1 rounded-full transition-colors duration-300',
                index <= step ? 'bg-primary' : 'bg-border',
              )}
            />
          ))}
        </div>

        {step === 0 && (
          <section className="flex flex-1 flex-col motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300">
            <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              Autoriser la connexion à xKiro
            </h1>
            <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
              xKiro Chat se connecte à <span className="font-mono text-foreground">xkiro.com</span> avec ta propre
              clé API. L&apos;application détecte les modèles auxquels ta clé a droit et sa limite en USD, puis
              t&apos;ouvre le chat.
            </p>

            <ul className="mt-6 space-y-4">
              <Feature
                icon={<KeyRound />}
                title="Aucun mot de passe"
                text="Seule ta clé API (sk-xt-…) est demandée. Elle se crée dans la console xKiro."
              />
              <Feature
                icon={<Gauge />}
                title="Limite en USD suivie"
                text="Le plafond de la clé et la dépense sont lus sur api.xkiro.com et affichés en haut du chat."
              />
              <Feature
                icon={<ShieldCheck />}
                title="Stockée sur cet appareil"
                text="La clé et les discussions restent dans l'application et ne sont envoyées qu'à xKiro."
              />
            </ul>

            <label className="mt-7 flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card px-4 py-3.5 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
              <input
                type="checkbox"
                checked={authorized}
                onChange={(event) => setAuthorized(event.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />
              <span className="leading-relaxed">
                J&apos;autorise xKiro Chat à utiliser ma clé API pour appeler xKiro en mon nom.
              </span>
            </label>

            <a
              href={XKIRO_CONSOLE_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-4 inline-flex items-center gap-1.5 self-start text-sm text-primary underline-offset-4 hover:underline"
            >
              Créer une clé sur xkiro.com
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>

            <div className="mt-auto pt-10">
              <Button
                type="button"
                size="lg"
                disabled={!authorized}
                onClick={() => {
                  setError(null)
                  setStep(1)
                }}
                className="h-12 w-full text-base"
              >
                Continuer
              </Button>
            </div>
          </section>
        )}

        {step === 1 && (
          <form
            className="flex flex-1 flex-col motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300"
            onSubmit={(event) => {
              event.preventDefault()
              void detect()
            }}
          >
            <button
              type="button"
              onClick={() => {
                setError(null)
                setStep(0)
              }}
              className="mb-5 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Autorisation
            </button>

            <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              Colle ta clé API xKiro
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              La clé commence par <span className="font-mono text-foreground">sk-xt-</span> et se trouve dans la
              console xKiro, section API Keys.
            </p>

            <label htmlFor="xkiro-api-key" className="mt-7 block text-sm font-medium">
              Clé API
            </label>
            <div className="relative mt-2">
              <input
                id="xkiro-api-key"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(event) => {
                  setApiKey(event.target.value)
                  setError(null)
                }}
                placeholder="sk-xt-..."
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'xkiro-key-error' : 'xkiro-key-hint'}
                className="h-12 w-full rounded-xl border border-input bg-card pl-3.5 pr-12 font-mono text-sm placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-ring/40 aria-invalid:border-destructive/70"
              />
              <button
                type="button"
                onClick={() => setShowKey((value) => !value)}
                aria-label={showKey ? 'Masquer la clé' : 'Afficher la clé'}
                aria-pressed={showKey}
                className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                {showKey ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              </button>
            </div>

            {error ? (
              <p
                id="xkiro-key-error"
                role="alert"
                className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm leading-relaxed"
              >
                {error}
              </p>
            ) : (
              <p id="xkiro-key-hint" className="mt-2 text-xs leading-relaxed text-muted-foreground">
                La détection appelle <span className="font-mono">GET /v1/models</span> et{' '}
                <span className="font-mono">GET /v1/usage</span> : les modèles accessibles et la limite USD de la clé
                s&apos;affichent avant de continuer.
              </p>
            )}

            <div className="mt-auto pt-10">
              <Button
                type="submit"
                size="lg"
                disabled={trimmedKey.length < 8 || detecting}
                className="h-12 w-full text-base"
              >
                {detecting ? (
                  <>
                    <Spinner />
                    Détection des modèles et de la limite USD…
                  </>
                ) : (
                  <>
                    <Gauge aria-hidden="true" />
                    Détecter les modèles de la clé
                  </>
                )}
              </Button>
            </div>
          </form>
        )}

        {step === 2 && detection && (
          <DetectionReview
            models={detection.models}
            usage={detection.usage}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onConfirm={confirm}
            onBack={() => setStep(1)}
          />
        )}
      </div>
    </main>
  )
}

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary [&_svg]:size-4">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{text}</span>
      </span>
    </li>
  )
}
