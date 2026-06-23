package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

public class RespondToClientRequestDto {

    private Integer lawyerId;
    /** "ACCEPT" or "REJECT" */
    private String decision;

    public Integer getLawyerId() {
        return lawyerId;
    }

    public void setLawyerId(Integer lawyerId) {
        this.lawyerId = lawyerId;
    }

    public String getDecision() {
        return decision;
    }

    public void setDecision(String decision) {
        this.decision = decision;
    }
}
