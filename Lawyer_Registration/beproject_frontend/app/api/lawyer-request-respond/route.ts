import { NextResponse } from "next/server"
import { rateLimitResponse } from "@/lib/rate-limit"

const BACKEND =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081"

export async function POST(request: Request) {
  const limited = rateLimitResponse(request, "write")
  if (limited) return limited

  let body: { requestId?: number; lawyerId?: number; decision?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const requestId = body.requestId
  const lawyerId = body.lawyerId
  const decision = body.decision
  if (requestId == null || lawyerId == null || !decision) {
    return NextResponse.json(
      { error: "requestId, lawyerId, and decision are required" },
      { status: 400 }
    )
  }

  try {
    const res = await fetch(
      `${BACKEND.replace(/\/$/, "")}/Lawyers/requests/${requestId}/respond`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lawyerId, decision }),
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
    console.error("[lawyer-request-respond]", e)
    return NextResponse.json(
      { error: "Could not reach backend on port 8081." },
      { status: 502 }
    )
  }
}
