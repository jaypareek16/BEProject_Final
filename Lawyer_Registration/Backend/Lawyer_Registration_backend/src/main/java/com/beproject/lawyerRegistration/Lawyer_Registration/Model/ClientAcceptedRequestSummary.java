package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

import java.time.Instant;

/** Client dashboard: one accepted lawyer request with advocate name. */
public class ClientAcceptedRequestSummary {

    private Long requestId;
    private Integer lawyerId;
    private String lawyerFullName;
    private String initialMessage;
    private Instant requestCreatedAt;

    public ClientAcceptedRequestSummary() {
    }

    public ClientAcceptedRequestSummary(
            Long requestId,
            Integer lawyerId,
            String lawyerFullName,
            String initialMessage,
            Instant requestCreatedAt) {
        this.requestId = requestId;
        this.lawyerId = lawyerId;
        this.lawyerFullName = lawyerFullName;
        this.initialMessage = initialMessage;
        this.requestCreatedAt = requestCreatedAt;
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

    public String getInitialMessage() {
        return initialMessage;
    }

    public void setInitialMessage(String initialMessage) {
        this.initialMessage = initialMessage;
    }

    public Instant getRequestCreatedAt() {
        return requestCreatedAt;
    }

    public void setRequestCreatedAt(Instant requestCreatedAt) {
        this.requestCreatedAt = requestCreatedAt;
    }
}
