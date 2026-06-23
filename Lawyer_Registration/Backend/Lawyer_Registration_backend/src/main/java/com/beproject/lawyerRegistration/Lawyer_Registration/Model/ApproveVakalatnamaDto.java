package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

import java.util.Map;

public class ApproveVakalatnamaDto {

    private String clientEmail;
    private Map<String, Object> extractedData;

    public String getClientEmail() {
        return clientEmail;
    }

    public void setClientEmail(String clientEmail) {
        this.clientEmail = clientEmail;
    }

    public Map<String, Object> getExtractedData() {
        return extractedData;
    }

    public void setExtractedData(Map<String, Object> extractedData) {
        this.extractedData = extractedData;
    }
}
