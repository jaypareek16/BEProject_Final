import { NextResponse } from "next/server"
import { rateLimitResponse } from "@/lib/rate-limit"

/** Server-side proxy avoids browser CORS issues when calling the Spring app. */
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
    const res = await fetch(`${BACKEND.replace(/\/$/, "")}/clientRegistration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })

    const text = await res.text()
    const contentType =
      res.headers.get("Content-Type") ?? "application/json; charset=utf-8"

    // Do not forward backend 404 as HTTP 404 — the browser would confuse it with a missing Next route.
    if (res.status === 404) {
      return NextResponse.json(
        {
          error:
            "Java backend returned 404 for POST /clientRegistration. Start Lawyer_Registration_backend on port 8081 (mvn spring-boot:run from that project). If another app is using 8081, stop it or change server.port.",
        },
        { status: 502 }
      )
    }

    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": contentType },
    })
  } catch (e) {
    console.error("[register-client proxy]", e)
    return NextResponse.json(
      {
        error:
          "Could not reach the registration server. Start the Spring Boot app (Lawyer_Registration_backend) on port 8081 and check PostgreSQL.",
      },
      { status: 502 }
    )
  }
}
