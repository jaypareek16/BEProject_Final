"use client"

import type React from "react"

import { motion } from "framer-motion"
import { useState } from "react"
import { ChevronRight, CheckCircle2 } from "lucide-react"
import {
  digitsOnly,
  normalizePan,
  validateClientStep1,
  validateClientStep2,
} from "@/lib/auth-validation"

export default function ClientRegistration() {
  const [form, setForm] = useState<Record<string, string>>({})
  const [currentStep, setCurrentStep] = useState(1)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [stepError, setStepError] = useState<string | null>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setStepError(null)
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleNext = () => {
    const error = validateClientStep1(form)
    if (error) {
      setStepError(error)
      return
    }
    setStepError(null)
    if (currentStep < 2) {
      setCurrentStep(currentStep + 1)
    }
  }

  const handleBack = () => {
    setStepError(null)
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSubmit = async () => {
    const step1Error = validateClientStep1(form)
    if (step1Error) {
      setStepError(step1Error)
      setCurrentStep(1)
      return
    }
    const step2Error = validateClientStep2(form)
    if (step2Error) {
      setStepError(step2Error)
      return
    }
    setStepError(null)

    const clientData = {
      personalInfo: {
        fullName: form.fullName.trim(),
        dateOfBirth: form.dob,
        email: form.email.trim().toLowerCase(),
        mobile: digitsOnly(form.mobile),
        gender: form.gender,
        password: form.password,
      },
      address: {
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2?.trim() ?? "",
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: digitsOnly(form.pincode),
      },
      identification: {
        aadhaarNumber: digitsOnly(form.aadhaar),
        panNumber: form.pan ? normalizePan(form.pan) : "",
      },
    }

    console.log("Client Data Object:", clientData)

    try {
      // Proxied by Next.js so the browser is not blocked by CORS (see app/api/register-client/route.ts)
      const response = await fetch("/api/register-client", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(clientData),
      })

      const raw = await response.text()

      if (!response.ok) {
        let detail = raw
        try {
          const j = JSON.parse(raw) as { error?: string; message?: string }
          detail = j.error ?? j.message ?? raw
        } catch {
          /* plain text body from Spring */
        }
        throw new Error(detail || `Server error (${response.status})`)
      }

      const result = raw
        ? (JSON.parse(raw) as {
            id?: number
            email?: string
            fullName?: string
            city?: string
            state?: string
          })
        : null
      console.log("Registration successful:", result)

      if (result?.email) {
        sessionStorage.setItem(
          "clientAuth",
          JSON.stringify({
            id: result.id,
            email: result.email,
            fullName: result.fullName ?? "",
            city: result.city ?? "",
            state: result.state ?? "",
            role: "client",
          })
        )
      }

      alert("Registration completed successfully!")
      setIsSubmitted(true)
    } catch (error) {
      console.error("Registration error:", error)
      const msg =
        error instanceof Error
          ? error.message
          : "Registration failed. Please try again."
      alert(msg)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      {isSubmitted ? (
        // Success View
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md text-center"
        >
          <div className="bg-card border border-border rounded-2xl shadow-sm p-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring" }}
              className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6"
            >
              <CheckCircle2 className="w-12 h-12 text-green-600" />
            </motion.div>
            <h2 className="text-2xl font-bold text-foreground mb-3">Registration Successful!</h2>
            <p className="text-muted-foreground mb-8">
              Your registration has been submitted successfully. Our team will review your case and contact you shortly.
            </p>
            <button
              onClick={() => window.location.href = '/clientDashboard'}
              className="w-full px-6 py-3 rounded-lg bg-primary text-primary-foreground font-medium transition-colors hover:opacity-90"
            >
              Go to Dashboard
            </button>
          </div>
        </motion.div>
      ) : (
        // Registration Form
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-2xl"
        >
          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold tracking-tight mb-3">Client Registration</h1>
            <p className="text-muted-foreground text-lg">Register to access legal services</p>
          </div>

          {/* Progress Steps */}
          <div className="flex items-center justify-between mb-12">
            {[1, 2].map((step) => (
              <div key={step} className="flex items-center flex-1">
                <motion.div
                  animate={{
                    backgroundColor: currentStep >= step ? "hsl(var(--primary))" : "hsl(var(--border))",
                  }}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold"
                >
                  {currentStep > step ? (
                    <CheckCircle2 className="w-5 h-5 text-primary-foreground" />
                  ) : (
                    <span className={currentStep === step ? "text-primary-foreground" : "text-muted-foreground"}>
                      {step}
                    </span>
                  )}
                </motion.div>
                {step < 2 && (
                  <div
                    className={`flex-1 h-1 mx-2 rounded-full transition-colors ${
                      currentStep > step ? "bg-primary" : "bg-border"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Form Card */}
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
            className="bg-card border border-border rounded-2xl shadow-sm p-8"
          >
            {currentStep === 1 && (
              <Section title="Personal Information">
                <Input
                  name="fullName"
                  label="Full Name"
                  placeholder="e.g. Amit Kumar"
                  onChange={handleChange}
                />
                <Input type="date" name="dob" label="Date of Birth" onChange={handleChange} />
                <Input
                  type="email"
                  name="email"
                  label="Email Address"
                  placeholder="you@example.com"
                  onChange={handleChange}
                />
                <Input name="mobile" label="Mobile Number" placeholder="+91 98765 43210" onChange={handleChange} />
                <Select name="gender" label="Gender" onChange={handleChange} options={["Male", "Female", "Other"]} />
                <Input
                  type="password"
                  name="password"
                  label="Password (min 6 characters)"
                  placeholder="Create a password"
                  onChange={handleChange}
                  autoComplete="new-password"
                />
                <Input
                  type="password"
                  name="confirmPassword"
                  label="Confirm password"
                  placeholder="Repeat password"
                  onChange={handleChange}
                  autoComplete="new-password"
                />
                <Input name="aadhaar" label="Aadhaar Card Number" placeholder="1234 5678 9012" onChange={handleChange} />
                <Input name="pan" label="PAN Card Number (Optional)" placeholder="ABCDE1234F" onChange={handleChange} />
              </Section>
            )}

            {currentStep === 2 && (
              <Section title="Address Details">
                <div className="md:col-span-2">
                  <Input
                    name="addressLine1"
                    label="Address Line 1"
                    placeholder="House/Flat No., Building Name"
                    onChange={handleChange}
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    name="addressLine2"
                    label="Address Line 2"
                    placeholder="Street, Area, Locality"
                    onChange={handleChange}
                  />
                </div>
                <Input
                  name="city"
                  label="City"
                  placeholder="e.g. Mumbai"
                  onChange={handleChange}
                />
                <Input
                  name="state"
                  label="State"
                  placeholder="e.g. Maharashtra"
                  onChange={handleChange}
                />
                <Input
                  name="pincode"
                  label="Pincode"
                  placeholder="e.g. 400001"
                  type="number"
                  onChange={handleChange}
                />
              </Section>
            )}

            {/* Action Buttons */}
            {stepError && (
              <p className="text-sm text-destructive rounded-lg bg-destructive/10 px-3 py-2 mt-6">
                {stepError}
              </p>
            )}
            <div className="flex gap-3 mt-8">
              {currentStep > 1 && (
                <button
                  onClick={handleBack}
                  className="flex-1 px-4 py-3 rounded-lg border border-border text-foreground font-medium transition-colors hover:bg-muted"
                >
                  Back
                </button>
              )}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={currentStep === 2 ? handleSubmit : handleNext}
                className="flex-1 px-4 py-3 rounded-lg bg-primary text-primary-foreground font-medium transition-colors hover:opacity-90 flex items-center justify-center gap-2"
              >
                {currentStep === 2 ? "Complete Registration" : "Next"}
                {currentStep < 2 && <ChevronRight className="w-4 h-4" />}
              </motion.button>
            </div>
          </motion.div>

          {/* Footer Help Text */}
          <p className="text-center text-sm text-muted-foreground mt-8">
            Step {currentStep} of 2 • All information is securely encrypted
          </p>
        </motion.div>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
      <h2 className="text-xl font-semibold text-foreground mb-6">{title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">{children}</div>
    </motion.div>
  )
}

function Input({ label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <div className="flex flex-col">
      <label className="text-sm font-medium text-foreground mb-2.5">{label}</label>
      <input
        {...props}
        className="rounded-lg border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
      />
    </div>
  )
}

function Select({
  label,
  options,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string
  options: string[]
}) {
  return (
    <div className="flex flex-col">
      <label className="text-sm font-medium text-foreground mb-2.5">{label}</label>
      <select
        {...props}
        className="rounded-lg border border-border bg-background px-4 py-3 text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary appearance-none cursor-pointer"
      >
        <option value="">Select an option</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  )
}

function TextArea({ label, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <div className="flex flex-col">
      <label className="text-sm font-medium text-foreground mb-2.5">{label}</label>
      <textarea
        {...props}
        className="rounded-lg border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
      />
    </div>
  )
}