'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PanelLeft, Settings as SettingsIcon } from 'lucide-react'
import { BudgetIndicator } from '@/components/chat/budget-indicator'
import { Composer } from '@/components/chat/composer'
import { ConversationDrawer } from '@/components/chat/conversation-drawer'
import { MessageList } from '@/components/chat/message-list'
import { ModelPicker } from '@/components/chat/model-picker'
import { SettingsSheet } from '@/components/settings/settings-sheet'
import { summarizeBudget } from '@/lib/budget'
import { buildConversationTitle, newId } from '@/lib/format'
import type { ChatMessage, Conversation, XkiroSettings, XkiroUsage } from '@/lib/types'
import { availableModels, maskKey, streamCompletion } from '@/lib/xkiro'

interface ChatWorkspaceProps {
  settings: XkiroSettings
  usage: XkiroUsage | null
  usageRefreshing: boolean
  onRefreshUsage: () => void
  onSettingsChange: (settings: XkiroSettings) => void
  conversations: Conversation[]
  onConversationsChange: (conversations: Conversation[]) => void
}

export function ChatWorkspace({
  settings,
  usage,
  usageRefreshing,
  onRefreshUsage,
  onSettingsChange,
  conversations,
  onConversationsChange,
}: ChatWorkspaceProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [composerText, setComposerText] = useState('')
  const [streamingId, setStreamingId] = useState<string | null>(null)

  const conversationsRef = useRef(conversations)
  const settingsRef = useRef(settings)
  const streamingRef = useRef<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    conversationsRef.current = conversations
  }, [conversations])

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => () => abortRef.current?.abort(), [])

  const commitConversations = useCallback(
    (next: Conversation[]) => {
      conversationsRef.current = next
      onConversationsChange(next)
    },
    [onConversationsChange],
  )

  const patchConversation = useCallback(
    (id: string, patch: (conversation: Conversation) => Conversation) => {
      commitConversations(
        conversationsRef.current.map((conversation) => (conversation.id === id ? patch(conversation) : conversation)),
      )
    },
    [commitConversations],
  )

  const patchMessage = useCallback(
    (conversationId: string, messageId: string, updater: (message: ChatMessage) => ChatMessage) => {
      patchConversation(conversationId, (conversation) => ({
        ...conversation,
        updatedAt: Date.now(),
        messages: conversation.messages.map((message) => (message.id === messageId ? updater(message) : message)),
      }))
    },
    [patchConversation],
  )

  const appendDelta = useCallback(
    (conversationId: string, messageId: string, field: 'content' | 'reasoning', delta: string) => {
      patchMessage(conversationId, messageId, (message) => ({
        ...message,
        [field]: (message[field] ?? '') + delta,
      }))
    },
    [patchMessage],
  )

  const runCompletion = useCallback(
    async (
      conversationId: string,
      assistantId: string,
      modelId: string,
      history: { role: 'user' | 'assistant'; content: string }[],
    ) => {
      const controller = new AbortController()
      abortRef.current = controller
      streamingRef.current = assistantId
      setStreamingId(assistantId)

      try {
        await streamCompletion({
          key: settingsRef.current.apiKey,
          model: modelId,
          messages: history,
          signal: controller.signal,
          handlers: {
            onContent: (delta) => appendDelta(conversationId, assistantId, 'content', delta),
            onReasoning: (delta) => appendDelta(conversationId, assistantId, 'reasoning', delta),
            onError: (message) => patchMessage(conversationId, assistantId, (item) => ({ ...item, error: message })),
          },
        })
      } catch (error) {
        if (!controller.signal.aborted) {
          patchMessage(conversationId, assistantId, (item) => ({
            ...item,
            error: error instanceof Error ? error.message : 'Erreur inconnue.',
          }))
        }
      } finally {
        if (controller.signal.aborted) {
          patchMessage(conversationId, assistantId, (item) => ({ ...item, stopped: true }))
        }
        abortRef.current = null
        streamingRef.current = null
        setStreamingId(null)
        onRefreshUsage()
      }
    },
    [appendDelta, onRefreshUsage, patchMessage],
  )

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim()
      if (!text || streamingRef.current) return

      const now = Date.now()
      const current = activeId
        ? (conversationsRef.current.find((conversation) => conversation.id === activeId) ?? null)
        : null
      const modelId = current?.modelId ?? settingsRef.current.modelId
      const conversationId = current?.id ?? newId()

      const userMessage: ChatMessage = { id: newId(), role: 'user', content: text, createdAt: now }
      const assistantMessage: ChatMessage = {
        id: newId(),
        role: 'assistant',
        content: '',
        reasoning: '',
        modelId,
        createdAt: now,
      }

      const history = [...(current?.messages ?? []), userMessage]
        .filter((message) => message.content && !message.error)
        .map((message) => ({ role: message.role, content: message.content }))

      if (current) {
        patchConversation(conversationId, (conversation) => ({
          ...conversation,
          updatedAt: now,
          messages: [...conversation.messages, userMessage, assistantMessage],
        }))
      } else {
        const conversation: Conversation = {
          id: conversationId,
          title: buildConversationTitle(text),
          modelId,
          messages: [userMessage, assistantMessage],
          createdAt: now,
          updatedAt: now,
        }
        commitConversations([conversation, ...conversationsRef.current])
        setActiveId(conversationId)
      }

      setComposerText('')
      void runCompletion(conversationId, assistantMessage.id, modelId, history)
    },
    [activeId, commitConversations, patchConversation, runCompletion],
  )

  const retry = useCallback(
    (conversationId: string) => {
      if (streamingRef.current) return
      const conversation = conversationsRef.current.find((item) => item.id === conversationId)
      if (!conversation) return

      let index = -1
      for (let cursor = conversation.messages.length - 1; cursor >= 0; cursor -= 1) {
        if (conversation.messages[cursor].role === 'assistant') {
          index = cursor
          break
        }
      }
      if (index < 0) return

      const target = conversation.messages[index]
      const history = conversation.messages
        .slice(0, index)
        .filter((message) => message.content && !message.error)
        .map((message) => ({ role: message.role, content: message.content }))
      if (!history.length || history[history.length - 1].role !== 'user') return

      patchMessage(conversationId, target.id, (message) => ({
        ...message,
        content: '',
        reasoning: '',
        error: undefined,
        stopped: undefined,
        createdAt: Date.now(),
      }))
      void runCompletion(conversationId, target.id, conversation.modelId, history)
    },
    [patchMessage, runCompletion],
  )

  const stop = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const startNewDiscussion = useCallback(() => {
    if (streamingRef.current) return
    setActiveId(null)
    setComposerText('')
    setDrawerOpen(false)
  }, [])

  const selectConversation = useCallback((id: string) => {
    setActiveId(id)
    setDrawerOpen(false)
  }, [])

  const deleteConversation = useCallback(
    (id: string) => {
      const target = conversationsRef.current.find((conversation) => conversation.id === id)
      if (!target) return
      if (typeof window !== 'undefined' && !window.confirm(`Supprimer la discussion « ${target.title} » ?`)) return

      const streamingOnTarget =
        streamingRef.current !== null && target.messages.some((message) => message.id === streamingRef.current)
      if (streamingOnTarget) abortRef.current?.abort()

      commitConversations(conversationsRef.current.filter((conversation) => conversation.id !== id))
      if (activeId === id) setActiveId(null)
    },
    [activeId, commitConversations],
  )

  const clearAllConversations = useCallback(() => {
    abortRef.current?.abort()
    commitConversations([])
    setActiveId(null)
  }, [commitConversations])

  const selectModel = useCallback(
    (modelId: string) => {
      if (activeId) patchConversation(activeId, (conversation) => ({ ...conversation, modelId }))
      if (settings.modelId !== modelId) onSettingsChange({ ...settings, modelId })
    },
    [activeId, onSettingsChange, patchConversation, settings],
  )

  useEffect(() => {
    const scope = window as unknown as { __xkiroBack?: () => boolean }
    scope.__xkiroBack = () => {
      if (settingsOpen) {
        setSettingsOpen(false)
        return true
      }
      if (drawerOpen) {
        setDrawerOpen(false)
        return true
      }
      return false
    }
    return () => {
      delete scope.__xkiroBack
    }
  }, [drawerOpen, settingsOpen])

  const models = useMemo(() => {
    const usable = availableModels(settings.models)
    return usable.length ? usable : settings.models
  }, [settings.models])

  const active = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) ?? null,
    [activeId, conversations],
  )
  const budget = useMemo(() => summarizeBudget(usage), [usage])
  const planLabel = usage?.plan_name ?? (usage?.plan ? usage.plan : 'Pay-as-you-go')

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="z-20 shrink-0 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-1 px-2.5 sm:gap-1.5 sm:px-4">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Ouvrir les discussions"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PanelLeft className="size-[18px]" aria-hidden="true" />
          </button>

          <ModelPicker models={models} value={active?.modelId ?? settings.modelId} onChange={selectModel} />

          <div className="ml-auto flex shrink-0 items-center gap-0.5">
            <BudgetIndicator budget={budget} onOpen={() => setSettingsOpen(true)} />
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Ouvrir les paramètres"
              className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SettingsIcon className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col">
        <MessageList
          conversationId={active?.id ?? 'new'}
          messages={active?.messages ?? []}
          models={settings.models}
          streamingId={streamingId}
          onRetry={retry}
          onSuggestion={setComposerText}
        />
        <Composer
          value={composerText}
          onChange={setComposerText}
          onSend={() => send(composerText)}
          onStop={stop}
          streaming={Boolean(streamingId)}
        />
      </main>

      <ConversationDrawer
        open={drawerOpen}
        conversations={conversations}
        activeId={activeId}
        onClose={() => setDrawerOpen(false)}
        onNew={startNewDiscussion}
        onSelect={selectConversation}
        onDelete={deleteConversation}
        accountLabel={usage?.user?.name || usage?.user?.email || null}
        planLabel={planLabel}
        keyHint={maskKey(settings.apiKey)}
      />

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        usage={usage}
        refreshing={usageRefreshing}
        onRefresh={onRefreshUsage}
        onSettingsChange={onSettingsChange}
        onClearConversations={clearAllConversations}
      />
    </div>
  )
}
