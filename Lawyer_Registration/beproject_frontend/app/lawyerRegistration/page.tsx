"use client";

import type React from "react";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation"
import { useState } from "react";
import { ChevronRight, CheckCircle2 } from "lucide-react";
import {
  digitsOnly,
  normalizePan,
  validateLawyerStep1,
  validateLawyerStep2,
  validateLawyerStep3,
  validateLawyerStep4,
  validateLawyerStep5,
} from "@/lib/auth-validation";

interface LawyerFormData {
  fullName?: string;
  dob?: string;
  email?: string;
  mobile?: string;
  gender?: string;
  lawyerType?: string;
  aadhaar?: string;
  pan?: string;
  enrollmentNo?: string;
  enrollmentDate?: string;
  barCouncil?: string;
  barAssociationName?: string;
  district?: string;
  taluka?: string;
  membershipDuration?: string;
  nominatedOrElected?: string;
  proposerBarCouncilId?: string;
  seconderBarCouncilId?: string;
  password?: string;
  confirmPassword?: string;
}

const PRACTICE_TYPES = [
  "CRIMINAL",
  "CIVIL",
  "CORPORATE",
  "FAMILY",
  "PROPERTY",
  "LABOUR",
  "TAX",
  "CONSTITUTIONAL",
  "OTHER",
] as const;

function practiceLabel(t: string) {
  const m: Record<string, string> = {
    CRIMINAL: "Criminal",
    CIVIL: "Civil",
    CORPORATE: "Corporate",
    FAMILY: "Family",
    PROPERTY: "Property",
    LABOUR: "Labour",
    TAX: "Tax",
    CONSTITUTIONAL: "Constitutional",
    OTHER: "Other",
  };
  return m[t] ?? t;
}

