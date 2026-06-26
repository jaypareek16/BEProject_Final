import { NextRequest, NextResponse } from "next/server"
import { rateLimitResponse } from "@/lib/rate-limit"

const BACKEND =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081"

export async function POST(request: NextRequest) {
  const limited = rateLimitResponse(request, "write")
  if (limited) return limited

  let body: {
    acceptanceId?: number
    lawyerId?: number
    nextHearingDate?: string
    nextHearingTime?: string
    courtName?: string
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const acceptanceId = body.acceptanceId
  const lawyerId = body.lawyerId
  if (acceptanceId == null || lawyerId == null) {
    return NextResponse.json(
      { error: "acceptanceId and lawyerId are required" },
      { status: 400 }
    )
  }

  try {
    const res = await fetch(
      `${BACKEND.replace(/\/$/, "")}/Lawyers/accepted-cases/${acceptanceId}/hearing`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          lawyerId,
          nextHearingDate: body.nextHearingDate ?? "",
          nextHearingTime: body.nextHearingTime ?? "",
          courtName: body.courtName ?? "",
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
    console.error("[lawyer-set-hearing]", e)
    return NextResponse.json(
      { error: "Could not reach backend on port 8081." },
      { status: 502 }
    )
  }
}
