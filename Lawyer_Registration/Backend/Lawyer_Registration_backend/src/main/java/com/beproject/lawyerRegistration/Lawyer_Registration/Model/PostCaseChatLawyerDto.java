package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

/** Lawyer posts a chat line on an accepted case thread. */
public class PostCaseChatLawyerDto {

    private Integer lawyerId;
    private String message;

    public Integer getLawyerId() {
        return lawyerId;
    }

    public void setLawyerId(Integer lawyerId) {
        this.lawyerId = lawyerId;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
