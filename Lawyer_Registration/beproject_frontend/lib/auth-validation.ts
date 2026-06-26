const EMAIL_RE = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
const MOBILE_RE = /^[6-9]\d{9}$/
const AADHAAR_RE = /^\d{12}$/
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/
const PINCODE_RE = /^\d{6}$/
const NAME_RE = /^[A-Za-z][A-Za-z .'-]{0,97}[A-Za-z.]$/

const PASSWORD_MIN = 6
const PASSWORD_MAX = 128
const MIN_AGE = 18

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "")
}

export function normalizePan(value: string): string {
  return value.trim().toUpperCase()
}

function parseDate(value: string): Date | null {
  if (!value.trim()) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

function ageYears(dob: Date): number {
  const today = new Date()
  let age = today.getFullYear() - dob.getFullYear()
  const monthDiff = today.getMonth() - dob.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1
  }
  return age
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim()
  if (!trimmed) return "Email is required"
  if (!EMAIL_RE.test(trimmed)) return "Enter a valid email address"
  return null
}

export function validatePassword(password: string): string | null {
  if (!password) return "Password is required"
  if (password.length < PASSWORD_MIN) {
    return `Password must be at least ${PASSWORD_MIN} characters`
  }
  if (password.length > PASSWORD_MAX) return "Password is too long"
  return null
}

export function validateLogin(email: string, password: string): string | null {
  return validateEmail(email) ?? validatePassword(password)
}

export function validateClientStep1(form: Record<string, string>): string | null {
  const fullName = form.fullName?.trim() ?? ""
  if (fullName.length < 2) return "Full name is required (at least 2 characters)"
  if (!NAME_RE.test(fullName)) {
    return "Full name may only contain letters, spaces, and basic punctuation"
  }

  const emailErr = validateEmail(form.email ?? "")
  if (emailErr) return emailErr

  const pwdErr = validatePassword(form.password ?? "")
  if (pwdErr) return pwdErr
  if (form.password !== form.confirmPassword) return "Passwords do not match"

  const mobile = digitsOnly(form.mobile ?? "")
  if (!MOBILE_RE.test(mobile)) return "Enter a valid 10-digit Indian mobile number"

  if (!form.gender?.trim()) return "Gender is required"

  const dob = parseDate(form.dob ?? "")
  if (!dob) return "Date of birth is required"
  if (ageYears(dob) < MIN_AGE) return "You must be at least 18 years old to register"

  const aadhaar = digitsOnly(form.aadhaar ?? "")
  if (!AADHAAR_RE.test(aadhaar)) return "Enter a valid 12-digit Aadhaar number"

  const pan = normalizePan(form.pan ?? "")
  if (pan && !PAN_RE.test(pan)) return "Enter a valid PAN number (e.g. ABCDE1234F)"

  return null
}

export function validateClientStep2(form: Record<string, string>): string | null {
  if (!form.addressLine1?.trim()) return "Address line 1 is required"
  if (!form.city?.trim()) return "City is required"
  if (!form.state?.trim()) return "State is required"
  const pincode = digitsOnly(form.pincode ?? "")
  if (!PINCODE_RE.test(pincode)) return "Enter a valid 6-digit pincode"
  return null
}

export function validateLawyerStep1(form: Record<string, string>): string | null {
  const fullName = form.fullName?.trim() ?? ""
  if (fullName.length < 2) return "Full name is required (at least 2 characters)"
  if (!NAME_RE.test(fullName)) {
    return "Full name may only contain letters, spaces, and basic punctuation"
  }

  const emailErr = validateEmail(form.email ?? "")
  if (emailErr) return emailErr

  const pwdErr = validatePassword(form.password ?? "")
  if (pwdErr) return pwdErr
  if (form.password !== form.confirmPassword) return "Passwords do not match"

  const mobile = digitsOnly(form.mobile ?? "")
  if (!MOBILE_RE.test(mobile)) return "Enter a valid 10-digit Indian mobile number"

  if (!form.gender?.trim()) return "Gender is required"
  if (!form.lawyerType?.trim()) return "Practice area is required"

  const dob = parseDate(form.dob ?? "")
  if (!dob) return "Date of birth is required"
  if (ageYears(dob) < MIN_AGE) return "You must be at least 18 years old to register"

  return null
}

export function validateLawyerStep2(form: Record<string, string>): string | null {
  const aadhaar = digitsOnly(form.aadhaar ?? "")
  if (!AADHAAR_RE.test(aadhaar)) return "Enter a valid 12-digit Aadhaar number"
  const pan = normalizePan(form.pan ?? "")
  if (!PAN_RE.test(pan)) return "Enter a valid PAN number (e.g. ABCDE1234F)"
  return null
}

export function validateLawyerStep3(form: Record<string, string>): string | null {
  if (!form.enrollmentNo?.trim()) return "Enrollment number is required"
  if (!form.enrollmentDate?.trim()) return "Enrollment date is required"
  if (!form.barCouncil?.trim()) return "Bar council name is required"
  return null
}

export function validateLawyerStep4(form: Record<string, string>): string | null {
  if (!form.barAssociationName?.trim()) return "Bar association name is required"
  if (!form.district?.trim()) return "District is required"
  if (!form.taluka?.trim()) return "Taluka is required"
  if (!form.membershipDuration?.trim()) return "Membership duration is required"
  return null
}

export function validateLawyerStep5(form: Record<string, string>): string | null {
  if (!form.nominatedOrElected?.trim()) return "Nominated or elected status is required"
  if (!form.proposerBarCouncilId?.trim()) return "Proposer bar council ID is required"
  if (!form.seconderBarCouncilId?.trim()) return "Seconder bar council ID is required"
  return null
}
