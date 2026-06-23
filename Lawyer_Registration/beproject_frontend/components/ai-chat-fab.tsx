"use client"

import { useEffect, useRef, useState } from "react"
import { MessageCircle, X } from "lucide-react"

export type AiChatFabProps = {
  audienceLabel: string
}

type ChatMsg = {
  role: "user" | "assistant"
  content: string
  confidence?: number
}

function ragConfidenceBadgeClass(confidence: number): string {
  if (confidence >= 0.7) {
    return "bg-green-500/15 text-green-800 dark:text-green-300"
  }
  if (confidence >= 0.5) {
    return "bg-amber-500/15 text-amber-800 dark:text-amber-200"
  }
  return "bg-destructive/10 text-destructive"
}

export function AiChatFab({ audienceLabel }: AiChatFabProps) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState("")
  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    {
      role: "assistant",
      content: `Hi — I’m the legal assistant (${audienceLabel} view). Ask about Indian bare acts and legal concepts when the knowledge service is available.`,
    },
  ])
  const [sending, setSending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, sending, open])

  const send = async () => {
    const text = input.trim()
    if (!text || sending) return
    setInput("")
    setMessages((m) => [...m, { role: "user", content: text }])
    setSending(true)
    let assistantAccum = ""
    setMessages((m) => [...m, { role: "assistant", content: "" }])

    const patchAssistant = (content: string, confidence?: number) => {
      setMessages((m) => {
        const next = [...m]
        const last = next[next.length - 1]
        if (last?.role === "assistant") {
          last.content = content
          if (confidence !== undefined) {
            last.confidence = confidence
          }
        }
        return next
      })
    }

    try {
      const res = await fetch("/api/bare-acts-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      })

      const ct = res.headers.get("Content-Type") ?? ""

      if (!res.ok) {
        const errText = await res.text()
        patchAssistant(errText.slice(0, 800) || `Something went wrong (HTTP ${res.status}).`)
        setSending(false)
        return
      }

      if (ct.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ""
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const parts = buffer.split("\n")
          buffer = parts.pop() ?? ""
          for (const line of parts) {
            if (!line.startsWith("data: ")) continue
            try {
              const data = JSON.parse(line.slice(6)) as {
                type?: string
                content?: string
                score?: number
              }
              if (data.type === "confidence" && typeof data.score === "number") {
                patchAssistant(assistantAccum, data.score)
              } else if (data.type === "token" && data.content) {
                assistantAccum += data.content
                patchAssistant(assistantAccum)
              } else if (data.type === "error" && data.content) {
                assistantAccum += "\n\n" + data.content
                patchAssistant(assistantAccum)
              }
            } catch {
              /* ignore partial JSON */
            }
          }
        }
        if (buffer.startsWith("data: ")) {
          try {
            const data = JSON.parse(buffer.slice(6)) as {
              type?: string
              content?: string
              score?: number
            }
            if (data.type === "confidence" && typeof data.score === "number") {
              patchAssistant(assistantAccum, data.score)
            } else if (data.type === "token" && data.content) {
              assistantAccum += data.content
              patchAssistant(assistantAccum)
            }
          } catch {
            /* ignore */
          }
        }
      } else {
        const json = (await res.json()) as {
          response?: string
          error?: string
          confidence?: number
        }
        patchAssistant(
          json.response ?? json.error ?? "Unexpected response from bot.",
          json.confidence
        )
      }
    } catch (e) {
      patchAssistant(
        e instanceof Error ? e.message : "Could not reach the assistant. Try again in a moment."
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:bg-primary/90"
        aria-label="Open Bare Acts assistant"
      >
        <MessageCircle className="h-6 w-6" />
      </button>

      {open && (
        <div className="fixed bottom-24 right-6 z-50 flex h-[min(70vh,520px)] w-[min(100vw-2rem,400px)] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5 bg-muted/40">
            <div>
              <p className="text-sm font-semibold text-foreground">
                {audienceLabel} · Bare Acts assistant
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-sm">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[90%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">
                    {m.content || (sending && i === messages.length - 1 ? "…" : "")}
                  </p>
                  {m.role === "assistant" && m.confidence != null && (
                    <p className="mt-2 pt-2 border-t border-border/50">
                      <span
                        className={`inline-flex items-center text-[10px] px-1.5 py-0.5 rounded font-medium tabular-nums ${ragConfidenceBadgeClass(m.confidence)}`}
                        title="Average cosine similarity of retrieved Bare Acts chunks to your question"
                      >
                        Retrieval confidence: {(m.confidence * 100).toFixed(0)}%
                      </span>
                    </p>
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="border-t border-border p-2 flex gap-2 bg-background/95">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  void send()
                }
              }}
              placeholder="Ask about Indian Bare Acts…"
              className="flex-1 min-w-0 rounded-md border border-border bg-background px-2.5 py-2 text-xs"
              disabled={sending}
            />
            <button
              type="button"
              disabled={sending || !input.trim()}
              onClick={() => void send()}
              className="shrink-0 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </>
  )
}
