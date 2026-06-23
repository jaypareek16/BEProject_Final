package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;

@Entity
@Table(
        name = "vakalatnama_extraction",
        uniqueConstraints = @UniqueConstraint(name = "uk_vakalatnama_request", columnNames = "request_id"))
public class VakalatnamaExtractionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "request_id", nullable = false, unique = true)
    private Long requestId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private VakalatnamaExtractionStatus status = VakalatnamaExtractionStatus.APPROVED;

    @Column(name = "extracted_data_json", nullable = false, columnDefinition = "TEXT")
    private String extractedDataJson;

    @Column(name = "client_approved_at", nullable = false)
    private Instant clientApprovedAt;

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

    public VakalatnamaExtractionStatus getStatus() {
        return status;
    }

    public void setStatus(VakalatnamaExtractionStatus status) {
        this.status = status;
    }

    public String getExtractedDataJson() {
        return extractedDataJson;
    }

    public void setExtractedDataJson(String extractedDataJson) {
        this.extractedDataJson = extractedDataJson;
    }

    public Instant getClientApprovedAt() {
        return clientApprovedAt;
    }

    public void setClientApprovedAt(Instant clientApprovedAt) {
        this.clientApprovedAt = clientApprovedAt;
    }
}
