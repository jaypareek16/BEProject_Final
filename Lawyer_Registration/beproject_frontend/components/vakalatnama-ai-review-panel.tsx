"use client"

import { Loader2, AlertCircle, CheckCircle2, MessageSquare, Bot } from "lucide-react"

export type FieldReview = {
  field: string
  value: string
  confidence: number
  note: string
  needs_attention: boolean
}

export type ReviewResult = {
  field_reviews: FieldReview[]
  overall_confidence: number
  summary: string
  fields_needing_attention: string[]
}

const FIELD_LABELS: Record<string, string> = {
  client_name: "Client Name",
  client_age: "Client Age",
  client_occupation: "Client Occupation",
  client_address: "Client Address",
  advocate_name: "Advocate Name",
  advocate_registration_number: "Advocate Registration No.",
  advocate_contact: "Advocate Contact",
  court_name: "Court Name",
  case_number: "Case Number",
  case_year: "Case Year",
  jurisdiction: "Jurisdiction",
  opponent_name: "Opponent Name",
  opponent_address: "Opponent Address",
  opponent_occupation: "Opponent Occupation",
  case_type: "Case Type",
  agreed_fee: "Agreed Fee",
  case_description: "Case Description",
}

function confidenceBadgeClass(confidence: number): string {
  if (confidence >= 0.85) return "bg-green-500/15 text-green-800 dark:text-green-300"
  if (confidence >= 0.6) return "bg-amber-500/15 text-amber-800 dark:text-amber-200"
  return "bg-destructive/10 text-destructive"
}

function overallBadgeClass(confidence: number): string {
  if (confidence >= 0.85) return "text-green-700 dark:text-green-400"
  if (confidence >= 0.6) return "text-amber-700 dark:text-amber-300"
  return "text-destructive"
}

type Props = {
  fieldReviews: FieldReview[]
  summary: string
  overallConfidence: number
  loading: boolean
  error?: string | null
  onNotifyClient: () => void
  notifying: boolean
  fieldsNeedingAttention: string[]
}

export function VakalatnamaAiReviewPanel({
  fieldReviews,
  summary,
  overallConfidence,
  loading,
  error,
  onNotifyClient,
  notifying,
  fieldsNeedingAttention,
}: Props) {
  if (loading) {
    return (
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 space-y-3">
        <div className="flex items-center gap-2 text-primary">
          <Bot className="w-4 h-4 shrink-0" />
          <span className="text-sm font-semibold">AI Review</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          Analysing extracted fields against case chat…
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 space-y-2">
        <div className="flex items-center gap-2 text-destructive">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="text-sm font-semibold">AI Review failed</span>
        </div>
        <p className="text-xs text-muted-foreground leading-snug">{error}</p>
      </div>
    )
  }

  if (fieldReviews.length === 0) return null

  const notifyMessage = [
    "AI review of your Vakalatnama details found fields that may need correction:",
    ...fieldsNeedingAttention.map((f) => {
      const review = fieldReviews.find((r) => r.field === f)
      const label = FIELD_LABELS[f] ?? f
      return `• ${label}${review?.note ? ` — ${review.note}` : ""}`
    }),
    "",
    "Please update these in your Data summary and re-approve.",
  ].join("\n")

  return (
    <div className="rounded-xl border border-primary/20 bg-card p-5 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 shrink-0 text-primary" />
          <span className="text-sm font-semibold text-foreground">AI Review</span>
          <span
            className={`text-xs font-semibold tabular-nums ${overallBadgeClass(overallConfidence)}`}
          >
            {(overallConfidence * 100).toFixed(0)}% overall
          </span>
        </div>
        {fieldsNeedingAttention.length > 0 && (
          <button
            type="button"
            disabled={notifying}
            onClick={onNotifyClient}
            title={`Sends a pre-filled message to the client about: ${fieldsNeedingAttention.join(", ")}`}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 text-white px-3 py-1.5 text-xs font-medium hover:bg-amber-700 disabled:opacity-50"
          >
            {notifying ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MessageSquare className="w-3.5 h-3.5" />
            )}
            Notify client
          </button>
        )}
      </div>

      {/* Summary */}
      <p className="text-xs text-muted-foreground leading-snug">{summary}</p>

      {/* Notify preview */}
      {fieldsNeedingAttention.length > 0 && (
        <div className="rounded-lg border border-amber-400/30 bg-amber-50 dark:bg-amber-950/20 p-3 text-xs text-amber-800 dark:text-amber-200">
          <p className="font-medium mb-1 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {fieldsNeedingAttention.length} field{fieldsNeedingAttention.length > 1 ? "s" : ""}{" "}
            need attention
          </p>
          <p className="text-[11px] text-muted-foreground">
            &ldquo;Notify client&rdquo; will post the message below to your case chat.
          </p>
          <pre className="mt-2 whitespace-pre-wrap break-words text-[11px] font-mono bg-background/60 rounded p-2 leading-relaxed">
            {notifyMessage}
          </pre>
        </div>
      )}

      {/* Field rows */}
      <div className="space-y-2 max-h-[min(400px,50vh)] overflow-y-auto pr-1">
        {fieldReviews.map((review) => (
          <div
            key={review.field}
            className={`rounded-lg border px-3 py-2.5 text-xs ${
              review.needs_attention
                ? "border-amber-400/40 bg-amber-50/50 dark:bg-amber-950/10"
                : "border-border bg-background/60"
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-foreground truncate max-w-[140px]">
                {FIELD_LABELS[review.field] ?? review.field}
              </span>
              <span
                className={`ml-auto shrink-0 text-[10px] px-1.5 py-0.5 rounded font-medium tabular-nums ${confidenceBadgeClass(review.confidence)}`}
              >
                {(review.confidence * 100).toFixed(0)}%
              </span>
              {review.needs_attention ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-green-600 dark:text-green-400" />
              )}
            </div>
            <p className="text-muted-foreground truncate" title={review.value}>
              {review.value}
            </p>
            {review.note && (
              <p
                className={`mt-0.5 text-[11px] leading-snug ${
                  review.needs_attention ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"
                }`}
              >
                {review.note}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
