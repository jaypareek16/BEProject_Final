"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Scale,
  FileText,
  Calendar,
  Clock,
  User,
  Search,
  Filter,
  Bell,
  Menu,
  X,
  Loader2,
  Mail,
  Phone,
  MessageSquare,
  Check,
  XCircle,
  LogOut,
  Lock,
  MapPin,
  ChevronDown,
  Bot,
} from "lucide-react";
import { AiChatFab } from "@/components/ai-chat-fab"
import {
  loadLawyerDownloads,
  recordLawyerDownload,
  type LawyerDownloadedDocument,
} from "@/lib/lawyer-download-history"
import {
  VakalatnamaAiReviewPanel,
  type ReviewResult,
} from "@/components/vakalatnama-ai-review-panel";

type LawyerDashboardStats = {
  lawyerFullName?: string;
  enrollmentNo?: string;
  district?: string | null;
  taluka?: string | null;
  totalCases: number;
  pendingCases: number;
  activeCases: number;
  thisMonthCases: number;
};

function isLawyerDashboardStatsPayload(x: unknown): x is LawyerDashboardStats {
  if (x === null || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.totalCases === "number" &&
    typeof o.pendingCases === "number" &&
    typeof o.activeCases === "number" &&
    typeof o.thisMonthCases === "number"
  );
}

type ClientRequest = {
  id: number;
  lawyerId: number;
  /** Resolved from DB: which advocate this request belongs to */
  lawyerFullName?: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string | null;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
};

/** From {@code case_acceptance} + {@code case_info} (Spring JSON). */
type AcceptedCaseRow = {
  acceptanceId: number;
  requestId: number;
  lawyerId: number;
  lawyerFullName?: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string | null;
  acceptedAt: string;
  caseInfoId: number | null;
  caseTitle: string | null;
  caseType: string | null;
  courtName: string | null;
  filingDate: string | null;
  nextHearingDate: string | null;
  nextHearingTime: string | null;
  description: string | null;
  caseStatus: string | null;
  caseInfoCreatedAt?: string | null;
  caseInfoUpdatedAt?: string | null;
};

