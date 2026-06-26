"use client"

import { motion } from "framer-motion"
import { useRouter } from "next/navigation"
import { useState } from "react"
import Link from "next/link"
import { Loader2, Lock, Scale, User } from "lucide-react"
import { validateLogin } from "@/lib/auth-validation"

type Role = "client" | "lawyer"

export default function HomeLoginPage() {
  const router = useRouter()
  const [role, setRole] = useState<Role>("client")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const validationError = validateLogin(email, password)
    if (validationError) {
      setError(validationError)
      return
    }

    setLoading(true)

    const payload = { email: email.trim(), password }

    try {
      const url =
        role === "client" ? "/api/login-client" : "/api/login-lawyer"
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const raw = await response.text()
      if (!response.ok) {
        let detail = raw
        try {
          const j = JSON.parse(raw) as { error?: string }
          detail = j.error ?? raw
        } catch {
          /* plain text */
        }
        throw new Error(detail || `Login failed (${response.status})`)
      }

      const data = raw ? JSON.parse(raw) : null

      if (role === "client") {
        sessionStorage.setItem(
          "clientAuth",
          JSON.stringify({
            id: data?.id,
            email: data?.email,
            fullName: data?.fullName,
            city: data?.city,
            state: data?.state,
            role: "client",
          })
        )
        router.push("/clientDashboard")
      } else {
        sessionStorage.setItem(
          "lawyerAuth",
          JSON.stringify({
            lawyer_id: data?.lawyer_id,
            email: data?.email,
            fullName: data?.fullName,
            role: "lawyer",
          })
        )
        router.push("/lawyerSuccessfulRegistration")
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Login failed. Please try again."
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="bg-card border border-border rounded-2xl shadow-sm p-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Lock className="w-5 h-5 text-primary" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-center tracking-tight mb-1">
            Sign in
          </h1>
          <p className="text-sm text-muted-foreground text-center mb-8">
            Choose who you are signing in as, then enter your credentials.
          </p>

          <form
            onSubmit={handleSubmit}
            className="space-y-5"
            autoComplete="off"
          >
            <div className="space-y-2">
              <label
                htmlFor="role"
                className="text-sm font-medium text-foreground"
              >
                I am logging in as
              </label>
              <div className="relative">
                <select
                  id="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className="w-full appearance-none rounded-xl border border-border bg-background px-4 py-3 pr-10 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary cursor-pointer"
                >
                  <option value="client">Client</option>
                  <option value="lawyer">Lawyer</option>
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 flex gap-1 text-muted-foreground">
                  {role === "client" ? (
                    <User className="w-4 h-4" />
                  ) : (
                    <Scale className="w-4 h-4" />
                  )}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {role === "client"
                  ? "Access your dashboard and lawyer requests."
                  : "Access your lawyer dashboard after bar enrollment."}
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                Email
              </label>
              <input
                id="email"
                name="login-email"
                type="email"
                autoComplete="off"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25"
                data-lpignore="true"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium">
                Password
              </label>
              <input
                id="password"
                name="login-password"
                type="password"
                autoComplete="off"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25"
                data-1p-ignore
                data-lpignore="true"
              />
            </div>

            {error && (
              <p className="text-sm text-destructive rounded-lg bg-destructive/10 px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-3 text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Don&apos;t have an account?{" "}
            <Link
              href="/registration"
              className="text-primary font-medium hover:underline underline-offset-2"
            >
              Create one
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
