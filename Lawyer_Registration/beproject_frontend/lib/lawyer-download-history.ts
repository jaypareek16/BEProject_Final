export type LawyerDownloadedDocument = {
  requestId: number
  fileName: string
  clientName: string
  downloadedAt: string
  type: "PDF"
}

const STORAGE_PREFIX = "lawyerDownloadedDocuments"
const MAX_ENTRIES = 50

function storageKey(lawyerId: number): string {
  return `${STORAGE_PREFIX}:${lawyerId}`
}

export function loadLawyerDownloads(lawyerId: number): LawyerDownloadedDocument[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(storageKey(lawyerId))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is LawyerDownloadedDocument =>
          item != null &&
          typeof item === "object" &&
          typeof (item as LawyerDownloadedDocument).requestId === "number" &&
          typeof (item as LawyerDownloadedDocument).fileName === "string" &&
          typeof (item as LawyerDownloadedDocument).downloadedAt === "string"
      )
      .sort(
        (a, b) =>
          new Date(b.downloadedAt).getTime() - new Date(a.downloadedAt).getTime()
      )
  } catch {
    return []
  }
}

export function recordLawyerDownload(
  lawyerId: number,
  entry: Omit<LawyerDownloadedDocument, "downloadedAt"> & { downloadedAt?: string }
): LawyerDownloadedDocument[] {
  const record: LawyerDownloadedDocument = {
    ...entry,
    downloadedAt: entry.downloadedAt ?? new Date().toISOString(),
    type: "PDF",
  }
  const existing = loadLawyerDownloads(lawyerId).filter(
    (d) => !(d.requestId === record.requestId && d.fileName === record.fileName)
  )
  const next = [record, ...existing].slice(0, MAX_ENTRIES)
  if (typeof window !== "undefined") {
    localStorage.setItem(storageKey(lawyerId), JSON.stringify(next))
  }
  return next
}
