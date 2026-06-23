import { NextRequest, NextResponse } from "next/server"
import { getVedantServiceUrl } from "@/lib/vedant-service-url"

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  if (!id) {
    return NextResponse.json({ error: "Missing pdf id" }, { status: 400 })
  }

  try {
    const res = await fetch(`${getVedantServiceUrl()}/api/pdf/${encodeURIComponent(id)}`, {
      cache: "no-store",
    })
    const buf = await res.arrayBuffer()
    return new NextResponse(buf, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "application/pdf",
        "Content-Disposition":
          res.headers.get("Content-Disposition") ?? `inline; filename="vakalatnama-${id}.pdf"`,
      },
    })
  } catch (e) {
    console.error("[vedant/pdf]", e)
    return NextResponse.json({ error: "Could not fetch PDF from Vedant service." }, { status: 502 })
  }
}
