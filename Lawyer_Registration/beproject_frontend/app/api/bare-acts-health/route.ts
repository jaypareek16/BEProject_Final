import { NextResponse } from "next/server"
import { getBareActsBotUrl } from "@/lib/bare-acts-bot-url"

/** Proxies GET /api/health from BE_project_bot (Flask `api_server.py`). */
export async function GET() {
  try {
    const res = await fetch(`${getBareActsBotUrl()}/api/health`, {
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
    console.error("[bare-acts-health]", e)
    return NextResponse.json(
      {
        ok: false,
        error: "Assistant service unreachable.",
      },
      { status: 502 }
    )
  }
}
