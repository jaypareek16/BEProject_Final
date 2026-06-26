package com.beproject.lawyerRegistration.Lawyer_Registration.Controller;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.Client;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ClientRegistrationRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LoginRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Service.ClientRegistrationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class ClientRegistrationController {

    private static final Logger log = LoggerFactory.getLogger(ClientRegistrationController.class);

    private final ClientRegistrationService clientRegistrationService;

    public ClientRegistrationController(ClientRegistrationService clientRegistrationService) {
        this.clientRegistrationService = clientRegistrationService;
    }

    @PostMapping("/clientLogin")
    public ResponseEntity<?> clientLogin(@RequestBody LoginRequest loginRequest) {
        try {
            Client client = clientRegistrationService.login(loginRequest);
            return ResponseEntity.ok(client);
        } catch (ResponseStatusException e) {
            log.warn("Client login rejected: {}", e.getReason());
            return ResponseEntity.status(e.getStatusCode()).body(e.getReason());
        } catch (IllegalArgumentException e) {
            log.warn("Client login validation failed: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        } catch (Exception e) {
            log.error("Client login failed", e);
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body("Login failed: " + e.getMessage());
        }
    }

    @PostMapping("/clientRegistration")
    public ResponseEntity<?> register(@RequestBody ClientRegistrationRequest body) {
        try {
            Client saved = clientRegistrationService.register(body);
            log.info("Client registered id={} email={}", saved.getId(), saved.getEmail());
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (ResponseStatusException e) {
            log.warn("Client registration rejected: {}", e.getReason());
            return ResponseEntity.status(e.getStatusCode()).body(e.getReason());
        } catch (IllegalArgumentException e) {
            log.warn("Client registration validation failed: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        } catch (Exception e) {
            log.error("Client registration failed", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body("Registration failed: " + e.getMessage());
        }
    }
}
