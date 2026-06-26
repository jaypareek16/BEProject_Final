import { NextRequest, NextResponse } from "next/server"
import { rateLimitResponse } from "@/lib/rate-limit"

const BACKEND =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081"

export async function POST(request: NextRequest) {
  const limited = rateLimitResponse(request, "write")
  if (limited) return limited

  let body: { requestId?: number; clientEmail?: string; extractedData?: Record<string, unknown> }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const requestId = body.requestId
  if (requestId == null) {
    return NextResponse.json({ error: "requestId is required" }, { status: 400 })
  }

  try {
    const res = await fetch(
      `${BACKEND.replace(/\/$/, "")}/Lawyers/requests/${requestId}/vakalatnama/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          clientEmail: body.clientEmail,
          extractedData: body.extractedData,
        }),
        cache: "no-store",
      }
    )
    const text = await res.text()
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "application/json",
      },
    })
  } catch (e) {
    console.error("[vakalatnama/approve]", e)
    return NextResponse.json({ error: "Could not reach Java backend." }, { status: 502 })
  }
}
