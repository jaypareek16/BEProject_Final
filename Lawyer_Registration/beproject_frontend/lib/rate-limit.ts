import { NextResponse } from "next/server"

type RateLimitGroup = "auth" | "write" | "ai"

const WINDOW_MS = 60_000

const LIMITS: Record<RateLimitGroup, number> = {
  auth: 10,
  write: 50,
  ai: 50,
}

type Bucket = {
  count: number
  resetAt: number
}

const store = new Map<string, Bucket>()

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown"
  }
  const realIp = request.headers.get("x-real-ip")
  if (realIp) {
    return realIp.trim()
  }
  return "unknown"
}

/** Returns a 429 response when limited, otherwise null (request may proceed). */
export function rateLimitResponse(
  request: Request,
  group: RateLimitGroup
): NextResponse | null {
  if (process.env.RATE_LIMIT_ENABLED === "false") {
    return null
  }

  const limit = LIMITS[group]
  const key = `${group}:${getClientIp(request)}`
  const now = Date.now()

  let bucket = store.get(key)
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + WINDOW_MS }
    store.set(key, bucket)
  }

  bucket.count += 1
  if (bucket.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
    return NextResponse.json(
      { error: "Too many requests. Please try again in a minute." },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfter) },
      }
    )
  }

  return null
}
