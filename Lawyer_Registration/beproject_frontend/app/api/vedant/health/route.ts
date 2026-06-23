import { NextResponse } from "next/server"
import { getVedantServiceUrl } from "@/lib/vedant-service-url"

/** Proxies GET /api/health on the Vedant service — use to verify connectivity. */
export async function GET() {
  try {
    const res = await fetch(`${getVedantServiceUrl()}/api/health`, {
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
    console.error("[vedant/health]", e)
    return NextResponse.json(
      {
        ok: false,
        error:
          "Could not reach Vakalatnama API (port 3001). Start temlet_filler-new_branch dev:backend.",
      },
      { status: 502 }
    )
  }
}
