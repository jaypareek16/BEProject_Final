import { NextRequest, NextResponse } from "next/server"

const BACKEND =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081"

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ requestId: string }> }
) {
  const { requestId: rid } = await context.params
  const requestId = Number(rid)
  if (Number.isNaN(requestId)) {
    return NextResponse.json({ error: "Invalid requestId" }, { status: 400 })
  }

  const clientEmail = request.nextUrl.searchParams.get("clientEmail")
  const lawyerId = request.nextUrl.searchParams.get("lawyerId")

  let url: string
  if (clientEmail) {
    url = `${BACKEND.replace(/\/$/, "")}/Lawyers/requests/${requestId}/vakalatnama/client?clientEmail=${encodeURIComponent(clientEmail)}`
  } else if (lawyerId) {
    url = `${BACKEND.replace(/\/$/, "")}/Lawyers/requests/${requestId}/vakalatnama?lawyerId=${encodeURIComponent(lawyerId)}`
  } else {
    return NextResponse.json(
      { error: "Provide clientEmail or lawyerId query param" },
      { status: 400 }
    )
  }

  try {
    const res = await fetch(url, { cache: "no-store" })
    const text = await res.text()
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "application/json",
      },
    })
  } catch (e) {
    console.error("[vakalatnama GET]", e)
    return NextResponse.json({ error: "Could not reach Java backend." }, { status: 502 })
  }
}
