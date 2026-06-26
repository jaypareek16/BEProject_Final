package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Lawyer dashboard row: acceptance + linked case info.
 */
public class LawyerAcceptedCaseDto {

    private Long acceptanceId;
    private Long requestId;
    private Integer lawyerId;
    private String lawyerFullName;
    private String clientName;
    private String clientEmail;
    private String clientPhone;
    private Instant acceptedAt;

    private Long caseInfoId;
    private String caseTitle;
    private String caseType;
    private String courtName;
    private LocalDate filingDate;
    private LocalDate nextHearingDate;
    private String nextHearingTime;
    private String description;
    private String caseStatus;
    /** From {@code case_info.created_at} */
    private Instant caseInfoCreatedAt;
    /** From {@code case_info.updated_at} */
    private Instant caseInfoUpdatedAt;

    public LawyerAcceptedCaseDto() {
    }

    public LawyerAcceptedCaseDto(
            CaseAcceptance acceptance,
            String lawyerFullName) {
        this.acceptanceId = acceptance.getId();
        this.requestId = acceptance.getRequestId();
        this.lawyerId = acceptance.getLawyerId();
        this.lawyerFullName = lawyerFullName;
        this.clientName = acceptance.getClientName();
        this.clientEmail = acceptance.getClientEmail();
        this.clientPhone = acceptance.getClientPhone();
        this.acceptedAt = acceptance.getAcceptedAt();

        CaseInfo info = acceptance.getCaseInfo();
        if (info != null) {
            this.caseInfoId = info.getId();
            this.caseTitle = info.getCaseTitle();
            this.caseType = info.getCaseType();
            this.courtName = info.getCourtName();
            this.filingDate = info.getFilingDate();
            this.nextHearingDate = info.getNextHearingDate();
            this.nextHearingTime = info.getNextHearingTime();
            this.description = info.getDescription();
            this.caseStatus = info.getCaseStatus();
            this.caseInfoCreatedAt = info.getCreatedAt();
            this.caseInfoUpdatedAt = info.getUpdatedAt();
        }
    }

    public Long getAcceptanceId() {
        return acceptanceId;
    }

    public void setAcceptanceId(Long acceptanceId) {
        this.acceptanceId = acceptanceId;
    }

    public Long getRequestId() {
        return requestId;
    }

    public void setRequestId(Long requestId) {
        this.requestId = requestId;
    }

    public Integer getLawyerId() {
        return lawyerId;
    }

    public void setLawyerId(Integer lawyerId) {
        this.lawyerId = lawyerId;
    }

    public String getLawyerFullName() {
        return lawyerFullName;
    }

    public void setLawyerFullName(String lawyerFullName) {
        this.lawyerFullName = lawyerFullName;
    }

    public String getClientName() {
        return clientName;
    }

    public void setClientName(String clientName) {
        this.clientName = clientName;
    }

    public String getClientEmail() {
        return clientEmail;
    }

    public void setClientEmail(String clientEmail) {
        this.clientEmail = clientEmail;
    }

    public String getClientPhone() {
        return clientPhone;
    }

    public void setClientPhone(String clientPhone) {
        this.clientPhone = clientPhone;
    }

    public Instant getAcceptedAt() {
        return acceptedAt;
    }

    public void setAcceptedAt(Instant acceptedAt) {
        this.acceptedAt = acceptedAt;
    }

    public Long getCaseInfoId() {
        return caseInfoId;
    }

    public void setCaseInfoId(Long caseInfoId) {
        this.caseInfoId = caseInfoId;
    }

    public String getCaseTitle() {
        return caseTitle;
    }

    public void setCaseTitle(String caseTitle) {
        this.caseTitle = caseTitle;
    }

    public String getCaseType() {
        return caseType;
    }

    public void setCaseType(String caseType) {
        this.caseType = caseType;
    }

    public String getCourtName() {
        return courtName;
    }

    public void setCourtName(String courtName) {
        this.courtName = courtName;
    }

    public LocalDate getFilingDate() {
        return filingDate;
    }

    public void setFilingDate(LocalDate filingDate) {
        this.filingDate = filingDate;
    }

    public LocalDate getNextHearingDate() {
        return nextHearingDate;
    }

    public void setNextHearingDate(LocalDate nextHearingDate) {
        this.nextHearingDate = nextHearingDate;
    }

    public String getNextHearingTime() {
        return nextHearingTime;
    }

    public void setNextHearingTime(String nextHearingTime) {
        this.nextHearingTime = nextHearingTime;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getCaseStatus() {
        return caseStatus;
    }

    public void setCaseStatus(String caseStatus) {
        this.caseStatus = caseStatus;
    }

    public Instant getCaseInfoCreatedAt() {
        return caseInfoCreatedAt;
    }

    public void setCaseInfoCreatedAt(Instant caseInfoCreatedAt) {
        this.caseInfoCreatedAt = caseInfoCreatedAt;
    }

    public Instant getCaseInfoUpdatedAt() {
        return caseInfoUpdatedAt;
    }

    public void setCaseInfoUpdatedAt(Instant caseInfoUpdatedAt) {
        this.caseInfoUpdatedAt = caseInfoUpdatedAt;
    }
}
