package com.beproject.lawyerRegistration.Lawyer_Registration.util;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ClientRegistrationRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.Lawyer;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerType;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LoginRequest;

import java.time.LocalDate;
import java.time.Period;
import java.time.format.DateTimeParseException;
import java.util.regex.Pattern;

public final class AuthValidationUtil {

    private static final int PASSWORD_MIN_LENGTH = 6;
    private static final int PASSWORD_MAX_LENGTH = 128;
    private static final int NAME_MIN_LENGTH = 2;
    private static final int MIN_AGE_YEARS = 18;

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$"
    );
    private static final Pattern MOBILE_PATTERN = Pattern.compile("^[6-9]\\d{9}$");
    private static final Pattern AADHAAR_PATTERN = Pattern.compile("^\\d{12}$");
    private static final Pattern PAN_PATTERN = Pattern.compile("^[A-Z]{5}[0-9]{4}[A-Z]$");
    private static final Pattern PINCODE_PATTERN = Pattern.compile("^\\d{6}$");
    private static final Pattern NAME_PATTERN = Pattern.compile("^[A-Za-z][A-Za-z .'-]{1,98}[A-Za-z.]$");

    private AuthValidationUtil() {
    }

    public static void validateLogin(LoginRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Login request is required");
        }
        String email = normalize(request.getEmail());
        if (email == null) {
            throw new IllegalArgumentException("Email is required");
        }
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new IllegalArgumentException("Enter a valid email address");
        }
        String password = request.getPassword();
        if (password == null || password.isBlank()) {
            throw new IllegalArgumentException("Password is required");
        }
        if (password.length() < PASSWORD_MIN_LENGTH) {
            throw new IllegalArgumentException("Password must be at least " + PASSWORD_MIN_LENGTH + " characters");
        }
        if (password.length() > PASSWORD_MAX_LENGTH) {
            throw new IllegalArgumentException("Password is too long");
        }
    }

    public static void validateClientRegistration(ClientRegistrationRequest req) {
        if (req == null || req.getPersonalInfo() == null) {
            throw new IllegalArgumentException("Personal information is required");
        }

        var p = req.getPersonalInfo();
        String fullName = normalize(p.getFullName());
        if (fullName == null || fullName.length() < NAME_MIN_LENGTH) {
            throw new IllegalArgumentException("Full name is required (at least 2 characters)");
        }
        if (!NAME_PATTERN.matcher(fullName).matches()) {
            throw new IllegalArgumentException("Full name may only contain letters, spaces, and basic punctuation");
        }

        String email = normalize(p.getEmail());
        if (email == null) {
            throw new IllegalArgumentException("Email is required");
        }
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new IllegalArgumentException("Enter a valid email address");
        }

        validatePassword(p.getPassword());

        String mobile = digitsOnly(p.getMobile());
        if (mobile == null || !MOBILE_PATTERN.matcher(mobile).matches()) {
            throw new IllegalArgumentException("Enter a valid 10-digit Indian mobile number");
        }

        String gender = normalize(p.getGender());
        if (gender == null) {
            throw new IllegalArgumentException("Gender is required");
        }

        LocalDate dob = parseRequiredDate(p.getDateOfBirth(), "Date of birth");
        validateMinimumAge(dob, "You must be at least 18 years old to register");

        if (req.getAddress() == null) {
            throw new IllegalArgumentException("Address details are required");
        }
        var a = req.getAddress();
        if (normalize(a.getAddressLine1()) == null) {
            throw new IllegalArgumentException("Address line 1 is required");
        }
        if (normalize(a.getCity()) == null) {
            throw new IllegalArgumentException("City is required");
        }
        if (normalize(a.getState()) == null) {
            throw new IllegalArgumentException("State is required");
        }
        String pincode = digitsOnly(a.getPincode());
        if (pincode == null || !PINCODE_PATTERN.matcher(pincode).matches()) {
            throw new IllegalArgumentException("Enter a valid 6-digit pincode");
        }

        if (req.getIdentification() == null) {
            throw new IllegalArgumentException("Identification details are required");
        }
        String aadhaar = digitsOnly(req.getIdentification().getAadhaarNumber());
        if (aadhaar == null || !AADHAAR_PATTERN.matcher(aadhaar).matches()) {
            throw new IllegalArgumentException("Enter a valid 12-digit Aadhaar number");
        }

        String pan = normalizePan(req.getIdentification().getPanNumber());
        if (pan != null && !PAN_PATTERN.matcher(pan).matches()) {
            throw new IllegalArgumentException("Enter a valid PAN number (e.g. ABCDE1234F)");
        }
    }

    public static void validateLawyerRegistration(Lawyer lawyer) {
        if (lawyer == null) {
            throw new IllegalArgumentException("Lawyer details are required");
        }

        String fullName = normalize(lawyer.getFullName());
        if (fullName == null || fullName.length() < NAME_MIN_LENGTH) {
            throw new IllegalArgumentException("Full name is required (at least 2 characters)");
        }
        if (!NAME_PATTERN.matcher(fullName).matches()) {
            throw new IllegalArgumentException("Full name may only contain letters, spaces, and basic punctuation");
        }

        String email = normalize(lawyer.getEmail());
        if (email == null) {
            throw new IllegalArgumentException("Email is required");
        }
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new IllegalArgumentException("Enter a valid email address");
        }

        validatePassword(lawyer.getPassword());

        String mobile = digitsOnly(lawyer.getMobile());
        if (mobile == null || !MOBILE_PATTERN.matcher(mobile).matches()) {
            throw new IllegalArgumentException("Enter a valid 10-digit Indian mobile number");
        }

        String gender = normalize(lawyer.getGender());
        if (gender == null) {
            throw new IllegalArgumentException("Gender is required");
        }

        if (lawyer.getLawyerType() == null) {
            throw new IllegalArgumentException("Practice area is required");
        }

        if (lawyer.getDob() == null) {
            throw new IllegalArgumentException("Date of birth is required");
        }
        validateMinimumAge(
                lawyer.getDob().toInstant().atZone(java.time.ZoneId.of("Asia/Kolkata")).toLocalDate(),
                "You must be at least 18 years old to register"
        );

        String aadhaar = digitsOnly(lawyer.getAadhaar());
        if (aadhaar == null || !AADHAAR_PATTERN.matcher(aadhaar).matches()) {
            throw new IllegalArgumentException("Enter a valid 12-digit Aadhaar number");
        }

        String pan = normalizePan(lawyer.getPan());
        if (pan == null || !PAN_PATTERN.matcher(pan).matches()) {
            throw new IllegalArgumentException("PAN number is required and must be valid (e.g. ABCDE1234F)");
        }

        if (normalize(lawyer.getEnrollmentNo()) == null) {
            throw new IllegalArgumentException("Enrollment number is required");
        }
        if (lawyer.getEnrollmentDate() == null) {
            throw new IllegalArgumentException("Enrollment date is required");
        }
        if (normalize(lawyer.getBarCouncil()) == null) {
            throw new IllegalArgumentException("Bar council name is required");
        }
        if (normalize(lawyer.getBarAssociationName()) == null) {
            throw new IllegalArgumentException("Bar association name is required");
        }
        if (normalize(lawyer.getDistrict()) == null) {
            throw new IllegalArgumentException("District is required");
        }
        if (normalize(lawyer.getTaluka()) == null) {
            throw new IllegalArgumentException("Taluka is required");
        }
        if (normalize(lawyer.getMembershipDuration()) == null) {
            throw new IllegalArgumentException("Membership duration is required");
        }
        if (normalize(lawyer.getNominatedOrElected()) == null) {
            throw new IllegalArgumentException("Nominated or elected status is required");
        }
        if (normalize(lawyer.getProposerBarCouncilId()) == null) {
            throw new IllegalArgumentException("Proposer bar council ID is required");
        }
        if (normalize(lawyer.getSeconderBarCouncilId()) == null) {
            throw new IllegalArgumentException("Seconder bar council ID is required");
        }
    }

    private static void validatePassword(String password) {
        if (password == null || password.isBlank()) {
            throw new IllegalArgumentException("Password is required");
        }
        if (password.length() < PASSWORD_MIN_LENGTH) {
            throw new IllegalArgumentException("Password must be at least " + PASSWORD_MIN_LENGTH + " characters");
        }
        if (password.length() > PASSWORD_MAX_LENGTH) {
            throw new IllegalArgumentException("Password is too long");
        }
    }

    private static LocalDate parseRequiredDate(String value, String fieldLabel) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(fieldLabel + " is required");
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Invalid " + fieldLabel.toLowerCase() + " format");
        }
    }

    private static void validateMinimumAge(LocalDate dob, String message) {
        if (Period.between(dob, LocalDate.now()).getYears() < MIN_AGE_YEARS) {
            throw new IllegalArgumentException(message);
        }
    }

    public static String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public static String normalizeEmail(String email) {
        String normalized = normalize(email);
        return normalized == null ? null : normalized.toLowerCase();
    }

    public static String digitsOnly(String value) {
        String normalized = normalize(value);
        if (normalized == null) {
            return null;
        }
        String digits = normalized.replaceAll("\\D", "");
        return digits.isEmpty() ? null : digits;
    }

    public static String normalizePan(String pan) {
        String normalized = normalize(pan);
        return normalized == null ? null : normalized.toUpperCase();
    }

    public static LawyerType parseLawyerType(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return LawyerType.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid practice area selected");
        }
    }
}
