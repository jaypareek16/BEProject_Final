package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

/**
 * Client posts a chat line on an accepted case thread.
 */
public class PostCaseChatDto {

    private String clientEmail;
    private String message;

    public String getClientEmail() {
        return clientEmail;
    }

    public void setClientEmail(String clientEmail) {
        this.clientEmail = clientEmail;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