function formatIsoDateTime(value: string | null | undefined): string {
  if (value == null || value === "") return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

function formatHearingDate(isoDate: string): string {
  try {
    return new Date(`${isoDate}T00:00:00`).toLocaleDateString(undefined, {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return isoDate;
  }
}

function formatHearingTime(time: string | null | undefined): string {
  if (!time?.trim()) return "";
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return time.trim();
  const hours = Number(match[1]);
  const minutes = match[2];
  const period = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 || 12;
  return `${h12}:${minutes} ${period}`;
}

/** Coerce Spring JSON so rows always render (ids may arrive as numbers). */
function normalizeAcceptedCasesJson(raw: unknown): AcceptedCaseRow[] {
  if (!Array.isArray(raw)) return [];
  const out: AcceptedCaseRow[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const acceptanceId = Number(o.acceptanceId);
    const requestId = Number(o.requestId);
    const lid = Number(o.lawyerId);
    if (Number.isNaN(acceptanceId) || Number.isNaN(requestId) || Number.isNaN(lid)) {
      continue;
    }
    let acceptedAt = "";
    if (typeof o.acceptedAt === "string") acceptedAt = o.acceptedAt;
    else if (o.acceptedAt != null) acceptedAt = String(o.acceptedAt);
    else acceptedAt = new Date().toISOString();

    const caseInfoIdRaw = o.caseInfoId;
    let caseInfoId: number | null = null;
    if (caseInfoIdRaw != null && caseInfoIdRaw !== "") {
      const n = Number(caseInfoIdRaw);
      caseInfoId = Number.isNaN(n) ? null : n;
    }

    out.push({
      acceptanceId,
      requestId,
      lawyerId: lid,
      lawyerFullName:
        typeof o.lawyerFullName === "string" ? o.lawyerFullName : undefined,
      clientName: String(o.clientName ?? ""),
      clientEmail: String(o.clientEmail ?? ""),
      clientPhone:
        o.clientPhone == null || o.clientPhone === ""
          ? null
          : String(o.clientPhone),
      acceptedAt,
      caseInfoId,
      caseTitle: o.caseTitle == null ? null : String(o.caseTitle),
      caseType: o.caseType == null ? null : String(o.caseType),
      courtName: o.courtName == null ? null : String(o.courtName),
      filingDate: o.filingDate == null ? null : String(o.filingDate),
      nextHearingDate:
        o.nextHearingDate == null ? null : String(o.nextHearingDate),
      nextHearingTime:
        o.nextHearingTime == null ? null : String(o.nextHearingTime),
      description: o.description == null ? null : String(o.description),
      caseStatus: o.caseStatus == null ? null : String(o.caseStatus),
      caseInfoCreatedAt:
        o.caseInfoCreatedAt == null
          ? null
          : typeof o.caseInfoCreatedAt === "string"
            ? o.caseInfoCreatedAt
            : String(o.caseInfoCreatedAt),
      caseInfoUpdatedAt:
        o.caseInfoUpdatedAt == null
          ? null
          : typeof o.caseInfoUpdatedAt === "string"
            ? o.caseInfoUpdatedAt
            : String(o.caseInfoUpdatedAt),
    });
  }
  return out;
}

type CaseChatMessage = {
  id: number
  requestId: number
  senderRole: "CLIENT" | "LAWYER"
  body: string
  createdAt: string
}

export default function LawyerDashboard() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [lawyerId, setLawyerId] = useState<number | null>(null);
  const [lawyerInfo, setLawyerInfo] = useState({
    email: "",
    name: "",
    enrollmentNo: "—",
    barCouncil: "Maharashtra Bar Council",
    profileImage: null as string | null,
  });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [clientRequests, setClientRequests] = useState<ClientRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [acceptedCases, setAcceptedCases] = useState<AcceptedCaseRow[]>([]);
  const [acceptedCasesLoading, setAcceptedCasesLoading] = useState(false);
  const [hearingDraftByAcceptance, setHearingDraftByAcceptance] = useState<
    Record<number, { date: string; time: string; court: string }>
  >({});
  const [hearingSavingId, setHearingSavingId] = useState<number | null>(null);
  const [downloadedDocuments, setDownloadedDocuments] = useState<
    LawyerDownloadedDocument[]
  >([]);
  const [respondingId, setRespondingId] = useState<number | null>(null);
  const [vakalatnamaLoadingId, setVakalatnamaLoadingId] = useState<number | null>(
    null
  );
  const [vakalatnamaFeedback, setVakalatnamaFeedback] = useState<{
    requestId: number;
    text: string;
  } | null>(null);
  /** Client must use “Approve for lawyer” before download is enabled (from GET vakalatnama). */
  const [vakalatnamaClientApprovedByRequest, setVakalatnamaClientApprovedByRequest] =
    useState<Record<number, boolean>>({});
  const [vakalatnamaApprovalListLoading, setVakalatnamaApprovalListLoading] =
    useState(false);
  /** Same thread as client dashboard — client messages appear here for each accepted request. */
  const [lawyerChatByRequest, setLawyerChatByRequest] = useState<
    Record<number, CaseChatMessage[]>
  >({});
  const [lawyerChatInputByRequest, setLawyerChatInputByRequest] = useState<
    Record<number, string>
  >({});
  const [lawyerChatSendingId, setLawyerChatSendingId] = useState<number | null>(
    null
  );
  /** Per-request AI review state */
  const [reviewLoadingId, setReviewLoadingId] = useState<number | null>(null);
  const [reviewResultByRequest, setReviewResultByRequest] = useState<
    Record<number, ReviewResult>
  >({});
  const [reviewErrorByRequest, setReviewErrorByRequest] = useState<
    Record<number, string>
  >({});
  const [reviewOpenByRequest, setReviewOpenByRequest] = useState<
    Record<number, boolean>
  >({});
  const [notifyingId, setNotifyingId] = useState<number | null>(null);
  /** Scroll containers for each case chat — only adjust scrollTop here, never scrollIntoView (that moves the whole page). */
  const lawyerChatScrollRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [dashboardStats, setDashboardStats] = useState<LawyerDashboardStats | null>(
    null
  );
  const [statsLoading, setStatsLoading] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("lawyerAuth");
      if (!raw) {
        /** No session → bounce to the login page so the dashboard never sits empty silently. */
        router.replace("/?reason=lawyer-login-required");
        return;
      }
      const a = JSON.parse(raw) as {
        lawyer_id?: number;
        fullName?: string;
        email?: string;
      };
      if (a.lawyer_id == null) {
        router.replace("/?reason=lawyer-login-required");
        return;
      }
      setLawyerId(a.lawyer_id);
      setLawyerInfo((prev) => ({
        ...prev,
        email: (a.email ?? "").trim(),
        name: (a.fullName ?? a.email ?? prev.name ?? "").trim(),
      }));
    } catch {
      router.replace("/?reason=lawyer-login-required");
    }
  }, [router]);

  const fetchClientRequests = useCallback(async () => {
    if (lawyerId == null) return;
    setRequestsLoading(true);
    try {
      const res = await fetch(
        `/api/lawyer-my-requests?lawyerId=${encodeURIComponent(String(lawyerId))}`,
        { cache: "no-store" }
      );
      const text = await res.text();
      if (!res.ok) {
        setClientRequests([]);
        return;
      }
      try {
        const data = JSON.parse(text) as ClientRequest[];
        setClientRequests(Array.isArray(data) ? data : []);
      } catch {
        setClientRequests([]);
      }
    } catch {
      setClientRequests([]);
    } finally {
      setRequestsLoading(false);
    }
  }, [lawyerId]);

  const fetchDashboardStats = useCallback(async () => {
    if (lawyerId == null) return;
    setStatsLoading(true);
    try {
      const res = await fetch(
        `/api/lawyer-dashboard-stats?lawyerId=${encodeURIComponent(String(lawyerId))}&_=${Date.now()}`,
        { cache: "no-store" }
      );
      const text = await res.text();
      if (!res.ok) {
        setDashboardStats(null);
        return;
      }
      try {
        const data = JSON.parse(text) as LawyerDashboardStats;
        setDashboardStats(data);
        setLawyerInfo((prev) => ({
          ...prev,
          name: data.lawyerFullName || prev.name,
          enrollmentNo: data.enrollmentNo ?? prev.enrollmentNo,
        }));
      } catch {
        setDashboardStats(null);
      }
    } catch {
      setDashboardStats(null);
    } finally {
      setStatsLoading(false);
    }
  }, [lawyerId]);

  const fetchAcceptedCases = useCallback(async () => {
    if (lawyerId == null) return;
    setAcceptedCasesLoading(true);
    try {
      const res = await fetch(
        `/api/lawyer-accepted-cases?lawyerId=${encodeURIComponent(String(lawyerId))}&_=${Date.now()}`,
        { cache: "no-store", headers: { Accept: "application/json" } }
      );
      const text = await res.text();
      if (!res.ok) {
        return;
      }
      try {
        const parsed: unknown = JSON.parse(text);
        const normalized = normalizeAcceptedCasesJson(parsed);
        setAcceptedCases((prev) => {
          const optimisticKept = prev.filter(
            (r) =>
              r.acceptanceId < 0 &&
              !normalized.some((s) => s.requestId === r.requestId)
          );
          const merged = [...normalized, ...optimisticKept].sort(
            (a, b) =>
              new Date(b.acceptedAt).getTime() -
              new Date(a.acceptedAt).getTime()
          );
          return merged;
        });
      } catch {
        /* keep existing rows (including optimistic) */
      }
    } catch {
      /* network error — keep existing */
    } finally {
      setAcceptedCasesLoading(false);
    }
  }, [lawyerId]);

  useEffect(() => {
    if (lawyerId != null) fetchClientRequests();
  }, [lawyerId, fetchClientRequests]);

  useEffect(() => {
    if (lawyerId != null) fetchDashboardStats();
  }, [lawyerId, fetchDashboardStats]);

  useEffect(() => {
    if (lawyerId != null) fetchAcceptedCases();
  }, [lawyerId, fetchAcceptedCases]);

  useEffect(() => {
    if (lawyerId == null) {
      setDownloadedDocuments([]);
      return;
    }
    setDownloadedDocuments(loadLawyerDownloads(lawyerId));
  }, [lawyerId]);

  const refreshVakalatnamaClientApprovals = useCallback(async () => {
    if (lawyerId == null || acceptedCases.length === 0) {
      setVakalatnamaClientApprovedByRequest({});
      setVakalatnamaApprovalListLoading(false);
      return;
    }
    setVakalatnamaApprovalListLoading(true);
    try {
      const ids = [...new Set(acceptedCases.map((r) => r.requestId))];
      const entries = await Promise.all(
        ids.map(async (requestId) => {
          try {
            const res = await fetch(
              `/api/vakalatnama/${requestId}?lawyerId=${encodeURIComponent(String(lawyerId))}`,
              { cache: "no-store" }
            );
            const data = (await res.json()) as { approved?: boolean };
            return [requestId, !!data.approved] as const;
          } catch {
            return [requestId, false] as const;
          }
        })
      );
      setVakalatnamaClientApprovedByRequest(Object.fromEntries(entries));
    } finally {
      setVakalatnamaApprovalListLoading(false);
    }
  }, [lawyerId, acceptedCases]);

  useEffect(() => {
    void refreshVakalatnamaClientApprovals();
  }, [refreshVakalatnamaClientApprovals]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void refreshVakalatnamaClientApprovals();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refreshVakalatnamaClientApprovals]);

  const loadLawyerChatForRequest = useCallback(
    async (requestId: number) => {
      if (lawyerId == null) return;
      try {
        const res = await fetch(
          `/api/case-chat/${requestId}/lawyer?lawyerId=${encodeURIComponent(String(lawyerId))}`,
          { cache: "no-store" }
        );
        const text = await res.text();
        if (!res.ok) return;
        const data = JSON.parse(text) as CaseChatMessage[];
        const arr = Array.isArray(data) ? data : [];
        setLawyerChatByRequest((prev) => ({ ...prev, [requestId]: arr }));
      } catch {
        /* ignore */
      }
    },
    [lawyerId]
  );

  useEffect(() => {
    if (lawyerId == null || acceptedCases.length === 0) {
      setLawyerChatByRequest({});
      return;
    }
    let cancelled = false;
    void (async () => {
      const next: Record<number, CaseChatMessage[]> = {};
      await Promise.all(
        acceptedCases.map(async (row) => {
          try {
            const res = await fetch(
              `/api/case-chat/${row.requestId}/lawyer?lawyerId=${encodeURIComponent(String(lawyerId))}`,
              { cache: "no-store" }
            );
            const text = await res.text();
            if (!res.ok) {
              next[row.requestId] = [];
              return;
            }
            const data = JSON.parse(text) as CaseChatMessage[];
            next[row.requestId] = Array.isArray(data) ? data : [];
          } catch {
            next[row.requestId] = [];
          }
        })
      );
      if (!cancelled) setLawyerChatByRequest(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [lawyerId, acceptedCases]);

  useEffect(() => {
    if (lawyerId == null || acceptedCases.length === 0) return;
    const t = setInterval(() => {
      acceptedCases.forEach((row) => {
        void loadLawyerChatForRequest(row.requestId);
      });
    }, 6000);
    return () => clearInterval(t);
  }, [lawyerId, acceptedCases, loadLawyerChatForRequest]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /** Bell + badge: only items still awaiting a decision (not accepted/declined). */
  const bellPendingList = useMemo(
    () => clientRequests.filter((r) => r.status === "PENDING"),
    [clientRequests]
  );
  const pendingCount = bellPendingList.length;

  const respondToRequest = async (
    requestId: number,
    decision: "ACCEPT" | "REJECT"
  ) => {
    if (lawyerId == null) return;
    setRespondingId(requestId);
    try {
      const res = await fetch("/api/lawyer-request-respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, lawyerId, decision }),
      });
      const text = await res.text();
      if (!res.ok) {
        const msg =
          text && text.length < 400 ? text : "Could not update this request.";
        alert(msg);
        return;
      }
      let parsed: unknown;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = null;
      }
      if (isLawyerDashboardStatsPayload(parsed)) {
        setDashboardStats(parsed);
        setLawyerInfo((prev) => ({
          ...prev,
          name: parsed.lawyerFullName || prev.name,
          enrollmentNo: parsed.enrollmentNo ?? prev.enrollmentNo,
        }));
      } else {
        await fetchDashboardStats();
      }
      if (decision === "ACCEPT") {
        const req = clientRequests.find((r) => r.id === requestId);
        if (req != null && lawyerId != null) {
          const optimistic: AcceptedCaseRow = {
            acceptanceId: -requestId,
            requestId: req.id,
            lawyerId,
            lawyerFullName: lawyerInfo.name || undefined,
            clientName: req.clientName,
            clientEmail: req.clientEmail,
            clientPhone: req.clientPhone,
            acceptedAt: new Date().toISOString(),
            caseInfoId: null,
            caseTitle: req.clientName?.trim()
              ? `Matter — ${req.clientName.trim()}`
              : `Client matter #${req.id}`,
            caseType: "GENERAL",
            courtName: null,
            filingDate: null,
            nextHearingDate: null,
            nextHearingTime: null,
            description: req.message,
            caseStatus: "ACTIVE",
            caseInfoCreatedAt: new Date().toISOString(),
            caseInfoUpdatedAt: null,
          };
          setAcceptedCases((rows) => {
            if (rows.some((r) => r.requestId === requestId)) return rows;
            return [optimistic, ...rows];
          });
        }
      }
      setClientRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status:
                  decision === "ACCEPT"
                    ? ("ACCEPTED" as const)
                    : ("REJECTED" as const),
              }
            : r
        )
      );
      await fetchClientRequests();
      await fetchAcceptedCases();
    } catch {
      alert("Could not update request. Check your connection and try again.");
    } finally {
      setRespondingId(null);
    }
  };

  const getHearingDraft = useCallback(
    (row: AcceptedCaseRow) =>
      hearingDraftByAcceptance[row.acceptanceId] ?? {
        date: row.nextHearingDate ?? "",
        time: row.nextHearingTime ?? "",
        court: row.courtName ?? "",
      },
    [hearingDraftByAcceptance]
  );

  const updateHearingDraft = useCallback(
    (
      acceptanceId: number,
      patch: Partial<{ date: string; time: string; court: string }>
    ) => {
      setHearingDraftByAcceptance((prev) => {
        const row = acceptedCases.find((r) => r.acceptanceId === acceptanceId);
        const base = prev[acceptanceId] ?? {
          date: row?.nextHearingDate ?? "",
          time: row?.nextHearingTime ?? "",
          court: row?.courtName ?? "",
        };
        return { ...prev, [acceptanceId]: { ...base, ...patch } };
      });
    },
    [acceptedCases]
  );

  const saveClientHearing = useCallback(
    async (row: AcceptedCaseRow) => {
      if (lawyerId == null || row.acceptanceId <= 0) {
        alert("Save the case on the server first, then schedule a hearing.");
        return;
      }
      const draft = getHearingDraft(row);
      if (!draft.date.trim()) {
        alert("Please choose a hearing date.");
        return;
      }
      setHearingSavingId(row.acceptanceId);
      try {
        const res = await fetch("/api/lawyer-set-hearing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            acceptanceId: row.acceptanceId,
            lawyerId,
            nextHearingDate: draft.date.trim(),
            nextHearingTime: draft.time.trim(),
            courtName: draft.court.trim(),
          }),
        });
        const text = await res.text();
        if (!res.ok) {
          let detail = text;
          try {
            const j = JSON.parse(text) as { error?: string };
            detail = j.error ?? text;
          } catch {
            /* plain text */
          }
          throw new Error(detail || `Failed (${res.status})`);
        }
        setHearingDraftByAcceptance((prev) => {
          const next = { ...prev };
          delete next[row.acceptanceId];
          return next;
        });
        await fetchAcceptedCases();
      } catch (e) {
        alert(
          e instanceof Error ? e.message : "Could not save hearing. Try again."
        );
      } finally {
        setHearingSavingId(null);
      }
    },
    [lawyerId, getHearingDraft, fetchAcceptedCases]
  );

  const upcomingHearings = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return acceptedCases
      .filter((r) => r.nextHearingDate && r.acceptanceId > 0)
      .map((r) => ({
        acceptanceId: r.acceptanceId,
        requestId: r.requestId,
        client: r.clientName?.trim() || r.clientEmail || "Client",
        date: r.nextHearingDate as string,
        time: r.nextHearingTime,
        court: r.courtName,
        caseLabel: r.caseTitle?.trim() || `Case #${r.requestId}`,
      }))
      .filter((h) => {
        const d = new Date(`${h.date}T00:00:00`);
        return !Number.isNaN(d.getTime()) && d >= today;
      })
      .sort((a, b) => {
        const cmp = a.date.localeCompare(b.date);
        if (cmp !== 0) return cmp;
        return (a.time ?? "").localeCompare(b.time ?? "");
      })
      .slice(0, 12);
  }, [acceptedCases]);

  /** Full name from DB via dashboard-stats; session/email only until that loads or on failure. */
  const lawyerWelcomeName = useMemo(() => {
    const fromBackend = dashboardStats?.lawyerFullName?.trim();
    if (fromBackend) return fromBackend;
    const fromSession = lawyerInfo.name.trim();
    if (fromSession) return fromSession;
    const email = lawyerInfo.email.trim();
    if (email) {
      const at = email.indexOf("@");
      return at > 0 ? email.slice(0, at) : email;
    }
    return "Lawyer";
  }, [dashboardStats?.lawyerFullName, lawyerInfo.name, lawyerInfo.email]);

  const profileLocationLabel = useMemo(() => {
    const d = dashboardStats?.district?.trim();
    const t = dashboardStats?.taluka?.trim();
    const parts = [d, t].filter(Boolean) as string[];
    return parts.length ? parts.join(", ") : "—";
  }, [dashboardStats?.district, dashboardStats?.taluka]);

  const handleLogout = useCallback(() => {
    sessionStorage.removeItem("lawyerAuth");
    setProfileOpen(false);
    router.push("/");
  }, [router]);

  const generateVakalatnamaPdf = useCallback(
    async (requestId: number) => {
      if (lawyerId == null) return;
      setVakalatnamaLoadingId(requestId);
      setVakalatnamaFeedback(null);
      try {
        const res = await fetch(
          `/api/vakalatnama/${requestId}?lawyerId=${encodeURIComponent(String(lawyerId))}`,
          { cache: "no-store" }
        );
        const text = await res.text();
        let payload: {
          approved?: boolean;
          extractedData?: Record<string, unknown>;
        };
        try {
          payload = text ? JSON.parse(text) : {};
        } catch {
          setVakalatnamaFeedback({
            requestId,
            text: text.slice(0, 300) || "Invalid response from server.",
          });
          return;
        }
        if (!res.ok) {
          setVakalatnamaFeedback({
            requestId,
            text:
              (payload as { message?: string }).message ||
              text.slice(0, 300) ||
              "Could not load approved extraction.",
          });
          return;
        }
        if (!payload.approved || !payload.extractedData) {
          setVakalatnamaFeedback({
            requestId,
            text: "Client has not approved AI-extracted details yet. They confirm names and case fields on their dashboard after chatting.",
          });
          return;
        }
        /** Vedant `generate-pdf` only — same payload the client approved (no app-side merge). */
        const gen = await fetch("/api/vedant/generate-pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ extracted_data: payload.extractedData }),
        });
        const genText = await gen.text();
        if (!gen.ok) {
          setVakalatnamaFeedback({
            requestId,
            text: genText.slice(0, 400),
          });
          return;
        }
        let genJson: { pdf_id?: string };
        try {
          genJson = JSON.parse(genText) as { pdf_id?: string };
        } catch {
          setVakalatnamaFeedback({
            requestId,
            text: genText.slice(0, 400) || "Invalid PDF service response.",
          });
          return;
        }
        if (genJson.pdf_id) {
          const pdfRes = await fetch(
            `/api/vedant/pdf/${genJson.pdf_id}`,
            { cache: "no-store" }
          );
          if (!pdfRes.ok) {
            setVakalatnamaFeedback({
              requestId,
              text: "PDF was generated but download failed.",
            });
            return;
          }
          const blob = await pdfRes.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `vakalatnama-request-${requestId}.pdf`;
          a.rel = "noopener";
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          const fileName = `vakalatnama-request-${requestId}.pdf`;
          const clientRow = acceptedCases.find((r) => r.requestId === requestId);
          const clientName =
            clientRow?.clientName?.trim() ||
            clientRow?.clientEmail ||
            `Client #${requestId}`;
          if (lawyerId != null) {
            setDownloadedDocuments(
              recordLawyerDownload(lawyerId, {
                requestId,
                fileName,
                clientName,
                type: "PDF",
              })
            );
          }
          setVakalatnamaFeedback({
            requestId,
            text: "Download started (Vedant-generated PDF).",
          });
        } else {
          setVakalatnamaFeedback({
            requestId,
            text: "PDF service did not return pdf_id.",
          });
        }
      } catch (e) {
        setVakalatnamaFeedback({
          requestId,
          text: e instanceof Error ? e.message : "Failed to generate PDF.",
        });
      } finally {
        setVakalatnamaLoadingId(null);
      }
    },
    [lawyerId, acceptedCases]
  );

  const sendLawyerChatMessage = useCallback(
    async (requestId: number) => {
      if (lawyerId == null) return;
      const text = (lawyerChatInputByRequest[requestId] ?? "").trim();
      if (!text) return;
      setLawyerChatSendingId(requestId);
      try {
        const res = await fetch(`/api/case-chat/${requestId}/lawyer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lawyerId, message: text }),
        });
        const errText = await res.text();
        if (!res.ok) {
          alert(errText.length < 300 ? errText : "Could not send message.");
          return;
        }
        setLawyerChatInputByRequest((prev) => ({ ...prev, [requestId]: "" }));
        await loadLawyerChatForRequest(requestId);
        // Scroll only inside the chat panel after send (avoid scrollIntoView — it scrolls the whole window).
        setTimeout(() => {
          const el = lawyerChatScrollRefs.current[requestId];
          if (el) el.scrollTop = el.scrollHeight;
        }, 64);
      } catch {
        alert("Could not send message. Check your connection.");
      } finally {
        setLawyerChatSendingId(null);
      }
    },
    [lawyerId, lawyerChatInputByRequest, loadLawyerChatForRequest]
  );

  const runAiReview = useCallback(
    async (requestId: number) => {
      if (lawyerId == null) return;
      setReviewLoadingId(requestId);
      setReviewErrorByRequest((prev) => {
        const next = { ...prev };
        delete next[requestId];
        return next;
      });
      setReviewOpenByRequest((prev) => ({ ...prev, [requestId]: true }));
      try {
        // 1. Fetch approved extraction data
        const vakaRes = await fetch(
          `/api/vakalatnama/${requestId}?lawyerId=${encodeURIComponent(String(lawyerId))}`,
          { cache: "no-store" }
        );
        const vakaText = await vakaRes.text();
        let vakaPayload: { approved?: boolean; extractedData?: Record<string, unknown> };
        try {
          vakaPayload = vakaText ? JSON.parse(vakaText) : {};
        } catch {
          setReviewErrorByRequest((prev) => ({
            ...prev,
            [requestId]: "Invalid response when fetching Vakalatnama data.",
          }));
          return;
        }
        if (!vakaPayload.approved || !vakaPayload.extractedData) {
          setReviewErrorByRequest((prev) => ({
            ...prev,
            [requestId]: "Client has not approved their Vakalatnama data yet.",
          }));
          return;
        }

        // 2. Build source text from case chat (CLIENT messages only for stronger signal)
        const chatMessages = lawyerChatByRequest[requestId] ?? [];
        const sourceText = chatMessages
          .filter((m) => m.senderRole === "CLIENT")
          .map((m) => m.body)
          .join("\n\n");

        if (!sourceText.trim()) {
          setReviewErrorByRequest((prev) => ({
            ...prev,
            [requestId]: "No client chat messages found to review against.",
          }));
          return;
        }

        // 3. Call AI review endpoint
        const reviewRes = await fetch("/api/vedant/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            extracted_data: vakaPayload.extractedData,
            source_text: sourceText,
          }),
        });
        const reviewText = await reviewRes.text();
        if (!reviewRes.ok) {
          setReviewErrorByRequest((prev) => ({
            ...prev,
            [requestId]: reviewText.slice(0, 300) || "AI review service error.",
          }));
          return;
        }
        let result: ReviewResult;
        try {
          result = JSON.parse(reviewText) as ReviewResult;
        } catch {
          setReviewErrorByRequest((prev) => ({
            ...prev,
            [requestId]: "Invalid response from AI review service.",
          }));
          return;
        }
        setReviewResultByRequest((prev) => ({ ...prev, [requestId]: result }));
      } catch (e) {
        setReviewErrorByRequest((prev) => ({
          ...prev,
          [requestId]:
            e instanceof Error ? e.message : "AI review failed. Check your connection.",
        }));
      } finally {
        setReviewLoadingId(null);
      }
    },
    [lawyerId, lawyerChatByRequest]
  );

  const notifyClientViaChat = useCallback(
    async (requestId: number) => {
      if (lawyerId == null) return;
      const result = reviewResultByRequest[requestId];
      if (!result || result.fields_needing_attention.length === 0) return;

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
      };

      const fieldLines = result.fields_needing_attention.map((f) => {
        const review = result.field_reviews.find((r) => r.field === f);
        const label = FIELD_LABELS[f] ?? f;
        return `• ${label}${review?.note ? ` — ${review.note}` : ""}`;
      });

      const message = [
        "AI review of your Vakalatnama details found fields that may need correction:",
        ...fieldLines,
        "",
        "Please update these in your Data summary and re-approve.",
      ].join("\n");

      setNotifyingId(requestId);
      try {
        const res = await fetch(`/api/case-chat/${requestId}/lawyer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lawyerId, message }),
        });
        const errText = await res.text();
        if (!res.ok) {
          alert(errText.length < 300 ? errText : "Could not send notification.");
          return;
        }
        await loadLawyerChatForRequest(requestId);
        setTimeout(() => {
          const el = lawyerChatScrollRefs.current[requestId];
          if (el) el.scrollTop = el.scrollHeight;
        }, 64);
      } catch {
        alert("Could not send notification. Check your connection.");
      } finally {
        setNotifyingId(null);
      }
    },
    [lawyerId, reviewResultByRequest, loadLawyerChatForRequest]
  );

  const stats = useMemo(() => {
    const fmt = (n: number | undefined) =>
      statsLoading ? "…" : String(n ?? 0);
    return [
      {
        label: "Total Cases",
        value: fmt(dashboardStats?.totalCases),
        icon: FileText,
        color: "bg-blue-500",
      },
      {
        label: "Pending Cases",
        value: fmt(dashboardStats?.pendingCases),
        icon: Clock,
        color: "bg-yellow-500",
      },
      {
        label: "Active Cases",
        value: fmt(dashboardStats?.activeCases),
        icon: User,
        color: "bg-green-500",
      },
      {
        label: "Requests this month",
        value: fmt(dashboardStats?.thisMonthCases),
        icon: Calendar,
        color: "bg-purple-500",
      },
    ];
  }, [dashboardStats, statsLoading]);

  const pendingRequestList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clientRequests
      .filter((r) => r.status === "PENDING")
      .filter((r) => {
        if (!q) return true;
        return (
          (r.clientName || "").toLowerCase().includes(q) ||
          (r.clientEmail || "").toLowerCase().includes(q) ||
          (r.message || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });
  }, [clientRequests, searchQuery]);

  const filteredAcceptedCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return acceptedCases.filter((row) => {
      if (!q) return true;
      const hay = [
        row.clientName,
        row.clientEmail,
        row.caseTitle,
        row.caseType,
        row.courtName,
        row.description,
        String(row.requestId),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [acceptedCases, searchQuery]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="lg:hidden p-2 rounded-lg hover:bg-muted"
              >
                {isSidebarOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
              <Scale className="w-8 h-8 text-primary" />
              <h1 className="text-xl font-bold text-foreground">
                Legal Portal
              </h1>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen((o) => !o);
                    if (lawyerId != null) {
                      void fetchClientRequests();
                      void fetchDashboardStats();
                      void fetchAcceptedCases();
                    }
                  }}
                  className="relative p-2 rounded-lg hover:bg-muted transition-colors"
                  aria-label="Client requests"
                >
                  <Bell className="w-5 h-5 text-foreground" />
                  {pendingCount > 0 && (
                    <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold bg-red-500 text-white rounded-full">
                      {pendingCount > 9 ? "9+" : pendingCount}
                    </span>
                  )}
                </button>
                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-[min(100vw-2rem,22rem)] sm:w-96 max-h-[min(70vh,28rem)] overflow-y-auto rounded-xl border border-border bg-card shadow-lg z-[60]">
                    <div className="sticky top-0 bg-card border-b border-border px-4 py-3 flex items-center justify-between">
                      <div>
                        <span className="font-semibold text-sm text-foreground block">
                          Pending requests
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          Accepted cases move to the &quot;Accepted cases&quot;
                          section below
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="p-1 rounded-md hover:bg-muted"
                        aria-label="Close"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-2">
                      {lawyerId == null ? (
                        <p className="text-sm text-muted-foreground px-2 py-6 text-center">
                          Sign in as a lawyer to see requests.
                        </p>
                      ) : requestsLoading ? (
                        <div className="flex justify-center py-10">
                          <Loader2 className="w-8 h-8 animate-spin text-primary" />
                        </div>
                      ) : bellPendingList.length === 0 ? (
                        <p className="text-sm text-muted-foreground px-2 py-6 text-center">
                          {clientRequests.length === 0
                            ? "No client requests yet."
                            : "No pending requests. Accepted matters are listed under Accepted cases on the dashboard."}
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {bellPendingList.map((req) => (
                            <li
                              key={req.id}
                              className="rounded-lg border border-border p-3 text-left"
                            >
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div>
                                  <span className="font-medium text-foreground text-sm block">
                                    {req.clientName || "Client"}
                                  </span>
                                  {req.lawyerFullName && (
                                    <span className="text-[10px] text-muted-foreground">
                                      To: {req.lawyerFullName} (ID {req.lawyerId})
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0 bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                                  Pending
                                </span>
                              </div>
                              <div className="space-y-1.5 text-xs text-muted-foreground mb-2">
                                <div className="flex items-center gap-1.5">
                                  <Mail className="w-3.5 h-3.5 shrink-0" />
                                  <span className="break-all">
                                    {req.clientEmail}
                                  </span>
                                </div>
                                {req.clientPhone && (
                                  <div className="flex items-center gap-1.5">
                                    <Phone className="w-3.5 h-3.5 shrink-0" />
                                    <span>{req.clientPhone}</span>
                                  </div>
                                )}
                                {req.message && (
                                  <div className="flex items-start gap-1.5 mt-2 text-foreground">
                                    <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                    <span className="leading-relaxed">
                                      {req.message}
                                    </span>
                                  </div>
                                )}
                                <p className="text-[10px] pt-1 opacity-80">
                                  {req.createdAt
                                    ? new Date(req.createdAt).toLocaleString()
                                    : ""}
                                </p>
                              </div>
                              {req.status === "PENDING" && (
                                <div className="flex gap-2 mt-3">
                                  <button
                                    type="button"
                                    disabled={respondingId === req.id}
                                    onClick={() =>
                                      respondToRequest(req.id, "ACCEPT")
                                    }
                                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-green-600 text-white text-xs font-medium py-2 hover:bg-green-700 disabled:opacity-50"
                                  >
                                    {respondingId === req.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5" />
                                    )}
                                    Accept
                                  </button>
                                  <button
                                    type="button"
                                    disabled={respondingId === req.id}
                                    onClick={() =>
                                      respondToRequest(req.id, "REJECT")
                                    }
                                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-destructive text-destructive text-xs font-medium py-2 hover:bg-destructive/10 disabled:opacity-50"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    Deny
                                  </button>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div
                className="relative flex items-center gap-2 sm:gap-3 pl-4 border-l border-border"
                ref={profileRef}
              >
                <div className="text-right hidden sm:block min-w-0 max-w-[10rem] lg:max-w-xs">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {lawyerWelcomeName}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {lawyerInfo.enrollmentNo}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((o) => !o);
                    setNotificationsOpen(false);
                  }}
                  className="flex items-center gap-0.5 sm:gap-1 rounded-full p-1 hover:bg-muted transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30"
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  aria-label="Profile menu"
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 text-primary" />
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-muted-foreground hidden sm:block shrink-0 transition-transform ${profileOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {profileOpen && (
                  <div
                    className="absolute right-0 top-full mt-2 w-[min(calc(100vw-2rem),18rem)] rounded-xl border border-border bg-card shadow-lg z-[70] py-1 text-left"
                    role="menu"
                  >
                    <div className="px-4 py-3 border-b border-border">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                        Name
                      </p>
                      <p className="font-semibold text-sm text-foreground break-words">
                        {lawyerWelcomeName}
                      </p>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground mt-3 mb-1">
                        Username
                      </p>
                      <p className="text-xs text-foreground break-all">
                        {lawyerInfo.email || "—"}
                      </p>
                    </div>
                    <div className="px-4 py-3 flex gap-2 text-xs border-b border-border">
                      <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-muted-foreground" />
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">
                          Location
                        </p>
                        <p className="text-foreground leading-snug">
                          {profileLocationLabel}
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
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h2 className="text-3xl font-bold text-foreground mb-2">
            Welcome back, {lawyerWelcomeName}!
          </h2>
          <p className="text-muted-foreground">
            Here&apos;s what&apos;s happening with your cases today.
          </p>
        </motion.div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-card border border-border rounded-xl p-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">
                    {stat.label}
                  </p>
                  <p className="text-3xl font-bold text-foreground">
                    {stat.value}
                  </p>
                </div>
                <div
                  className={`w-12 h-12 ${stat.color} rounded-lg flex items-center justify-center`}
                >
                  <stat.icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-xl font-semibold text-foreground">
                  Your matters
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Search applies to pending requests and accepted cases.
                </p>
              </div>
              <div className="flex gap-3 w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-initial sm:min-w-[220px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search pending & accepted…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <button
                  type="button"
                  className="p-2 rounded-lg border border-border hover:bg-muted transition-colors shrink-0"
                  aria-label="Filter"
                >
                  <Filter className="w-5 h-5 text-foreground" />
                </button>
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="bg-card border border-border rounded-xl p-6"
            >
              <h3 className="text-lg font-semibold text-foreground mb-4">
                Pending client requests
              </h3>

              <div className="space-y-4">
                {requestsLoading && pendingRequestList.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
                    <Loader2 className="w-8 h-8 animate-spin" />
                    <p className="text-sm">Loading pending requests…</p>
                  </div>
                ) : pendingRequestList.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-12 border border-dashed border-border rounded-lg px-4">
                    No pending client requests. When you accept or decline from
                    the list or notifications, numbers and this list update
                    automatically.
                  </p>
                ) : (
                  pendingRequestList.map((req, index) => (
                    <motion.div
                      key={req.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="border border-border rounded-lg p-5 hover:shadow-md transition-shadow"
                    >
                      <div className="flex justify-between items-start gap-2 mb-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="text-xs font-semibold text-primary">
                              Request #{req.id}
                            </span>
                            <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                              Pending
                            </span>
                          </div>
                          <h4 className="font-semibold text-foreground text-lg">
                            {req.clientName || "Client"}
                          </h4>
                        </div>
                      </div>

                      <div className="space-y-2 text-sm text-muted-foreground mb-4">
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 shrink-0" />
                          <span className="break-all">{req.clientEmail}</span>
                        </div>
                        {req.clientPhone && (
                          <div className="flex items-center gap-2">
                            <Phone className="w-4 h-4 shrink-0" />
                            <span>{req.clientPhone}</span>
                          </div>
                        )}
                        {req.message && (
                          <div className="flex items-start gap-2 text-foreground">
                            <MessageSquare className="w-4 h-4 shrink-0 mt-0.5" />
                            <span className="leading-relaxed text-sm">
                              {req.message}
                            </span>
                          </div>
                        )}
                        <p className="text-[10px] pt-1">
                          {req.createdAt
                            ? new Date(req.createdAt).toLocaleString()
                            : ""}
                        </p>
                      </div>

                      <div className="flex gap-2 pt-3 border-t border-border">
                        <button
                          type="button"
                          disabled={respondingId === req.id}
                          onClick={() =>
                            respondToRequest(req.id, "ACCEPT")
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-green-600 text-white text-sm font-medium py-2.5 hover:bg-green-700 disabled:opacity-50"
                        >
                          {respondingId === req.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Check className="w-4 h-4" />
                          )}
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={respondingId === req.id}
                          onClick={() =>
                            respondToRequest(req.id, "REJECT")
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-destructive text-destructive text-sm font-medium py-2.5 hover:bg-destructive/10 disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          Decline
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.25 }}
              className="bg-card border border-border rounded-xl p-6"
            >
              <h3 className="text-lg font-semibold text-foreground mb-1">
                Accepted cases
              </h3>
              <p className="text-xs text-muted-foreground mb-4">
                Each accept writes one row to <span className="font-mono">case_acceptance</span>{" "}
                and a linked row in <span className="font-mono">case_info</span> (title, type,
                notes, court &amp; dates when you add them).
              </p>

              <div className="space-y-4">
                {acceptedCasesLoading && filteredAcceptedCases.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
                    <Loader2 className="w-8 h-8 animate-spin" />
                    <p className="text-sm">Loading accepted cases…</p>
                  </div>
                ) : filteredAcceptedCases.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-10 border border-dashed border-border rounded-lg px-4">
                    No accepted cases yet. Accept a pending request to create an
                    acceptance record and case file here.
                  </p>
                ) : (
                  filteredAcceptedCases.map((row, index) => (
                    <motion.div
                      key={`${row.acceptanceId}-${row.requestId}`}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.04 }}
                      className="border border-border rounded-lg bg-green-500/5 border-green-500/20"
                    >
                      <div className="px-4 py-2 bg-muted/50 border-b border-border flex flex-wrap items-center gap-2">
                        <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200">
                          Accepted matter
                        </span>
                        {row.caseInfoId == null && row.acceptanceId < 0 && (
                          <span className="text-[10px] text-amber-700 dark:text-amber-300">
                            Syncing with server…
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-4">
                        <div className="grid grid-cols-1 xl:grid-cols-[1fr_minmax(280px,380px)] gap-4 items-start">
                          <div className="rounded-lg border border-border bg-background/80 p-4">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-3">
                              Acceptance record (case_acceptance)
                            </p>
                            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
                              <div>
                                <dt className="text-muted-foreground">Acceptance ID</dt>
                                <dd className="font-mono text-foreground">
                                  {row.acceptanceId}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-muted-foreground">Client request ID</dt>
                                <dd className="font-mono text-foreground">
                                  {row.requestId}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-muted-foreground">Lawyer ID</dt>
                                <dd className="font-mono text-foreground">{row.lawyerId}</dd>
                              </div>
                              <div>
                                <dt className="text-muted-foreground">Accepted at</dt>
                                <dd className="text-foreground">
                                  {formatIsoDateTime(row.acceptedAt)}
                                </dd>
                              </div>
                              <div className="sm:col-span-2">
                                <dt className="text-muted-foreground">Client (snapshot)</dt>
                                <dd className="text-foreground font-medium">
                                  {row.clientName || "—"}
                                </dd>
                              </div>
                              <div className="sm:col-span-2 flex items-start gap-2">
                                <Mail className="w-3.5 h-3.5 shrink-0 mt-0.5 text-muted-foreground" />
                                <dd className="break-all">{row.clientEmail}</dd>
                              </div>
                              {row.clientPhone && (
                                <div className="sm:col-span-2 flex items-center gap-2">
                                  <Phone className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                                  <dd>{row.clientPhone}</dd>
                                </div>
                              )}
                            </dl>
                            <div className="mt-4 pt-3 border-t border-border space-y-2">
                              {/* AI Review button */}
                              <button
                                type="button"
                                disabled={
                                  lawyerId == null ||
                                  reviewLoadingId === row.requestId ||
                                  vakalatnamaApprovalListLoading ||
                                  !vakalatnamaClientApprovedByRequest[row.requestId]
                                }
                                onClick={() => {
                                  if (reviewOpenByRequest[row.requestId] && reviewResultByRequest[row.requestId]) {
                                    // Toggle off if already showing results
                                    setReviewOpenByRequest((prev) => ({
                                      ...prev,
                                      [row.requestId]: false,
                                    }));
                                  } else {
                                    void runAiReview(row.requestId);
                                  }
                                }}
                                title={
                                  vakalatnamaClientApprovedByRequest[row.requestId]
                                    ? "Run AI review on approved Vakalatnama fields"
                                    : "Available after the client approves Vakalatnama details"
                                }
                                className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-2 text-xs font-medium hover:bg-amber-500/20 disabled:opacity-50"
                              >
                                {reviewLoadingId === row.requestId ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Bot className="w-4 h-4" />
                                )}
                                {reviewOpenByRequest[row.requestId] && reviewResultByRequest[row.requestId]
                                  ? "Hide AI Review"
                                  : "AI Review"}
                              </button>
                              <button
                                type="button"
                                disabled={
                                  lawyerId == null ||
                                  vakalatnamaLoadingId === row.requestId ||
                                  vakalatnamaApprovalListLoading ||
                                  !vakalatnamaClientApprovedByRequest[row.requestId]
                                }
                                onClick={() => void generateVakalatnamaPdf(row.requestId)}
                                title={
                                  vakalatnamaClientApprovedByRequest[row.requestId]
                                    ? "Download PDF (Vedant)"
                                    : "Available after the client approves Vakalatnama details on their dashboard"
                                }
                                className="inline-flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 text-primary px-3 py-2 text-xs font-medium hover:bg-primary/15 disabled:opacity-50"
                              >
                                {vakalatnamaLoadingId === row.requestId ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <FileText className="w-4 h-4" />
                                )}
                                Download Vakalatnama PDF
                              </button>
                              {!vakalatnamaApprovalListLoading &&
                                !vakalatnamaClientApprovedByRequest[row.requestId] && (
                                  <p className="text-[11px] text-muted-foreground leading-snug">
                                    The client must tap{" "}
                                    <span className="font-medium text-foreground">
                                      Approve for lawyer
                                    </span>{" "}
                                    on their case chat (Vakalatnama section) before you can
                                    download.
                                  </p>
                                )}
                              {vakalatnamaFeedback?.requestId === row.requestId &&
                                vakalatnamaLoadingId == null && (
                                  <p className="text-[11px] text-muted-foreground leading-snug">
                                    {vakalatnamaFeedback.text}
                                  </p>
                                )}
                              {/* AI Review panel */}
                              {reviewOpenByRequest[row.requestId] && (
                                <VakalatnamaAiReviewPanel
                                  fieldReviews={reviewResultByRequest[row.requestId]?.field_reviews ?? []}
                                  summary={reviewResultByRequest[row.requestId]?.summary ?? ""}
                                  overallConfidence={reviewResultByRequest[row.requestId]?.overall_confidence ?? 0}
                                  loading={reviewLoadingId === row.requestId}
                                  error={reviewErrorByRequest[row.requestId] ?? null}
                                  onNotifyClient={() => void notifyClientViaChat(row.requestId)}
                                  notifying={notifyingId === row.requestId}
                                  fieldsNeedingAttention={
                                    reviewResultByRequest[row.requestId]?.fields_needing_attention ?? []
                                  }
                                />
                              )}
                            </div>
                          </div>

                          <div className="rounded-lg border border-border bg-card flex flex-col min-h-[300px] max-h-[min(520px,56vh)] overflow-hidden shadow-sm xl:sticky xl:top-4">
                            <div className="px-3 py-2.5 border-b border-border bg-muted/40 shrink-0">
                              <p className="text-xs font-semibold text-foreground flex items-center gap-2">
                                <MessageSquare className="w-4 h-4 text-primary" />
                                Chat with client
                              </p>
                              <p className="text-[10px] text-muted-foreground mt-1 leading-snug">
                                Messages from the client (including Vakalatnama requests)
                                appear here. Replies are visible on the client dashboard.
                              </p>
                              <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                                <Lock className="w-3 h-3 shrink-0" />
                                Encrypted at rest (AES-256) and in transit (HTTPS).
                              </p>
                            </div>
                            <div
                              ref={(el) => {
                                lawyerChatScrollRefs.current[row.requestId] = el;
                              }}
                              className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[140px]"
                            >
                              {(lawyerChatByRequest[row.requestId] ?? []).length ===
                                0 && (
                                <p className="text-[11px] text-muted-foreground text-center py-6 px-1">
                                  No messages yet. When the client sends a message about
                                  their case or Vakalatnama, it will show here.
                                </p>
                              )}
                              {(lawyerChatByRequest[row.requestId] ?? []).map((m) => (
                                <div
                                  key={m.id}
                                  className={`flex ${m.senderRole === "LAWYER" ? "justify-end" : "justify-start"}`}
                                >
                                  <div
                                    className={`max-w-[92%] rounded-lg px-3 py-2 text-xs ${
                                      m.senderRole === "LAWYER"
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-muted text-foreground"
                                    }`}
                                  >
                                    <p className="whitespace-pre-wrap break-words">
                                      {m.body}
                                    </p>
                                    <p
                                      className={`text-[10px] mt-1 ${
                                        m.senderRole === "LAWYER"
                                          ? "text-primary-foreground/80"
                                          : "text-muted-foreground"
                                      }`}
                                    >
                                      {m.senderRole === "CLIENT" ? "Client" : "You"} ·{" "}
                                      {m.createdAt
                                        ? new Date(m.createdAt).toLocaleString()
                                        : ""}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="p-2 border-t border-border flex gap-2 shrink-0 bg-background/80">
                              <input
                                type="text"
                                value={lawyerChatInputByRequest[row.requestId] ?? ""}
                                onChange={(e) =>
                                  setLawyerChatInputByRequest((prev) => ({
                                    ...prev,
                                    [row.requestId]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    void sendLawyerChatMessage(row.requestId);
                                  }
                                }}
                                placeholder="Reply to client…"
                                className="flex-1 min-w-0 rounded-md border border-border bg-background px-2.5 py-2 text-xs"
                                disabled={lawyerId == null}
                              />
                              <button
                                type="button"
                                disabled={
                                  lawyerId == null ||
                                  lawyerChatSendingId === row.requestId ||
                                  !(lawyerChatInputByRequest[row.requestId] ?? "").trim()
                                }
                                onClick={() => void sendLawyerChatMessage(row.requestId)}
                                className="shrink-0 rounded-md bg-primary text-primary-foreground px-3 py-2 text-xs font-medium hover:bg-primary/90 disabled:opacity-50"
                              >
                                {lawyerChatSendingId === row.requestId ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  "Send"
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-lg border border-border bg-card p-4">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-3">
                            Case file (case_info)
                          </p>
                          {row.caseInfoId == null ? (
                            <p className="text-xs text-muted-foreground">
                              Case file row will appear after the server saves{" "}
                              <span className="font-mono">case_info</span>.
                            </p>
                          ) : (
                            <>
                              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs mb-3">
                                <div>
                                  <dt className="text-muted-foreground">Case info ID</dt>
                                  <dd className="font-mono text-foreground">
                                    {row.caseInfoId}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-muted-foreground">Status</dt>
                                  <dd className="text-foreground">
                                    {row.caseStatus ?? "—"}
                                  </dd>
                                </div>
                                <div className="sm:col-span-2">
                                  <dt className="text-muted-foreground">Title</dt>
                                  <dd className="text-foreground font-medium">
                                    {row.caseTitle ?? "—"}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-muted-foreground">Type</dt>
                                  <dd className="text-foreground">
                                    {row.caseType ?? "—"}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-muted-foreground">Court</dt>
                                  <dd className="text-foreground">
                                    {row.courtName ?? "—"}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-muted-foreground">Filing date</dt>
                                  <dd className="text-foreground">
                                    {row.filingDate ?? "—"}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-muted-foreground">Next hearing</dt>
                                  <dd className="text-foreground">
                                    {row.nextHearingDate
                                      ? `${formatHearingDate(row.nextHearingDate)}${row.nextHearingTime ? ` · ${formatHearingTime(row.nextHearingTime)}` : ""}`
                                      : "—"}
                                  </dd>
                                </div>
                              </dl>
                              <div className="rounded-md border border-dashed border-primary/30 bg-primary/5 p-3 mb-3 space-y-3">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                                  Schedule upcoming hearing (client-wise)
                                </p>
                                {row.acceptanceId <= 0 ? (
                                  <p className="text-xs text-muted-foreground">
                                    Hearing can be scheduled after the case is saved on the server.
                                  </p>
                                ) : (
                                  <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      <label className="text-xs">
                                        <span className="text-muted-foreground block mb-1">
                                          Hearing date *
                                        </span>
                                        <input
                                          type="date"
                                          value={getHearingDraft(row).date}
                                          onChange={(e) =>
                                            updateHearingDraft(row.acceptanceId, {
                                              date: e.target.value,
                                            })
                                          }
                                          className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs"
                                        />
                                      </label>
                                      <label className="text-xs">
                                        <span className="text-muted-foreground block mb-1">
                                          Time
                                        </span>
                                        <input
                                          type="time"
                                          value={getHearingDraft(row).time}
                                          onChange={(e) =>
                                            updateHearingDraft(row.acceptanceId, {
                                              time: e.target.value,
                                            })
                                          }
                                          className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs"
                                        />
                                      </label>
                                      <label className="text-xs sm:col-span-2">
                                        <span className="text-muted-foreground block mb-1">
                                          Court / venue
                                        </span>
                                        <input
                                          type="text"
                                          value={getHearingDraft(row).court}
                                          onChange={(e) =>
                                            updateHearingDraft(row.acceptanceId, {
                                              court: e.target.value,
                                            })
                                          }
                                          placeholder="e.g. District Court, Mumbai"
                                          className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs"
                                        />
                                      </label>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={
                                        lawyerId == null ||
                                        hearingSavingId === row.acceptanceId
                                      }
                                      onClick={() => void saveClientHearing(row)}
                                      className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-3 py-2 text-xs font-medium hover:opacity-90 disabled:opacity-50"
                                    >
                                      {hearingSavingId === row.acceptanceId ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                      ) : (
                                        <Calendar className="w-4 h-4" />
                                      )}
                                      Save hearing
                                    </button>
                                  </>
                                )}
                              </div>
                              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs mb-3">
                                <div className="sm:col-span-2">
                                  <dt className="text-muted-foreground">
                                    Case file created / updated
                                  </dt>
                                  <dd className="text-foreground">
                                    {row.caseInfoUpdatedAt
                                      ? `${formatIsoDateTime(row.caseInfoCreatedAt)} · ${formatIsoDateTime(row.caseInfoUpdatedAt)}`
                                      : formatIsoDateTime(row.caseInfoCreatedAt)}
                                  </dd>
                                </div>
                              </dl>
                              {row.description && (
                                <div className="flex items-start gap-2 text-foreground text-xs pt-3 border-t border-border">
                                  <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <div>
                                    <span className="text-muted-foreground block text-[10px] mb-0.5">
                                      Description / notes
                                    </span>
                                    <span className="leading-relaxed">{row.description}</span>
                                  </div>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          </div>

          {/* Sidebar - Upcoming Hearings & Documents */}
          <div className="space-y-6">
            {/* Upcoming Hearings */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-card border border-border rounded-xl p-6"
            >
              <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                Upcoming Hearings
              </h3>
              <div className="space-y-3">
                {upcomingHearings.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No upcoming hearings scheduled. Set a date under each accepted
                    client&apos;s case file.
                  </p>
                ) : (
                  upcomingHearings.map((hearing) => (
                    <div
                      key={hearing.acceptanceId}
                      className="p-3 bg-muted rounded-lg"
                    >
                      <div className="flex items-start justify-between mb-2 gap-2">
                        <span className="text-xs font-semibold text-primary line-clamp-2">
                          {hearing.caseLabel}
                        </span>
                        {hearing.time ? (
                          <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatHearingTime(hearing.time)}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        {hearing.client}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatHearingDate(hearing.date)}
                      </p>
                      {hearing.court ? (
                        <p className="text-xs text-muted-foreground mt-1 flex items-start gap-1">
                          <MapPin className="w-3 h-3 shrink-0 mt-0.5" />
                          {hearing.court}
                        </p>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </motion.div>

            {/* Recent Documents */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 }}
              className="bg-card border border-border rounded-xl p-6"
            >
              <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                Recent Documents
              </h3>
              <div className="space-y-3">
                {downloadedDocuments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No documents downloaded yet. Vakalatnama PDFs you download from
                    active cases will appear here.
                  </p>
                ) : (
                  downloadedDocuments.map((doc) => (
                    <div
                      key={`${doc.requestId}-${doc.fileName}-${doc.downloadedAt}`}
                      className="flex items-center justify-between p-3 bg-muted rounded-lg"
                    >
                      <div className="flex-1 min-w-0 pr-2">
                        <p className="text-sm font-medium text-foreground truncate">
                          {doc.fileName}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {doc.clientName}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {formatIsoDateTime(doc.downloadedAt)}
                        </p>
                      </div>
                      <span className="text-xs px-2 py-1 bg-background rounded font-medium text-foreground shrink-0">
                        {doc.type}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      <AiChatFab audienceLabel="Lawyer" />
    </div>
  );
}
