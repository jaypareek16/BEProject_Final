import { NextRequest, NextResponse } from "next/server"
import { getVedantServiceUrl } from "@/lib/vedant-service-url"
import { rateLimitResponse } from "@/lib/rate-limit"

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
    const res = await fetch(`${getVedantServiceUrl()}/api/generate-pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    })
    const text = await res.text()
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "application/json",
      },
    })
  } catch (e) {
    console.error("[vedant/generate-pdf]", e)
    return NextResponse.json(
      { error: "Could not reach Vedant PDF service (port 3001)." },
      { status: 502 }
    )
  }
}
