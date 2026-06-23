import Link from "next/link"
import { Scale, User, ChevronRight } from "lucide-react"

export default function RegistrationHubPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <p className="text-center text-sm text-muted-foreground mb-6">
          <Link
            href="/"
            className="text-primary font-medium underline-offset-4 hover:underline"
          >
            ← Back to sign in
          </Link>
        </p>

        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold tracking-tight mb-3">
            Registration Portal
          </h1>
          <p className="text-muted-foreground text-lg">
            Choose your registration type to get started
          </p>
          <p className="text-sm text-muted-foreground mt-4">
            Already have an account?{" "}
            <Link
              href="/"
              className="text-primary font-medium underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            href="/lawyerRegistration"
            className="bg-card border border-border rounded-2xl shadow-sm p-8 cursor-pointer transition-all hover:shadow-md hover:scale-[1.02] group block no-underline text-inherit"
          >
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                <Scale className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-semibold text-foreground mb-2">
                Lawyer Registration
              </h2>
              <p className="text-muted-foreground text-sm mb-6">
                Register your professional credentials and bar council enrollment
              </p>
              <span className="flex items-center gap-2 text-primary font-medium text-sm group-hover:gap-3 transition-all">
                Get Started
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </Link>

          <Link
            href="/clientRegistration"
            className="bg-card border border-border rounded-2xl shadow-sm p-8 cursor-pointer transition-all hover:shadow-md hover:scale-[1.02] group block no-underline text-inherit"
          >
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                <User className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-semibold text-foreground mb-2">
                Client Registration
              </h2>
              <p className="text-muted-foreground text-sm mb-6">
                Create your account to access legal services and consultations
              </p>
              <span className="flex items-center gap-2 text-primary font-medium text-sm group-hover:gap-3 transition-all">
                Get Started
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </Link>
        </div>

        <p className="text-center text-sm text-muted-foreground mt-8">
          <Link
            href="/clientDashboard"
            className="text-primary font-medium underline-offset-4 hover:underline"
          >
            Browse lawyers
          </Link>
          <span className="mx-1">·</span>
          All information is securely encrypted and protected
        </p>
      </div>
    </div>
  )
}
