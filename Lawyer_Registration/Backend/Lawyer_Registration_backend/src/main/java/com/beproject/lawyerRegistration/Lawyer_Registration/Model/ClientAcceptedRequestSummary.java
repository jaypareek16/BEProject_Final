package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

import java.time.Instant;

/** Client dashboard: one accepted lawyer request with advocate details pre-filled. */
public class ClientAcceptedRequestSummary {

    private Long requestId;
    private Integer lawyerId;
    private String lawyerFullName;
    private String lawyerEnrollmentNo;
    private String lawyerMobile;
    private String lawyerBarCouncil;
    private String initialMessage;
    private Instant requestCreatedAt;

    public ClientAcceptedRequestSummary() {
    }

    public ClientAcceptedRequestSummary(
            Long requestId,
            Integer lawyerId,
            String lawyerFullName,
            String lawyerEnrollmentNo,
            String lawyerMobile,
            String lawyerBarCouncil,
            String initialMessage,
            Instant requestCreatedAt) {
        this.requestId = requestId;
        this.lawyerId = lawyerId;
        this.lawyerFullName = lawyerFullName;
        this.lawyerEnrollmentNo = lawyerEnrollmentNo;
        this.lawyerMobile = lawyerMobile;
        this.lawyerBarCouncil = lawyerBarCouncil;
        this.initialMessage = initialMessage;
        this.requestCreatedAt = requestCreatedAt;
    }

    public Long getRequestId() { return requestId; }
    public void setRequestId(Long requestId) { this.requestId = requestId; }

    public Integer getLawyerId() { return lawyerId; }
    public void setLawyerId(Integer lawyerId) { this.lawyerId = lawyerId; }

    public String getLawyerFullName() { return lawyerFullName; }
    public void setLawyerFullName(String lawyerFullName) { this.lawyerFullName = lawyerFullName; }

    public String getLawyerEnrollmentNo() { return lawyerEnrollmentNo; }
    public void setLawyerEnrollmentNo(String lawyerEnrollmentNo) { this.lawyerEnrollmentNo = lawyerEnrollmentNo; }

    public String getLawyerMobile() { return lawyerMobile; }
    public void setLawyerMobile(String lawyerMobile) { this.lawyerMobile = lawyerMobile; }

    public String getLawyerBarCouncil() { return lawyerBarCouncil; }
    public void setLawyerBarCouncil(String lawyerBarCouncil) { this.lawyerBarCouncil = lawyerBarCouncil; }

    public String getInitialMessage() { return initialMessage; }
    public void setInitialMessage(String initialMessage) { this.initialMessage = initialMessage; }

    public Instant getRequestCreatedAt() { return requestCreatedAt; }
    public void setRequestCreatedAt(Instant requestCreatedAt) { this.requestCreatedAt = requestCreatedAt; }
}
