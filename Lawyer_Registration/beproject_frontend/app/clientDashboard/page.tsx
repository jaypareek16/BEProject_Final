"use client"

import { motion, AnimatePresence } from "framer-motion"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  ArrowLeft,
  ChevronDown,
  Loader2,
  LogOut,
  Lock,
  MapPin,
  MessageCircle,
  Scale,
  Search,
  Send,
  User,
  X,
} from "lucide-react"
import Link from "next/link"
import {
  CaseChatDataSummary,
  confidenceScoresFromApi,
  isExtractedDataComplete,
  VedantTypingDots,
} from "@/components/case-chat-data-summary"
import { AiChatFab } from "@/components/ai-chat-fab"

const API_BASE = "http://localhost:8081"

/** Keys aligned with `temlet_filler-new_branch` Python `ExtractedData` (clarify `previous_data`). */
const VEDANT_DATA_KEYS = [
  "client_name",
  "client_age",
  "client_occupation",
  "client_address",
  "advocate_name",
  "advocate_registration_number",
  "advocate_contact",
  "court_name",
  "case_number",
  "case_year",
  "jurisdiction",
  "opponent_name",
  "opponent_address",
  "opponent_occupation",
  "case_type",
  "agreed_fee",
  "case_description",
] as const

function mergeExtractedFromApi(
  prev: Record<string, string>,
  raw: Record<string, unknown> | undefined,
  locked: Set<string> = new Set()
): Record<string, string> {
  if (!raw) return prev
  const next = { ...prev }
  for (const [k, v] of Object.entries(raw)) {
    // Never let NER extraction overwrite fields locked from lawyer registration
    if (locked.has(k)) continue
    if (v === null || v === undefined) next[k] = ""
    else if (typeof v === "object") next[k] = JSON.stringify(v)
    else next[k] = String(v)
  }
  return next
}

function toClarifyPreviousData(data: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of VEDANT_DATA_KEYS) {
    if (k === "case_type") {
      const v = data.case_type?.trim()
      out[k] =
        v && (v === "civil" || v === "criminal" || v === "appeal") ? v : null
    } else {
      out[k] = data[k] ?? ""
    }
  }
  return out
}

export type LawyerSummary = {
  lawyer_id: number
  fullName: string
  email: string
  mobile: string
  district: string
  taluka: string
  barCouncil: string
  enrollmentNo: string
  lawyerType: string | null
}

const PRACTICE_LABEL: Record<string, string> = {
  CRIMINAL: "Criminal",
  CIVIL: "Civil",
  CORPORATE: "Corporate",
  FAMILY: "Family",
  PROPERTY: "Property",
  LABOUR: "Labour",
  TAX: "Tax",
  CONSTITUTIONAL: "Constitutional",
  OTHER: "Other",
}

function formatPractice(t: string | null | undefined) {
  if (!t) return "Not specified"
  return PRACTICE_LABEL[t] ?? t.replace(/_/g, " ")
}

type ClientAcceptedSummary = {
  requestId: number
  lawyerId: number
  lawyerFullName: string
  lawyerEnrollmentNo: string | null
  lawyerMobile: string | null
  lawyerBarCouncil: string | null
  initialMessage: string | null
  requestCreatedAt: string
}

type CaseChatMessage = {
  id: number
  requestId: number
  senderRole: "CLIENT" | "LAWYER"
  body: string
  createdAt: string
}

