import { NextResponse } from "next/server"
import { rateLimitResponse } from "@/lib/rate-limit"

const BACKEND =
  process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081"

export async function POST(request: Request) {
  const limited = rateLimitResponse(request, "auth")
  if (limited) return limited

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  try {
    const res = await fetch(`${BACKEND.replace(/\/$/, "")}/Lawyers/lawyerRegistrate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })

    const text = await res.text()
    const contentType =
      res.headers.get("Content-Type") ?? "application/json; charset=utf-8"

    if (res.status === 404) {
      return NextResponse.json(
        {
          error:
            "Java backend returned 404 for POST /Lawyers/lawyerRegistrate. Start Lawyer_Registration_backend on port 8081. If phoneAndEmail or another app is bound to 8081, change its port.",
        },
        { status: 502 }
      )
    }

    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": contentType },
    })
  } catch (e) {
    console.error("[register-lawyer proxy]", e)
    return NextResponse.json(
      {
        error:
          "Could not reach the lawyer registration server. Start Lawyer_Registration_backend on port 8081 (not phoneAndEmail).",
      },
      { status: 502 }
    )
  }
}
