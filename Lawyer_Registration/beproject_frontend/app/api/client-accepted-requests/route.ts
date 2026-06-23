import { NextRequest, NextResponse } from "next/server"

const BACKEND =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const clientEmail = request.nextUrl.searchParams.get("clientEmail")
  if (!clientEmail) {
    return NextResponse.json({ error: "clientEmail is required" }, { status: 400 })
  }

  try {
    const res = await fetch(
      `${BACKEND.replace(/\/$/, "")}/Lawyers/clientAcceptedRequests?clientEmail=${encodeURIComponent(clientEmail)}`,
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
    console.error("[client-accepted-requests]", e)
    return NextResponse.json(
      { error: "Could not reach backend on port 8081." },
      { status: 502 }
    )
  }
}