export default function ClientDashboard() {
  const router = useRouter()
  const profileRef = useRef<HTMLDivElement>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [clientSession, setClientSession] = useState({
    email: "",
    fullName: "",
    city: "",
    state: "",
  })
  const [lawyers, setLawyers] = useState<LawyerSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState("")
  const [type, setType] = useState<string>("")
  /** SAME = district/taluka match profile city; OTHER = exclude that match; ALL = no location filter */
  const [locationFilter, setLocationFilter] = useState<"SAME" | "OTHER" | "ALL">("SAME")
  const [practiceTypes, setPracticeTypes] = useState<string[]>([])

  const [modalLawyer, setModalLawyer] = useState<LawyerSummary | null>(null)
  const [requestForm, setRequestForm] = useState({
    clientName: "",
    clientEmail: "",
    clientPhone: "",
    message: "",
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitMessage, setSubmitMessage] = useState<string | null>(null)

  const [acceptedForClient, setAcceptedForClient] = useState<ClientAcceptedSummary[]>([])
  const [acceptedLoading, setAcceptedLoading] = useState(false)
  const [acceptedFetchError, setAcceptedFetchError] = useState<string | null>(null)
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null)
  const [chatMessages, setChatMessages] = useState<CaseChatMessage[]>([])
  const [chatLoading, setChatLoading] = useState(false)
  const [chatInput, setChatInput] = useState("")
  const [chatSending, setChatSending] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)
  /** Vedant / python-pdf-service extraction (same API contract as temlet_filler-new_branch). */
  const [extractedData, setExtractedData] = useState<Record<string, string>>({})
  const extractedRef = useRef<Record<string, string>>({})
  const [confidenceScores, setConfidenceScores] = useState<Record<string, number>>({})
  /** Advocate fields pre-filled from lawyer registration — never editable by client. */
  const [lockedFields, setLockedFields] = useState<Set<string>>(new Set())
  const [vedantLoading, setVedantLoading] = useState(false)
  const [vedantError, setVedantError] = useState<string | null>(null)
  const [summaryOpen, setSummaryOpen] = useState(true)
  const [vakApprovedAt, setVakApprovedAt] = useState<string | null>(null)
  const [vakApproving, setVakApproving] = useState(false)

  const loadPracticeTypes = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/Lawyers/practice-types`)
      if (!res.ok) throw new Error("Failed to load practice types")
      const data = (await res.json()) as string[]
      setPracticeTypes(data)
    } catch {
      setPracticeTypes([
        "CRIMINAL",
        "CIVIL",
        "CORPORATE",
        "FAMILY",
        "PROPERTY",
        "LABOUR",
        "TAX",
        "CONSTITUTIONAL",
        "OTHER",
      ])
    }
  }, [])

  const fetchLawyers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (q.trim()) params.set("q", q.trim())
      if (type) params.set("type", type)
      const city = clientSession.city.trim()
      const hasCity = Boolean(city)
      if (hasCity) {
        params.set("city", city)
        params.set("cityScope", locationFilter)
      } else {
        params.set("cityScope", "ALL")
      }
      const url = `${API_BASE}/Lawyers/search?${params.toString()}`
      const res = await fetch(url)
      if (!res.ok) {
        const text = await res.text()
        throw new Error(text || "Failed to load lawyers")
      }
      const data = (await res.json()) as LawyerSummary[]
      setLawyers(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load lawyers.")
      setLawyers([])
    } finally {
      setLoading(false)
    }
  }, [q, type, clientSession.city, locationFilter])

  useEffect(() => {
    loadPracticeTypes()
  }, [loadPracticeTypes])

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("clientAuth")
      if (raw) {
        const a = JSON.parse(raw) as {
          email?: string
          fullName?: string
          city?: string
          state?: string
        }
        setClientSession({
          email: (a.email ?? "").trim(),
          fullName: (a.fullName ?? "").trim(),
          city: (a.city ?? "").trim(),
          state: (a.state ?? "").trim(),
        })
      }
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    const handle = setTimeout(() => {
      fetchLawyers()
    }, 320)
    return () => clearTimeout(handle)
  }, [fetchLawyers])

  const fetchAcceptedForClient = useCallback(async () => {
    const email = clientSession.email.trim()
    if (!email) {
      setAcceptedForClient([])
      setAcceptedFetchError(null)
      return
    }
    setAcceptedLoading(true)
    setAcceptedFetchError(null)
    try {
      const res = await fetch(
        `/api/client-accepted-requests?clientEmail=${encodeURIComponent(email)}`,
        { cache: "no-store" }
      )
      const text = await res.text()
      if (!res.ok) {
        setAcceptedForClient([])
        setAcceptedFetchError(
          text.length && text.length < 400
            ? text
            : `Could not load accepted cases (HTTP ${res.status}). Is the backend running on port 8081?`
        )
        return
      }
      const data = JSON.parse(text) as ClientAcceptedSummary[]
      if (!Array.isArray(data)) {
        setAcceptedForClient([])
        setAcceptedFetchError("Unexpected response from server.")
        return
      }
      setAcceptedForClient(data)
    } catch {
      setAcceptedForClient([])
      setAcceptedFetchError("Network error while loading accepted cases.")
    } finally {
      setAcceptedLoading(false)
    }
  }, [clientSession.email])

  useEffect(() => {
    void fetchAcceptedForClient()
  }, [fetchAcceptedForClient])

  useEffect(() => {
    extractedRef.current = extractedData
  }, [extractedData])

  const loadChat = useCallback(
    async (requestId: number): Promise<CaseChatMessage[]> => {
      const email = clientSession.email.trim()
      if (!email) return []
      setChatLoading(true)
      try {
        const res = await fetch(
          `/api/case-chat/${requestId}?clientEmail=${encodeURIComponent(email)}`,
          { cache: "no-store" }
        )
        const text = await res.text()
        if (!res.ok) {
          setChatMessages([])
          return []
        }
        const data = JSON.parse(text) as CaseChatMessage[]
        const arr = Array.isArray(data) ? data : []
        setChatMessages(arr)
        return arr
      } catch {
        setChatMessages([])
        return []
      } finally {
        setChatLoading(false)
      }
    },
    [clientSession.email]
  )

  const loadVakalatnamaStatus = useCallback(
    async (requestId: number) => {
      const email = clientSession.email.trim()
      if (!email) return
      try {
        const res = await fetch(
          `/api/vakalatnama/${requestId}?clientEmail=${encodeURIComponent(email)}`,
          { cache: "no-store" }
        )
        const raw = (await res.json()) as {
          approved?: boolean
          extractedData?: Record<string, unknown>
          clientApprovedAt?: string
        }
        if (raw.approved && raw.extractedData) {
          setExtractedData((prev) => mergeExtractedFromApi(prev, raw.extractedData))
          setVakApprovedAt(raw.clientApprovedAt ?? null)
        } else {
          setVakApprovedAt(null)
        }
      } catch {
        /* ignore */
      }
    },
    [clientSession.email]
  )

  useEffect(() => {
    if (selectedRequestId != null) {
      // Pre-fill advocate fields from lawyer registration data — locked so client can't edit
      const accepted = acceptedForClient.find((a) => a.requestId === selectedRequestId)
      const lawyerFields: Record<string, string> = {}
      const locked = new Set<string>()
      if (accepted) {
        if (accepted.lawyerFullName) {
          lawyerFields["advocate_name"] = accepted.lawyerFullName
          locked.add("advocate_name")
        }
        if (accepted.lawyerEnrollmentNo) {
          lawyerFields["advocate_registration_number"] = accepted.lawyerEnrollmentNo
          locked.add("advocate_registration_number")
        }
        if (accepted.lawyerMobile) {
          lawyerFields["advocate_contact"] = accepted.lawyerMobile
          locked.add("advocate_contact")
        }
      }
      setLockedFields(locked)
      setExtractedData(lawyerFields)
      setConfidenceScores({})
      setVedantError(null)
      setVakApprovedAt(null)
      void loadChat(selectedRequestId)
      void loadVakalatnamaStatus(selectedRequestId)
    } else {
      setChatMessages([])
      setLockedFields(new Set())
      setExtractedData({})
      setConfidenceScores({})
      setVakApprovedAt(null)
    }
  }, [selectedRequestId, loadChat, loadVakalatnamaStatus, acceptedForClient])

  useEffect(() => {
    if (acceptedForClient.length === 0) {
      setSelectedRequestId(null)
      return
    }
    setSelectedRequestId((prev) => {
      if (prev != null && acceptedForClient.some((a) => a.requestId === prev)) {
        return prev
      }
      return acceptedForClient[0]?.requestId ?? null
    })
  }, [acceptedForClient])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [chatMessages, chatLoading, vedantLoading])

  const onSearchChange = (value: string) => {
    setQ(value)
  }

  const openRequest = (lawyer: LawyerSummary) => {
    setSubmitMessage(null)
    let name = ""
    let email = ""
    try {
      const raw = sessionStorage.getItem("clientAuth")
      if (raw) {
        const a = JSON.parse(raw) as { fullName?: string; email?: string }
        name = a.fullName?.trim() ?? ""
        email = a.email?.trim() ?? ""
      }
    } catch {
      /* ignore */
    }
    setRequestForm({
      clientName: name,
      clientEmail: email,
      clientPhone: "",
      message: "",
    })
    setModalLawyer(lawyer)
  }

  const submitRequest = async () => {
    if (!modalLawyer) return
    setSubmitting(true)
    setSubmitMessage(null)
    try {
      const accountEmail = clientSession.email.trim()
      const res = await fetch("/api/lawyers-client-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lawyerId: modalLawyer.lawyer_id,
          clientName: requestForm.clientName,
          /** Must match logged-in client so accepted cases appear under this account. */
          clientEmail: accountEmail || requestForm.clientEmail.trim(),
          clientPhone: requestForm.clientPhone || undefined,
          message: requestForm.message || undefined,
        }),
      })
      const body = await res.text()
      if (!res.ok) throw new Error(body || "Request failed")
      setSubmitMessage("Your request was sent. The lawyer will be notified.")
      void fetchAcceptedForClient()
      setTimeout(() => {
        setModalLawyer(null)
      }, 1200)
    } catch (e) {
      setSubmitMessage(e instanceof Error ? e.message : "Something went wrong.")
    } finally {
      setSubmitting(false)
    }
  }

  const clientLocationLabel =
    [clientSession.city, clientSession.state].filter(Boolean).join(", ") || "—"

  const handleLogout = () => {
    sessionStorage.removeItem("clientAuth")
    setProfileOpen(false)
    router.push("/")
  }

  const runVedantAfterSend = useCallback(
    async (msgs: CaseChatMessage[], lastClientMessage: string) => {
      if (vakApprovedAt) return
      const hasAny = Object.values(extractedRef.current).some(
        (v) => v && String(v).trim() !== ""
      )
      setVedantLoading(true)
      setVedantError(null)
      try {
        if (!hasAny) {
          // Use only the last CLIENT message for initial extraction — sending the
          // full chat transcript causes the LLM to bleed values from earlier turns.
          const res = await fetch("/api/vedant/extract", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: lastClientMessage }),
          })
          const text = await res.text()
          let json: {
            extracted_data?: Record<string, unknown>
            confidence_scores?: { field: string; confidence: number }[]
            message?: string
          }
          try {
            json = text ? (JSON.parse(text) as typeof json) : {}
          } catch {
            throw new Error(text.slice(0, 200))
          }
          if (!res.ok) {
            throw new Error(json.message ?? text.slice(0, 200))
          }
          if (json.extracted_data) {
            setExtractedData((prev) => mergeExtractedFromApi(prev, json.extracted_data, lockedFields))
          }
          if (json.confidence_scores) {
            setConfidenceScores(confidenceScoresFromApi(json.confidence_scores))
          }
        } else {
          const prevPayload = toClarifyPreviousData(extractedRef.current)
          // Only send recent messages as history — sending all messages risks
          // bleeding extracted values from earlier unrelated chat turns.
          const HISTORY_WINDOW = 10
          const recentMsgs = msgs.slice(-HISTORY_WINDOW)
          const history = recentMsgs.map((m) => ({
            role: (m.senderRole === "CLIENT" ? "user" : "assistant") as
              | "user"
              | "assistant",
            content: m.body,
          }))
          const res = await fetch("/api/vedant/clarify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              previous_data: prevPayload,
              user_message: lastClientMessage,
              conversation_history: history,
            }),
          })
          const text = await res.text()
          let json: {
            extracted_data?: Record<string, unknown>
            confidence_scores?: { field: string; confidence: number }[]
            message?: string
          }
          try {
            json = text ? (JSON.parse(text) as typeof json) : {}
          } catch {
            throw new Error(text.slice(0, 200))
          }
          if (!res.ok) {
            throw new Error(json.message ?? text.slice(0, 200))
          }
          if (json.extracted_data) {
            setExtractedData((prev) => mergeExtractedFromApi(prev, json.extracted_data, lockedFields))
          }
          if (json.confidence_scores) {
            setConfidenceScores((prev) => ({
              ...prev,
              ...confidenceScoresFromApi(json.confidence_scores),
            }))
          }
        }
      } catch (e) {
        setVedantError(e instanceof Error ? e.message : "Vedant request failed")
      } finally {
        setVedantLoading(false)
      }
    },
    [vakApprovedAt, lockedFields]
  )

  const approveForLawyer = async () => {
    if (selectedRequestId == null) return
    const email = clientSession.email.trim()
    if (!email) return
    if (!isExtractedDataComplete(extractedData)) return
    setVakApproving(true)
    try {
      const extractedPayload: Record<string, unknown> = {}
      Object.entries(extractedData).forEach(([k, v]) => {
        if (v && String(v).trim()) extractedPayload[k] = String(v).trim()
      })
      const res = await fetch("/api/vakalatnama/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: selectedRequestId,
          clientEmail: email,
          extractedData: extractedPayload,
        }),
      })
      const t = await res.text()
      if (!res.ok) {
        alert(t.length < 350 ? t : "Could not save approval.")
        return
      }
      setVakApprovedAt(new Date().toISOString())
      await loadVakalatnamaStatus(selectedRequestId)
    } catch {
      alert("Could not save approval.")
    } finally {
      setVakApproving(false)
    }
  }

  const sendChatMessage = async () => {
    if (selectedRequestId == null || !chatInput.trim()) return
    const email = clientSession.email.trim()
    if (!email) return
    const trimmed = chatInput.trim()
    setChatSending(true)
    try {
      const res = await fetch(`/api/case-chat/${selectedRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientEmail: email,
          message: trimmed,
        }),
      })
      const errText = await res.text()
      if (!res.ok) {
        alert(errText.length < 300 ? errText : "Could not send message.")
        return
      }
      setChatInput("")
      const msgs = await loadChat(selectedRequestId)
      await runVedantAfterSend(msgs, trimmed)
    } catch {
      alert("Could not send message. Check your connection.")
    } finally {
      setChatSending(false)
    }
  }

  const hasAcceptedCase = acceptedForClient.length > 0

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Home
            </Link>
            <div className="h-6 w-px bg-border hidden sm:block" />
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                <Scale className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight">
                  {hasAcceptedCase ? "Your case" : "Find a lawyer"}
                </h1>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  {hasAcceptedCase
                    ? "Chat with your lawyer about your accepted matter"
                    : "Browse by practice area and send a request"}
                </p>
              </div>
            </div>
          </div>

          <div
            className="relative flex items-center gap-1 shrink-0"
            ref={profileRef}
          >
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              className="flex items-center gap-1 rounded-full p-1.5 hover:bg-muted transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30"
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              aria-label="Profile menu"
            >
              <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="w-4 h-4 text-primary" />
              </div>
              <ChevronDown
                className={`w-4 h-4 text-muted-foreground hidden sm:block transition-transform ${profileOpen ? "rotate-180" : ""}`}
              />
            </button>
            {profileOpen && (
              <div
                className="absolute right-0 top-full mt-2 w-[min(calc(100vw-2rem),18rem)] rounded-xl border border-border bg-card shadow-lg z-20 py-1 text-left"
                role="menu"
              >
                <div className="px-4 py-3 border-b border-border">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                    Name
                  </p>
                  <p className="font-semibold text-sm text-foreground break-words">
                    {clientSession.fullName || "—"}
                  </p>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground mt-3 mb-1">
                    Username
                  </p>
                  <p className="text-xs text-foreground break-all">
                    {clientSession.email || "—"}
                  </p>
                </div>
                <div className="px-4 py-3 flex gap-2 text-xs border-b border-border">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-muted-foreground" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">
                      Location
                    </p>
                    <p className="text-foreground leading-snug">
                      {clientLocationLabel}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-4 py-3 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {clientSession.email && (
          <section className="mb-10 rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="border-b border-border bg-primary/5 px-4 py-3 sm:px-6 flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Case chat (accepted matters)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Chat with your lawyer; case details are summarized on the right from the
                  same AI service as the Vakalatnama tool (run{" "}
                  <code className="text-[10px] bg-muted px-1 rounded">python-pdf-service</code>{" "}
                  on port 3001 or set <code className="text-[10px] bg-muted px-1 rounded">VEDANT_SERVICE_URL</code>
                  ).
                </p>
              </div>
            </div>
            <div className="p-4 sm:p-6">
              {acceptedLoading && acceptedForClient.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Loading your accepted cases…
                </div>
              ) : acceptedForClient.length === 0 ? (
                <div className="space-y-3 py-2">
                  {acceptedFetchError && (
                    <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                      <p className="font-medium">Could not refresh accepted cases</p>
                      <p className="mt-1 opacity-90">{acceptedFetchError}</p>
                      <button
                        type="button"
                        onClick={() => void fetchAcceptedForClient()}
                        className="mt-2 text-xs underline underline-offset-2 hover:opacity-80"
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  <p className="text-sm text-muted-foreground py-4 text-center border border-dashed border-border rounded-xl">
                    {acceptedFetchError
                      ? "If the problem persists, check that Lawyer_Registration_backend is running and your .env BACKEND_URL matches it."
                      : "No accepted cases yet for this login email. When a lawyer accepts your request, it appears here."}
                  </p>
                  {!acceptedFetchError && (
                    <p className="text-xs text-muted-foreground text-center px-2">
                      Tip: requests are stored under your account email. If you sent a
                      request with a different email than you use to sign in, switch to
                      that account or ask your lawyer to accept a new request after you
                      sign in with the correct email.
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col lg:flex-row gap-6 min-h-[280px]">
                  <div className="lg:w-56 shrink-0 space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Your accepted cases
                    </p>
                    <ul className="space-y-1 max-h-[220px] lg:max-h-[360px] overflow-y-auto">
                      {acceptedForClient.map((c) => (
                        <li key={c.requestId}>
                          <button
                            type="button"
                            onClick={() => setSelectedRequestId(c.requestId)}
                            className={`w-full text-left rounded-xl px-3 py-2.5 text-sm transition-colors ${
                              selectedRequestId === c.requestId
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted/60 hover:bg-muted text-foreground"
                            }`}
                          >
                            <span className="font-medium block truncate">
                              {c.lawyerFullName}
                            </span>
                            <span className="text-[10px] opacity-80 font-mono">
                              Request #{c.requestId}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-[280px]">
                    {selectedRequestId != null && (
                      <>
                        <div className="lg:col-span-2 flex flex-col min-h-[420px] border border-border rounded-xl bg-card shadow-sm overflow-hidden">
                          <div className="px-4 py-3 border-b border-border">
                            <h3 className="text-base font-semibold text-foreground">
                              Conversation
                            </h3>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Request{" "}
                              <span className="font-mono text-foreground">
                                #{selectedRequestId}
                              </span>
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                              <Lock className="w-3 h-3 shrink-0" />
                              Messages are encrypted in the database (AES-256) and sent over HTTPS.
                            </p>
                          </div>
                          <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[240px] max-h-[min(480px,55vh)]">
                            {chatLoading ? (
                              <div className="flex justify-center py-12">
                                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                              </div>
                            ) : (
                              <>
                                {chatMessages.length === 0 && (
                                  <div className="text-center text-muted-foreground mt-8 px-2">
                                    <p className="text-sm">
                                      Start by describing your legal case…
                                    </p>
                                    <p className="text-xs mt-2 leading-relaxed">
                                      Example: &quot;My name is Rajesh Sharma, I&apos;m 45, a
                                      businessman. My case is at District Court Bangalore, case
                                      456 of 2024.&quot;
                                    </p>
                                  </div>
                                )}
                                {chatMessages.map((m) => (
                                  <div
                                    key={m.id}
                                    className={`flex ${m.senderRole === "CLIENT" ? "justify-end" : "justify-start"}`}
                                  >
                                    <div
                                      className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                                        m.senderRole === "CLIENT"
                                          ? "bg-primary text-primary-foreground"
                                          : "bg-muted text-foreground"
                                      }`}
                                    >
                                      <p className="whitespace-pre-wrap break-words">
                                        {m.body}
                                      </p>
                                      <p
                                        className={`text-[10px] mt-1 ${
                                          m.senderRole === "CLIENT"
                                            ? "text-primary-foreground/80"
                                            : "text-muted-foreground"
                                        }`}
                                      >
                                        {m.senderRole === "CLIENT" ? "You" : "Lawyer"} ·{" "}
                                        {m.createdAt
                                          ? new Date(m.createdAt).toLocaleTimeString()
                                          : ""}
                                      </p>
                                    </div>
                                  </div>
                                ))}
                                {vedantLoading && (
                                  <div className="flex justify-start">
                                    <div className="bg-muted rounded-lg px-3 py-2">
                                      <VedantTypingDots />
                                    </div>
                                  </div>
                                )}
                                <div ref={chatEndRef} />
                              </>
                            )}
                          </div>
                          {vedantError && (
                            <div className="px-4 py-2 bg-destructive/10 border-l-4 border-destructive text-destructive text-xs">
                              {vedantError}
                            </div>
                          )}
                          <div className="p-4 border-t border-border">
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault()
                                    void sendChatMessage()
                                  }
                                }}
                                placeholder="Type your message…"
                                disabled={chatSending}
                                className="flex-1 min-w-0 rounded-lg border border-border bg-background px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25 disabled:opacity-50"
                              />
                              <button
                                type="button"
                                onClick={() => void sendChatMessage()}
                                disabled={
                                  chatSending ||
                                  !chatInput.trim() ||
                                  selectedRequestId == null
                                }
                                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground px-5 py-2 text-sm font-medium hover:opacity-95 disabled:opacity-50"
                              >
                                {chatSending ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Send className="w-4 h-4" />
                                )}
                                Send
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="lg:col-span-1 min-h-[200px]">
                          <CaseChatDataSummary
                            data={extractedData}
                            confidenceScores={confidenceScores}
                            lockedFields={lockedFields}
                            onFieldChange={(key, value) => {
                              // Locked fields from lawyer profile cannot be changed by the client
                              if (lockedFields.has(key)) return
                              setExtractedData((prev) => ({
                                ...prev,
                                [key]: value,
                              }))
                              if (value.trim()) {
                                setConfidenceScores((prev) => ({
                                  ...prev,
                                  [key]: 1,
                                }))
                              }
                            }}
                            isOpen={summaryOpen}
                            onToggle={() => setSummaryOpen((o) => !o)}
                            approvedAt={vakApprovedAt}
                            onApprove={() => void approveForLawyer()}
                            approving={vakApproving}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {!hasAcceptedCase && (
          <>
            <div className="flex flex-col xl:flex-row gap-4 mb-4 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="search"
                  placeholder="Search by lawyer name..."
                  value={q}
                  onChange={(e) => onSearchChange(e.target.value)}
                  className="w-full rounded-xl border border-border bg-card pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                />
              </div>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="rounded-xl border border-border bg-card px-4 py-3 text-sm min-w-[180px] focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              >
                <option value="">All practice types</option>
                {practiceTypes.map((t) => (
                  <option key={t} value={t}>
                    {formatPractice(t)}
                  </option>
                ))}
              </select>
              <select
                aria-label="Location filter"
                value={clientSession.city.trim() ? locationFilter : "ALL"}
                onChange={(e) =>
                  setLocationFilter(e.target.value as "SAME" | "OTHER" | "ALL")
                }
                disabled={!clientSession.city.trim()}
                className="rounded-xl border border-border bg-card px-4 py-3 text-sm min-w-[200px] focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary disabled:opacity-60"
              >
                <option
                  value="SAME"
                  disabled={!clientSession.city.trim()}
                >
                  Same city as me
                </option>
                <option
                  value="OTHER"
                  disabled={!clientSession.city.trim()}
                >
                  Other cities
                </option>
                <option value="ALL">All cities</option>
              </select>
            </div>
            {clientSession.city.trim() ? (
              <p className="text-xs text-muted-foreground mb-6 flex items-start gap-2">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {locationFilter === "SAME" && (
                    <>
                      Showing advocates whose{" "}
                      <span className="text-foreground font-medium">district</span> or{" "}
                      <span className="text-foreground font-medium">taluka</span> matches your
                      city{" "}
                      <span className="text-foreground font-medium">
                        {clientSession.city.trim()}
                      </span>
                      .
                    </>
                  )}
                  {locationFilter === "OTHER" && (
                    <>
                      Showing advocates where{" "}
                      <span className="text-foreground font-medium">neither</span> district nor
                      taluka matches your city{" "}
                      <span className="text-foreground font-medium">
                        {clientSession.city.trim()}
                      </span>
                      .
                    </>
                  )}
                  {locationFilter === "ALL" && (
                    <>Showing advocates from any location (no city filter).</>
                  )}
                </span>
              </p>
            ) : (
              <p className="text-xs text-muted-foreground mb-6">
                Add your city in client registration to enable{" "}
                <span className="text-foreground font-medium">Same city</span> and{" "}
                <span className="text-foreground font-medium">Other cities</span> filters.
              </p>
            )}

            {error && (
              <div className="mb-6 rounded-xl border border-destructive/30 bg-destructive/5 text-destructive px-4 py-3 text-sm">
                {error}
              </div>
            )}

            {loading ? (
              <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
                <Loader2 className="w-8 h-8 animate-spin" />
                <p className="text-sm">Loading lawyers…</p>
              </div>
            ) : lawyers.length === 0 ? (
              <div className="text-center py-24 text-muted-foreground border border-dashed border-border rounded-2xl">
                <p className="font-medium text-foreground mb-1">No lawyers found</p>
                <p className="text-sm">
                  {!clientSession.city.trim()
                    ? "Try a different search or practice type filter."
                    : locationFilter === "SAME"
                      ? "No advocate in your city matched this search. Try Other cities or All cities, or adjust name / practice filters."
                      : locationFilter === "OTHER"
                        ? "No advocate outside your city matched this search. Try All cities or Same city, or adjust filters."
                        : "No advocates matched this search. Try different keywords or a practice type."}
                </p>
              </div>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-1 md:grid-cols-2">
                {lawyers.map((lawyer) => (
                  <motion.li
                    key={lawyer.lawyer_id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl border border-border bg-card p-5 shadow-sm flex flex-col gap-3"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <h2 className="font-semibold text-foreground text-lg leading-tight">
                          {lawyer.fullName || "—"}
                        </h2>
                        <span className="inline-block mt-2 text-xs font-medium px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                          {formatPractice(lawyer.lawyerType)}
                        </span>
                      </div>
                    </div>
                    <dl className="grid grid-cols-1 gap-1.5 text-sm text-muted-foreground">
                      {lawyer.district && (
                        <div>
                          <span className="text-foreground/80">Location: </span>
                          {[lawyer.district, lawyer.taluka].filter(Boolean).join(", ")}
                        </div>
                      )}
                      {lawyer.barCouncil && (
                        <div>
                          <span className="text-foreground/80">Bar council: </span>
                          {lawyer.barCouncil}
                        </div>
                      )}
                      {lawyer.email && (
                        <div>
                          <span className="text-foreground/80">Email: </span>
                          {lawyer.email}
                        </div>
                      )}
                      {lawyer.mobile && (
                        <div>
                          <span className="text-foreground/80">Phone: </span>
                          {lawyer.mobile}
                        </div>
                      )}
                    </dl>
                    <button
                      type="button"
                      onClick={() => openRequest(lawyer)}
                      className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-medium hover:opacity-95 transition-opacity"
                    >
                      <Send className="w-4 h-4" />
                      Request this lawyer
                    </button>
                  </motion.li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>

      <AnimatePresence>
        {modalLawyer && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && setModalLawyer(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-border bg-card shadow-xl p-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-start gap-2 mb-4">
                <div>
                  <h3 className="text-lg font-semibold">Request lawyer</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    <span className="font-medium text-foreground">
                      {modalLawyer.fullName}
                    </span>
                    <span className="block text-xs mt-1">
                      Request is mapped to lawyer ID {modalLawyer.lawyer_id}. They can
                      accept or deny it from their dashboard.
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setModalLawyer(null)}
                  className="p-2 rounded-lg hover:bg-muted text-muted-foreground"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-4">
                <Field
                  label="Your name"
                  value={requestForm.clientName}
                  onChange={(v) =>
                    setRequestForm((f) => ({ ...f, clientName: v }))
                  }
                  required
                />
                <Field
                  label={
                    clientSession.email
                      ? "Email (your account — used for accepted cases)"
                      : "Email"
                  }
                  type="email"
                  value={requestForm.clientEmail}
                  onChange={(v) =>
                    setRequestForm((f) => ({ ...f, clientEmail: v }))
                  }
                  required
                  readOnly={Boolean(clientSession.email)}
                />
                <Field
                  label="Phone (optional)"
                  value={requestForm.clientPhone}
                  onChange={(v) =>
                    setRequestForm((f) => ({ ...f, clientPhone: v }))
                  }
                />
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Message</label>
                  <textarea
                    rows={4}
                    value={requestForm.message}
                    onChange={(e) =>
                      setRequestForm((f) => ({
                        ...f,
                        message: e.target.value,
                      }))
                    }
                    placeholder="Briefly describe your legal matter…"
                    className="rounded-xl border border-border bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25 resize-y min-h-[100px]"
                  />
                </div>
              </div>
              {submitMessage && (
                <p
                  className={`mt-4 text-sm ${
                    submitMessage.startsWith("Your request")
                      ? "text-green-600 dark:text-green-400"
                      : "text-destructive"
                  }`}
                >
                  {submitMessage}
                </p>
              )}
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setModalLawyer(null)}
                  className="flex-1 rounded-xl border border-border py-2.5 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    submitting ||
                    !requestForm.clientName.trim() ||
                    !(clientSession.email.trim() || requestForm.clientEmail.trim())
                  }
                  onClick={submitRequest}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-2.5 text-sm font-medium disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  Send request
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AiChatFab audienceLabel="Client" />
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  readOnly,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  required?: boolean
  readOnly?: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </label>
      <input
        type={type}
        value={value}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
        className={`rounded-xl border border-border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25 ${
          readOnly ? "bg-muted/70 cursor-not-allowed text-muted-foreground" : "bg-background"
        }`}
      />
    </div>
  )
}
