package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

import java.time.Instant;
import java.util.Map;

/** Response for GET vakalatnama extraction (client or lawyer). */
public class VakalatnamaExtractionViewDto {

    private boolean approved;
    private Map<String, Object> extractedData;
    private Instant clientApprovedAt;

    public static VakalatnamaExtractionViewDto empty() {
        VakalatnamaExtractionViewDto d = new VakalatnamaExtractionViewDto();
        d.setApproved(false);
        return d;
    }

    public boolean isApproved() {
        return approved;
    }

    public void setApproved(boolean approved) {
        this.approved = approved;
    }

    public Map<String, Object> getExtractedData() {
        return extractedData;
    }

    public void setExtractedData(Map<String, Object> extractedData) {
        this.extractedData = extractedData;
    }

    public Instant getClientApprovedAt() {
        return clientApprovedAt;
    }

    public void setClientApprovedAt(Instant clientApprovedAt) {
        this.clientApprovedAt = clientApprovedAt;
    }
}
