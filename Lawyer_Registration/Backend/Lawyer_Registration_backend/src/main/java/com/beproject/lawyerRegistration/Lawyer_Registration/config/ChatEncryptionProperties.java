package com.beproject.lawyerRegistration.Lawyer_Registration.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "chat.encryption")
public class ChatEncryptionProperties {

    /**
     * Master secret (32+ characters recommended). Set via {@code CHAT_ENCRYPTION_KEY} in production.
     */
    private String key = "";

    public String getKey() {
        return key;
    }

    public void setKey(String key) {
        this.key = key;
    }
}
