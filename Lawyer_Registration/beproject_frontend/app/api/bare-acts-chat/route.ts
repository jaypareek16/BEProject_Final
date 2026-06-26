import { NextRequest, NextResponse } from "next/server"
import { getBareActsBotUrl } from "@/lib/bare-acts-bot-url"
import { rateLimitResponse } from "@/lib/rate-limit"

/**
 * BE_project_bot (`vedant_project/BE_project_bot/api_server.py`):
 * - POST /api/chat — JSON `{ message }` → `text/event-stream` (tokens + sources) or JSON error.
 */
export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const limited = rateLimitResponse(request, "ai")
  if (limited) return limited

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  try {
    const res = await fetch(`${getBareActsBotUrl()}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    })

    if (!res.ok) {
      const text = await res.text()
      return new NextResponse(text, {
        status: res.status,
        headers: {
          "Content-Type": res.headers.get("Content-Type") ?? "application/json",
        },
      })
    }

    return new Response(res.body, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "text/event-stream",
        "Cache-Control": "no-store",
      },
    })
  } catch (e) {
    console.error("[bare-acts-chat]", e)
    return NextResponse.json(
      {
        error: "The assistant service is temporarily unavailable. Please try again later.",
      },
      { status: 502 }
    )
  }
}
