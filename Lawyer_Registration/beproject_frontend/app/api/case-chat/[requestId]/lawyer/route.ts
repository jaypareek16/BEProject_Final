import { NextRequest, NextResponse } from "next/server"
import { rateLimitResponse } from "@/lib/rate-limit"

const BACKEND =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081"

export const dynamic = "force-dynamic"

type RouteCtx = { params: Promise<{ requestId: string }> }

export async function GET(request: NextRequest, context: RouteCtx) {
  const { requestId } = await context.params
  const lawyerId = request.nextUrl.searchParams.get("lawyerId")
  if (!lawyerId) {
    return NextResponse.json({ error: "lawyerId is required" }, { status: 400 })
  }

  try {
    const res = await fetch(
      `${BACKEND.replace(/\/$/, "")}/Lawyers/requests/${encodeURIComponent(requestId)}/lawyer-chat?lawyerId=${encodeURIComponent(lawyerId)}`,
      { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" }
    )
    const text = await res.text()
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    })
  } catch (e) {
    console.error("[case-chat lawyer GET]", e)
    return NextResponse.json(
      { error: "Could not reach backend on port 8081." },
      { status: 502 }
    )
  }
}

export async function POST(request: NextRequest, context: RouteCtx) {
  const limited = rateLimitResponse(request, "write")
  if (limited) return limited

  const { requestId } = await context.params
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  try {
    const res = await fetch(
      `${BACKEND.replace(/\/$/, "")}/Lawyers/requests/${encodeURIComponent(requestId)}/lawyer-chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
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
    console.error("[case-chat lawyer POST]", e)
    return NextResponse.json(
      { error: "Could not reach backend on port 8081." },
      { status: 502 }
    )
  }
}
