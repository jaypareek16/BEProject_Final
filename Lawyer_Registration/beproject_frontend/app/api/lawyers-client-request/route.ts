import { NextResponse } from "next/server"
import { rateLimitResponse } from "@/lib/rate-limit"

const BACKEND =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081"

/** Proxies client → lawyer case requests to Spring (avoids browser CORS). */
export async function POST(request: Request) {
  const limited = rateLimitResponse(request, "write")
  if (limited) return limited

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  try {
    const res = await fetch(`${BACKEND.replace(/\/$/, "")}/Lawyers/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    const text = await res.text()
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "application/json",
      },
    })
  } catch (e) {
    console.error("[lawyers-client-request]", e)
    return NextResponse.json(
      { error: "Could not reach backend on port 8081." },
      { status: 502 }
    )
  }
}