export default function LawyerRegistration() {
  const router = useRouter()
  const [form, setForm] = useState<LawyerFormData>({});
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitted] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  const stepValidators = [
    validateLawyerStep1,
    validateLawyerStep2,
    validateLawyerStep3,
    validateLawyerStep4,
    validateLawyerStep5,
  ] as const;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setStepError(null);
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const validateCurrentStep = (): string | null => {
    const validator = stepValidators[currentStep - 1];
    return validator(form as Record<string, string>);
  };

  const handleNext = () => {
    const error = validateCurrentStep();
    if (error) {
      setStepError(error);
      return;
    }
    setStepError(null);
    if (currentStep < 5) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    setStepError(null);
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    for (let i = 0; i < stepValidators.length; i++) {
      const error = stepValidators[i](form as Record<string, string>);
      if (error) {
        setStepError(error);
        setCurrentStep(i + 1);
        return;
      }
    }
    setStepError(null);

    const lawyerData = {
      fullName: form.fullName?.trim() ?? "",
      dob: form.dob || undefined,
      email: form.email?.trim().toLowerCase() ?? "",
      mobile: digitsOnly(form.mobile ?? ""),
      gender: form.gender ?? "",
      password: form.password ?? "",
      lawyerType: form.lawyerType ?? "",
      aadhaar: digitsOnly(form.aadhaar ?? ""),
      pan: normalizePan(form.pan ?? ""),
      enrollmentNo: form.enrollmentNo?.trim() ?? "",
      enrollmentDate: form.enrollmentDate || undefined,
      barCouncil: form.barCouncil?.trim() ?? "",
      barAssociationName: form.barAssociationName?.trim() ?? "",
      district: form.district?.trim() ?? "",
      taluka: form.taluka?.trim() ?? "",
      membershipDuration: form.membershipDuration?.trim() ?? "",
      nominatedOrElected: form.nominatedOrElected ?? "",
      proposerBarCouncilId: form.proposerBarCouncilId?.trim() ?? "",
      seconderBarCouncilId: form.seconderBarCouncilId?.trim() ?? "",
    };

    console.log("Lawyer Data Object:", lawyerData);

    try {
      const response = await fetch("/api/register-lawyer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(lawyerData),
      });

      const raw = await response.text();

      if (!response.ok) {
        let detail = raw;
        try {
          const j = JSON.parse(raw) as { error?: string };
          detail = j.error ?? raw;
        } catch {
          /* plain text from Spring */
        }
        throw new Error(detail || `Server error (${response.status})`);
      }

      const result = raw
        ? (JSON.parse(raw) as {
            lawyer_id?: number;
            email?: string;
            fullName?: string;
          })
        : null;
      console.log("Registration successful:", result);

      if (result?.lawyer_id != null) {
        sessionStorage.setItem(
          "lawyerAuth",
          JSON.stringify({
            lawyer_id: result.lawyer_id,
            email: result.email ?? "",
            fullName: result.fullName ?? "",
            role: "lawyer",
          })
        );
      }

      alert("Registration completed successfully!");
      router.push("/lawyerSuccessfulRegistration");
    } catch (error) {
      console.error("Registration error:", error);
      const msg =
        error instanceof Error
          ? error.message
          : "Registration failed. Please try again.";
      alert(msg);
    }
  };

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
            <h2 className="text-2xl font-bold text-foreground mb-3">
              Registration Successful!
            </h2>
            <p className="text-muted-foreground mb-8">
              Your bar enrollment has been submitted successfully. You will
              receive a confirmation email shortly.
            </p>
            <button
              onClick={() =>
                (window.location.href = "/lawyerSuccessfulRegistration")
              }
              className="w-full px-6 py-3 rounded-lg bg-primary text-primary-foreground font-medium transition-colors hover:opacity-90"
            >
              Go to Dashboard
            </button>
          </div>
        </motion.div>
      ) : (
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-2xl"
        >
          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold tracking-tight mb-3">
              Bar Enrollment
            </h1>
            <p className="text-muted-foreground text-lg">
              Register your professional credentials
            </p>
          </div>

          {/* Progress Steps */}
          <div className="flex items-center justify-between mb-12">
            {[1, 2, 3, 4, 5].map((step) => (
              <div key={step} className="flex items-center flex-1">
                <motion.div
                  animate={{
                    backgroundColor:
                      currentStep >= step
                        ? "hsl(var(--primary))"
                        : "hsl(var(--border))",
                  }}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold"
                >
                  {currentStep > step ? (
                    <CheckCircle2 className="w-5 h-5 text-primary-foreground" />
                  ) : (
                    <span
                      className={
                        currentStep === step
                          ? "text-primary-foreground"
                          : "text-muted-foreground"
                      }
                    >
                      {step}
                    </span>
                  )}
                </motion.div>
                {step < 5 && (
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
                  label="Full Name (Surname First)"
                  placeholder="e.g. Sharma Rajeev"
                  onChange={handleChange}
                />
                <Input
                  type="date"
                  name="dob"
                  label="Date of Birth"
                  onChange={handleChange}
                />
                <Input
                  type="email"
                  name="email"
                  label="Email Address"
                  placeholder="you@example.com"
                  onChange={handleChange}
                />
                <Input
                  name="mobile"
                  label="Mobile Number"
                  placeholder="+91 98765 43210"
                  onChange={handleChange}
                />
                <Select
                  name="gender"
                  label="Gender"
                  onChange={handleChange}
                  options={["Male", "Female", "Other"]}
                />
                <Input
                  type="password"
                  name="password"
                  label="Password (for login)"
                  placeholder="At least 6 characters"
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
                <div className="flex flex-col md:col-span-2">
                  <label className="text-sm font-medium text-foreground mb-2.5">
                    Practice area (type)
                  </label>
                  <select
                    name="lawyerType"
                    value={form.lawyerType ?? ""}
                    onChange={handleChange}
                    className="rounded-lg border border-border bg-background px-4 py-3 text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary w-full max-w-md"
                  >
                    <option value="">Select practice area</option>
                    {PRACTICE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {practiceLabel(t)}
                      </option>
                    ))}
                  </select>
                </div>
              </Section>
            )}

            {currentStep === 2 && (
              <Section title="Identification Details">
                <Input
                  name="aadhaar"
                  label="Aadhaar Card Number"
                  placeholder="1234 5678 9012"
                  onChange={handleChange}
                />
                <Input
                  name="pan"
                  label="PAN Card Number"
                  placeholder="ABCDE1234F"
                  onChange={handleChange}
                />
              </Section>
            )}

            {currentStep === 3 && (
              <Section title="Enrollment Details">
                <Input
                  name="enrollmentNo"
                  label="Enrollment Number"
                  placeholder="MAH/0000/0000"
                  onChange={handleChange}
                />
                <Input
                  type="date"
                  name="enrollmentDate"
                  label="Enrollment Date"
                  onChange={handleChange}
                />
                <Input
                  name="barCouncil"
                  label="Bar Council Name"
                  placeholder="e.g. Maharashtra Bar Council"
                  onChange={handleChange}
                />
              </Section>
            )}

            {currentStep === 4 && (
              <Section title="Bar Association Details">
                <Input
                  name="barAssociationName"
                  label="Name of Bar Association"
                  placeholder="e.g. Mumbai Bar Association"
                  onChange={handleChange}
                />
                <Input
                  name="district"
                  label="District"
                  placeholder="e.g. Mumbai"
                  onChange={handleChange}
                />
                <Input
                  name="taluka"
                  label="Taluka"
                  placeholder="e.g. Mumbai City"
                  onChange={handleChange}
                />
                <Input
                  name="membershipDuration"
                  label="Membership Duration (in years)"
                  type="number"
                  placeholder="e.g. 5"
                  onChange={handleChange}
                />
              </Section>
            )}

            {currentStep === 5 && (
              <Section title="Delegate Nomination">
                <Select
                  name="nominatedOrElected"
                  label="Nominated or Elected?"
                  onChange={handleChange}
                  options={["Nominated", "Elected"]}
                />
                <Input
                  name="proposerBarCouncilId"
                  label="Proposer Bar Council ID"
                  placeholder="e.g. MAH/1234/2020"
                  onChange={handleChange}
                />
                <Input
                  name="seconderBarCouncilId"
                  label="Seconder Bar Council ID"
                  placeholder="e.g. MAH/5678/2019"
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
                onClick={currentStep === 5 ? handleSubmit : handleNext}
                className="flex-1 px-4 py-3 rounded-lg bg-primary text-primary-foreground font-medium transition-colors hover:opacity-90 flex items-center justify-center gap-2"
              >
                {currentStep === 5 ? "Complete Registration" : "Next"}
                {currentStep < 5 && <ChevronRight className="w-4 h-4" />}
              </motion.button>
            </div>
          </motion.div>

          {/* Footer Help Text */}
          <p className="text-center text-sm text-muted-foreground mt-8">
            Step {currentStep} of 5 • All information is securely encrypted
          </p>
        </motion.div>
      )}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.1 }}
    >
      <h2 className="text-xl font-semibold text-foreground mb-6">{title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">{children}</div>
    </motion.div>
  );
}

function Input({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <div className="flex flex-col">
      <label className="text-sm font-medium text-foreground mb-2.5">
        {label}
      </label>
      <input
        {...props}
        className="rounded-lg border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
      />
    </div>
  );
}

function Select({
  label,
  options,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: string[];
}) {
  return (
    <div className="flex flex-col">
      <label className="text-sm font-medium text-foreground mb-2.5">
        {label}
      </label>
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
  );
}
