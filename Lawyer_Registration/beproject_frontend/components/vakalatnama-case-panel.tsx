"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CheckCircle2, FileText, Loader2, Sparkles } from "lucide-react"
import { confidenceScoresFromApi } from "@/components/case-chat-data-summary"

export type ChatLine = {
  id: number
  senderRole: string
  body: string
}

/** Matches vedant_project `temlet_filler/backend/src/types.ts` ExtractionResponse */
type VedantExtractionResponse = {
  extracted_data?: Record<string, unknown>
  missing_fields?: string[]
  confidence_scores?: { field: string; confidence: number; value: unknown }[]
  clarifying_questions?: string[]
  message?: string
}

function labelForKey(k: string): string {
  return k
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function flattenExtracted(ex: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {}
  Object.entries(ex).forEach(([k, v]) => {
    if (v === null || v === undefined) out[k] = ""
    else if (typeof v === "object") out[k] = JSON.stringify(v)
    else out[k] = String(v)
  })
  return out
}

export function VakalatnamaCasePanel({
  requestId,
  clientEmail,
  chatMessages,
}: {
  requestId: number
  clientEmail: string
  chatMessages: ChatLine[]
}) {
  const [extracting, setExtracting] = useState(false)
  const [saving, setSaving] = useState(false)
  /** Filled only from Vedant `extracted_data` (+ user edits). Keys = union of known Vedant fields. */
  const [fields, setFields] = useState<Record<string, string>>({})
  const [confidenceScores, setConfidenceScores] = useState<Record<string, number>>({})
  const [vedantMeta, setVedantMeta] = useState<{
    message?: string
    missing_fields?: string[]
    clarifying_questions?: string[]
  }>({})
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [approvedAt, setApprovedAt] = useState<string | null>(null)
  /** Avoid auto-extract before server says whether client already approved. */
  const [initialFetchDone, setInitialFetchDone] = useState(false)
  /** Last payload for Vedant /api/clarify */
  const [lastExtractedForClarify, setLastExtractedForClarify] = useState<
    Record<string, unknown>
  >({})
  const [clarifyNote, setClarifyNote] = useState("")

  const autoExtractAttempted = useRef(false)

  const buildChatText = useCallback(
    () => chatMessages.map((m) => `${m.senderRole}: ${m.body}`).join("\n\n"),
    [chatMessages]
  )

  const fieldKeysOrdered = useMemo(() => {
    const keys = new Set(Object.keys(fields))
    return Array.from(keys).sort((a, b) => a.localeCompare(b))
  }, [fields])

  const loadStatus = useCallback(async () => {
    if (!clientEmail.trim()) {
      setInitialFetchDone(true)
      return
    }
    try {
      const res = await fetch(
        `/api/vakalatnama/${requestId}?clientEmail=${encodeURIComponent(clientEmail.trim())}`,
        { cache: "no-store" }
      )
      const data = (await res.json()) as {
        approved?: boolean
        extractedData?: Record<string, unknown>
        clientApprovedAt?: string
      }
      if (data.approved && data.extractedData) {
        setFields(flattenExtracted(data.extractedData as Record<string, unknown>))
        setApprovedAt(data.clientApprovedAt ?? null)
        setLastExtractedForClarify(data.extractedData as Record<string, unknown>)
      } else {
        setApprovedAt(null)
      }
    } catch {
      /* ignore */
    } finally {
      setInitialFetchDone(true)
    }
  }, [requestId, clientEmail])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  useEffect(() => {
    autoExtractAttempted.current = false
    setInitialFetchDone(false)
  }, [requestId])

  const applyVedantResponse = useCallback((json: VedantExtractionResponse) => {
    const ex = json.extracted_data ?? {}
    setFields(flattenExtracted(ex as Record<string, unknown>))
    setLastExtractedForClarify(ex as Record<string, unknown>)
    if (json.confidence_scores) {
      setConfidenceScores(confidenceScoresFromApi(json.confidence_scores))
    }
    setVedantMeta({
      message: json.message,
      missing_fields: json.missing_fields,
      clarifying_questions: json.clarifying_questions,
    })
    setStatusMsg(json.message ?? null)
  }, [])

  const callVedantExtract = useCallback(async () => {
    const message = buildChatText().trim()
    if (message.length < 15) {
      setStatusMsg("Add more case detail in the chat above first.")
      return
    }
    setExtracting(true)
    setStatusMsg(null)
    try {
      const res = await fetch("/api/vedant/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      })
      const text = await res.text()
      if (!res.ok) {
        setStatusMsg(text.length < 500 ? text : "Vedant extract failed. Is the service on :3001?")
        return
      }
      const json = JSON.parse(text) as VedantExtractionResponse
      applyVedantResponse(json)
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Vedant extract failed")
    } finally {
      setExtracting(false)
    }
  }, [buildChatText, applyVedantResponse])

  /** Auto-run Vedant extract once when chat has enough text and nothing approved yet. */
  useEffect(() => {
    if (!initialFetchDone) return
    if (approvedAt) return
    if (autoExtractAttempted.current) return
    const t = buildChatText()
    if (t.length < 40) return
    autoExtractAttempted.current = true
    void callVedantExtract()
  }, [
    initialFetchDone,
    approvedAt,
    chatMessages,
    buildChatText,
    callVedantExtract,
  ])

  const callVedantClarify = useCallback(async () => {
    const user_message = clarifyNote.trim()
    if (!user_message) {
      setStatusMsg("Type a short follow-up for the AI (Vedant /api/clarify).")
      return
    }
    if (Object.keys(lastExtractedForClarify).length === 0) {
      setStatusMsg("Run extraction first.")
      return
    }
    setExtracting(true)
    setStatusMsg(null)
    try {
      const res = await fetch("/api/vedant/clarify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          previous_data: lastExtractedForClarify,
          user_message,
          conversation_history: [],
        }),
      })
      const text = await res.text()
      if (!res.ok) {
        setStatusMsg(text.length < 500 ? text : "Vedant clarify failed.")
        return
      }
      const json = JSON.parse(text) as VedantExtractionResponse
      applyVedantResponse(json)
      setClarifyNote("")
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Vedant clarify failed")
    } finally {
      setExtracting(false)
    }
  }, [clarifyNote, lastExtractedForClarify, applyVedantResponse])

  const approve = async () => {
    setSaving(true)
    setStatusMsg(null)
    try {
      const extractedData: Record<string, unknown> = {}
      Object.entries(fields).forEach(([k, v]) => {
        if (v.trim()) extractedData[k] = v.trim()
      })
      if (Object.keys(extractedData).length === 0) {
        setStatusMsg("No data to approve. Wait for Vedant extraction or fill fields.")
        setSaving(false)
        return
      }
      const res = await fetch("/api/vakalatnama/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId,
          clientEmail: clientEmail.trim(),
          extractedData,
        }),
      })
      const text = await res.text()
      if (!res.ok) {
        setStatusMsg(text.length < 400 ? text : "Could not save approval.")
        return
      }
      setStatusMsg("Approved. Your lawyer can download the Vakalatnama from their active cases.")
      setApprovedAt(new Date().toISOString())
      await loadStatus()
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const setField = (key: string, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }))
    if (value.trim()) {
      setConfidenceScores((prev) => ({ ...prev, [key]: 1 }))
    }
  }

  return (
    <div className="border-t border-border bg-muted/20 px-3 py-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <FileText className="w-4 h-4 text-primary shrink-0" />
        <span className="text-sm font-semibold text-foreground">
          Vakalatnama (Vedant NER + PDF)
        </span>
        {approvedAt && (
          <span className="inline-flex items-center gap-1 text-xs text-green-700 dark:text-green-400 bg-green-500/10 px-2 py-0.5 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Approved · {new Date(approvedAt).toLocaleString()}
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">
        Fields are filled from the Vedant backend (
        <code className="text-[10px]">/api/extract</code>, Mistral). Edit anything
        before approving. PDF generation uses{" "}
        <code className="text-[10px]">/api/generate-pdf</code> on the same service.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void callVedantExtract()}
          disabled={extracting}
          className="inline-flex items-center gap-2 rounded-xl bg-secondary text-secondary-foreground px-3 py-2 text-xs font-medium hover:opacity-90 disabled:opacity-50"
        >
          {extracting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Re-run Vedant extract
        </button>
      </div>

      {vedantMeta.message && (
        <p className="text-xs text-foreground/90 bg-muted/50 rounded-lg px-3 py-2 border border-border">
          {vedantMeta.message}
        </p>
      )}
      {vedantMeta.missing_fields && vedantMeta.missing_fields.length > 0 && (
        <p className="text-[11px] text-amber-800 dark:text-amber-200">
          Missing (per Vedant): {vedantMeta.missing_fields.join(", ")}
        </p>
      )}
      {vedantMeta.clarifying_questions && vedantMeta.clarifying_questions.length > 0 && (
        <ul className="text-[11px] text-muted-foreground list-disc pl-4 space-y-0.5">
          {vedantMeta.clarifying_questions.slice(0, 5).map((q, i) => (
            <li key={i}>{q}</li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <label className="text-[11px] text-muted-foreground">Follow-up for Vedant clarify API</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={clarifyNote}
            onChange={(e) => setClarifyNote(e.target.value)}
            placeholder="e.g. Case number is 99/2024 and court is District Court Nashik"
            className="flex-1 rounded-lg border border-border bg-card px-2 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={extracting}
            onClick={() => void callVedantClarify()}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
          >
            Send to /api/clarify
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
        {fieldKeysOrdered.map((key) => (
          <label key={key} className="flex flex-col gap-0.5 text-[11px]">
            <span className="text-muted-foreground flex items-center gap-1.5">
              {labelForKey(key)}
              {fields[key]?.trim() && confidenceScores[key] != null && (
                <span
                  className={`text-[10px] px-1 py-0.5 rounded tabular-nums ${
                    confidenceScores[key] >= 0.85
                      ? "bg-green-500/15 text-green-800 dark:text-green-300"
                      : confidenceScores[key] >= 0.6
                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-200"
                        : "bg-destructive/10 text-destructive"
                  }`}
                >
                  {(confidenceScores[key] * 100).toFixed(0)}%
                </span>
              )}
            </span>
            <input
              value={fields[key] ?? ""}
              onChange={(e) => setField(key, e.target.value)}
              className="rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <button
          type="button"
          onClick={() => void approve()}
          disabled={saving || !!approvedAt}
          className="inline-flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:opacity-95 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          Approve for lawyer
        </button>
        {approvedAt && (
          <span className="text-xs text-muted-foreground">
            Update fields and re-approve if the portal allows a new version later.
          </span>
        )}
      </div>

      {statusMsg && (
        <p className="text-xs text-muted-foreground border border-dashed border-border rounded-lg px-3 py-2">
          {statusMsg}
        </p>
      )}
    </div>
  )
}
