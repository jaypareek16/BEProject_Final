package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

import java.time.Instant;

public class CaseChatMessageDto {

    private Long id;
    private Long requestId;
    private ChatSenderRole senderRole;
    private String body;
    private Instant createdAt;

    public CaseChatMessageDto() {
    }

    public CaseChatMessageDto(CaseChatMessage e) {
        this.id = e.getId();
        this.requestId = e.getRequestId();
        this.senderRole = e.getSenderRole();
        this.body = e.getBody();
        this.createdAt = e.getCreatedAt();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getRequestId() {
        return requestId;
    }

    public void setRequestId(Long requestId) {
        this.requestId = requestId;
    }

    public ChatSenderRole getSenderRole() {
        return senderRole;
    }

    public void setSenderRole(ChatSenderRole senderRole) {
        this.senderRole = senderRole;
    }

    public String getBody() {
        return body;
    }

    public void setBody(String body) {
        this.body = body;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
