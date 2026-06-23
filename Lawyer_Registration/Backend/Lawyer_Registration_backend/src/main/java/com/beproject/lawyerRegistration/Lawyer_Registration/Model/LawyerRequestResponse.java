package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

import java.time.Instant;

/**
 * Client request mapped to a lawyer, safe for API (no nested entity graphs).
 */
public class LawyerRequestResponse {

    private Long id;
    private Integer lawyerId;
    private String lawyerFullName;
    private String clientName;
    private String clientEmail;
    private String clientPhone;
    private String message;
    private RequestStatus status;
    private Instant createdAt;

    public LawyerRequestResponse() {
    }

    public LawyerRequestResponse(LawyerRequestEntity e, String lawyerFullName) {
        this.id = e.getId();
        this.lawyerId = e.getLawyerId();
        this.lawyerFullName = lawyerFullName;
        this.clientName = e.getClientName();
        this.clientEmail = e.getClientEmail();
        this.clientPhone = e.getClientPhone();
        this.message = e.getMessage();
        this.status = e.getStatus();
        this.createdAt = e.getCreatedAt();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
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

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public RequestStatus getStatus() {
        return status;
    }

    public void setStatus(RequestStatus status) {
        this.status = status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
