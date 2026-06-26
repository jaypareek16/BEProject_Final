package com.beproject.lawyerRegistration.Lawyer_Registration.Service;

import com.beproject.lawyerRegistration.Lawyer_Registration.config.ChatEncryptionProperties;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * Encrypts case chat bodies at rest (AES-256-GCM) with a per-request derived key.
 * Legacy plaintext rows (no {@value #PREFIX}) are returned unchanged on read.
 */
@Service
public class ChatEncryptionService {

    private static final Logger log = LoggerFactory.getLogger(ChatEncryptionService.class);

    static final String PREFIX = "ENC1:";
    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_BITS = 128;
    private static final String DEV_FALLBACK_KEY =
            "beproject-chat-dev-key-change-before-production";

    private final ChatEncryptionProperties properties;
    private final SecureRandom secureRandom = new SecureRandom();
    private byte[] masterKeyBytes;

    public ChatEncryptionService(ChatEncryptionProperties properties) {
        this.properties = properties;
    }

    @PostConstruct
    void init() {
        String configured = properties.getKey();
        if (configured == null || configured.isBlank()) {
            log.warn(
                    "chat.encryption.key is not set; using development fallback. "
                            + "Set CHAT_ENCRYPTION_KEY for production.");
            configured = DEV_FALLBACK_KEY;
        } else if (DEV_FALLBACK_KEY.equals(configured)) {
            log.warn("chat.encryption.key is still the development placeholder.");
        }
        masterKeyBytes = sha256(configured.trim().getBytes(StandardCharsets.UTF_8));
    }

    public String encrypt(String plaintext, Long requestId) {
        if (plaintext == null) {
            return null;
        }
        if (requestId == null) {
            throw new IllegalArgumentException("requestId is required for chat encryption");
        }
        try {
            byte[] iv = new byte[GCM_IV_LENGTH];
            secureRandom.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(
                    Cipher.ENCRYPT_MODE,
                    conversationKey(requestId),
                    new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] cipherBytes = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            byte[] packed = new byte[iv.length + cipherBytes.length];
            System.arraycopy(iv, 0, packed, 0, iv.length);
            System.arraycopy(cipherBytes, 0, packed, iv.length, cipherBytes.length);
            return PREFIX + Base64.getEncoder().encodeToString(packed);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to encrypt chat message", e);
        }
    }

    public String decrypt(String stored, Long requestId) {
        if (stored == null) {
            return null;
        }
        if (!stored.startsWith(PREFIX)) {
            return stored;
        }
        if (requestId == null) {
            throw new IllegalArgumentException("requestId is required for chat decryption");
        }
        try {
            byte[] packed = Base64.getDecoder().decode(stored.substring(PREFIX.length()));
            if (packed.length <= GCM_IV_LENGTH) {
                throw new IllegalArgumentException("Invalid encrypted chat payload");
            }
            byte[] iv = new byte[GCM_IV_LENGTH];
            byte[] cipherBytes = new byte[packed.length - GCM_IV_LENGTH];
            System.arraycopy(packed, 0, iv, 0, GCM_IV_LENGTH);
            System.arraycopy(packed, GCM_IV_LENGTH, cipherBytes, 0, cipherBytes.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(
                    Cipher.DECRYPT_MODE,
                    conversationKey(requestId),
                    new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] plain = cipher.doFinal(cipherBytes);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception e) {
            log.error("Failed to decrypt chat message for requestId={}", requestId, e);
            return "[Unable to decrypt message]";
        }
    }

    private SecretKeySpec conversationKey(Long requestId) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(masterKeyBytes, "HmacSHA256"));
        byte[] derived = mac.doFinal(
                ("case-chat:" + requestId).getBytes(StandardCharsets.UTF_8));
        return new SecretKeySpec(derived, "AES");
    }

    private static byte[] sha256(byte[] input) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(input);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }
}
