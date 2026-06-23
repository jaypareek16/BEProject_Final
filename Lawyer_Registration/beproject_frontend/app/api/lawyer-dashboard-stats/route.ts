import { NextRequest, NextResponse } from "next/server"

const BACKEND =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081"

/** Always hit Spring — stats must refresh after accept/reject. */
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const lawyerId = request.nextUrl.searchParams.get("lawyerId")
  if (!lawyerId) {
    return NextResponse.json({ error: "lawyerId is required" }, { status: 400 })
  }

  try {
    const res = await fetch(
      `${BACKEND.replace(/\/$/, "")}/Lawyers/dashboard-stats?lawyerId=${encodeURIComponent(lawyerId)}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      }
    )
    const text = await res.text()
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    })
  } catch (e) {
    console.error("[lawyer-dashboard-stats]", e)
    return NextResponse.json(
      { error: "Could not reach backend on port 8081." },
      { status: 502 }
    )
  }
}
