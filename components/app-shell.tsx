'use client'

import { useCallback, useEffect, useState } from 'react'
import useSWR from 'swr'
import { ChatWorkspace } from '@/components/chat/workspace'
import { Emblem } from '@/components/emblem'
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow'
import { loadConversations, loadSettings, saveConversations, saveSettings } from '@/lib/storage'
import type { Conversation, XkiroSettings, XkiroUsage } from '@/lib/types'
import { fetchUsage } from '@/lib/xkiro'

export function AppShell() {
  const [hydrated, setHydrated] = useState(false)
  const [settings, setSettings] = useState<XkiroSettings | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])

  useEffect(() => {
    setSettings(loadSettings())
    setConversations(loadConversations())
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (hydrated && settings) saveSettings(settings)
  }, [hydrated, settings])

  useEffect(() => {
    if (!hydrated) return
    const timer = window.setTimeout(() => saveConversations(conversations), 200)
    return () => window.clearTimeout(timer)
  }, [hydrated, conversations])

  const {
    data: usage,
    mutate: mutateUsage,
    isValidating,
  } = useSWR<XkiroUsage>(
    settings?.apiKey ? ['usage', settings.apiKey] : null,
    ([, key]: [string, string]) => fetchUsage(key),
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
      refreshInterval: 0,
      onSuccess: (data) => setSettings((prev) => (prev ? { ...prev, lastUsage: data } : prev)),
    },
  )

  const refreshUsage = useCallback(() => {
    void mutateUsage()
  }, [mutateUsage])

  if (!hydrated) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground motion-safe:animate-pulse">
          <Emblem className="size-10" />
          <span className="font-mono text-[11px] uppercase tracking-[0.24em]">Chargement</span>
        </div>
      </main>
    )
  }

  if (!settings) {
    return <OnboardingFlow onComplete={setSettings} />
  }

  return (
    <ChatWorkspace
      settings={settings}
      usage={usage ?? settings.lastUsage ?? null}
      usageRefreshing={isValidating}
      onRefreshUsage={refreshUsage}
      onSettingsChange={setSettings}
      conversations={conversations}
      onConversationsChange={setConversations}
    />
  )
}
