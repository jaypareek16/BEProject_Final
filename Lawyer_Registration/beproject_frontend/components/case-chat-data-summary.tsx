"use client"

import { useMemo } from "react"
import { CheckCircle2, Loader2 } from "lucide-react"

const REQUIRED_FIELDS = [
  "client_name",
  "advocate_name",
  "court_name",
  "case_number",
  "opponent_name",
  "case_year",
] as const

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

export function isExtractedDataComplete(data: Record<string, string>): boolean {
  return REQUIRED_FIELDS.every((field) => {
    const v = data[field]
    return v != null && String(v).trim() !== ""
  })
}

export function confidenceScoresFromApi(
  scores: { field: string; confidence: number }[] | undefined
): Record<string, number> {
  const map: Record<string, number> = {}
  if (!scores) return map
  for (const s of scores) {
    if (s.field && typeof s.confidence === "number") {
      map[s.field] = s.confidence
    }
  }
  return map
}

function confidenceBadgeClass(confidence: number): string {
  if (confidence >= 0.85) {
    return "bg-green-500/15 text-green-800 dark:text-green-300"
  }
  if (confidence >= 0.6) {
    return "bg-amber-500/15 text-amber-800 dark:text-amber-200"
  }
  return "bg-destructive/10 text-destructive"
}

type Props = {
  data: Record<string, string>
  /** Per-field extraction confidence (0–1) from Vedant NER. */
  confidenceScores?: Record<string, number>
  /** Fields pre-filled from lawyer registration — rendered read-only with a lock badge. */
  lockedFields?: Set<string>
  /** Called when the user edits a value (NER corrections before approve). */
  onFieldChange: (fieldKey: string, value: string) => void
  isOpen: boolean
  onToggle: () => void
  approvedAt: string | null
  onApprove: () => void
  approving: boolean
}

const LONG_TEXT_FIELDS = new Set([
  "client_address",
  "opponent_address",
  "case_description",
])

export function CaseChatDataSummary({
  data,
  confidenceScores = {},
  lockedFields = new Set(),
  onFieldChange,
  isOpen,
  onToggle,
  approvedAt,
  onApprove,
  approving,
}: Props) {
  const { completedRequired, totalRequired } = useMemo(() => {
    let c = 0
    for (const f of REQUIRED_FIELDS) {
      const v = data[f]
      if (v != null && String(v).trim() !== "") c += 1
    }
    return { completedRequired: c, totalRequired: REQUIRED_FIELDS.length }
  }, [data])

  const getFieldStatus = (field: string) => {
    const value = data[field]
    const hasValue = value != null && String(value).trim() !== ""
    const isRequired = REQUIRED_FIELDS.includes(field as (typeof REQUIRED_FIELDS)[number])
    return { hasValue, isRequired }
  }

  const complete = isExtractedDataComplete(data)

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-muted/40 transition-colors text-left"
      >
        <h2 className="text-base font-semibold text-foreground">Data summary</h2>
        <span className="text-muted-foreground text-sm">{isOpen ? "▼" : "▶"}</span>
      </button>

      {isOpen && (
        <div className="p-4 space-y-4">
          <div>
            <div className="flex justify-between text-xs mb-2 text-muted-foreground">
              <span>Required fields</span>
              <span className="font-semibold text-foreground">
                {completedRequired} / {totalRequired}
              </span>
            </div>
            <div className="w-full bg-muted rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all"
                style={{
                  width: `${totalRequired ? (completedRequired / totalRequired) * 100 : 0}%`,
                }}
              />
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground leading-snug">
            Values come from AI extraction — edit any field if something looks wrong, then
            approve. Confidence % reflects how well each value matches your chat text.
            Fields marked <span className="font-medium text-foreground">🔒</span> are filled
            from your lawyer&apos;s registration and cannot be changed.
          </p>

          <div className="space-y-3 max-h-[min(420px,50vh)] overflow-y-auto pr-1">
            {Object.keys(FIELD_LABELS).map((key) => {
              const { hasValue, isRequired } = getFieldStatus(key)
              const value = data[key] ?? ""
              const confidence = confidenceScores[key]
              const isLocked = lockedFields.has(key)
              const locked = !!approvedAt || isLocked
              const commonClass =
                "w-full text-xs rounded-md border bg-background px-2 py-1.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 disabled:opacity-70 disabled:cursor-not-allowed " +
                (isLocked
                  ? "border-primary/30 bg-primary/[0.03]"
                  : hasValue
                    ? "border-border"
                    : "border-amber-500/30 bg-amber-500/[0.03]")

              return (
                <div key={key}>
                  <div className="flex items-center gap-2 mb-1">
                    <label
                      htmlFor={`field-${key}`}
                      className="text-xs font-medium text-foreground"
                    >
                      {FIELD_LABELS[key] ?? key}
                    </label>
                    {isLocked && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                        🔒 From lawyer profile
                      </span>
                    )}
                    {!isLocked && isRequired && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded ${
                          hasValue
                            ? "bg-green-500/15 text-green-800 dark:text-green-300"
                            : "bg-destructive/10 text-destructive"
                        }`}
                      >
                        {hasValue ? "✓" : "Required"}
                      </span>
                    )}
                    {hasValue && confidence != null && !isLocked && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium tabular-nums ${confidenceBadgeClass(confidence)}`}
                        title="Extraction confidence"
                      >
                        {(confidence * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                  {LONG_TEXT_FIELDS.has(key) ? (
                    <textarea
                      id={`field-${key}`}
                      value={value}
                      onChange={(e) => onFieldChange(key, e.target.value)}
                      disabled={locked}
                      rows={key === "case_description" ? 3 : 2}
                      placeholder={
                        isRequired ? "Required — fill or correct" : "Optional"
                      }
                      className={commonClass + " resize-y min-h-[2.5rem]"}
                    />
                  ) : (
                    <input
                      id={`field-${key}`}
                      type="text"
                      value={value}
                      onChange={(e) => onFieldChange(key, e.target.value)}
                      disabled={locked}
                      placeholder={
                        key === "case_type"
                          ? "e.g. civil, criminal, appeal"
                          : isRequired
                            ? "Required — fill or correct"
                            : "Optional"
                      }
                      className={commonClass}
                    />
                  )}
                </div>
              )
            })}
          </div>

          {approvedAt ? (
            <p className="text-xs text-green-700 dark:text-green-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Approved · {new Date(approvedAt).toLocaleString()}
            </p>
          ) : (
            <button
              type="button"
              disabled={!complete || approving}
              onClick={onApprove}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground px-3 py-2.5 text-sm font-medium hover:opacity-95 disabled:opacity-50"
            >
              {approving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              Approve for lawyer
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function VedantTypingDots() {
  return (
    <div className="flex items-center gap-2 px-3 py-2">
      <div className="flex gap-1">
        <span
          className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: "150ms" }}
        />
        <span
          className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: "300ms" }}
        />
      </div>
      <span className="text-xs text-muted-foreground">Analyzing case text…</span>
    </div>
  )
}
