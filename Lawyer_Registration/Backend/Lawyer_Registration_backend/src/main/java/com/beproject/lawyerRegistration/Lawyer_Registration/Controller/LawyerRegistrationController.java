package com.beproject.lawyerRegistration.Lawyer_Registration.Controller;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CreateLawyerRequestDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.Lawyer;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CaseChatMessageDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ClientAcceptedRequestSummary;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerAcceptedCaseDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerDashboardStats;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerRequestResponse;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerSummary;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerType;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LoginRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.RequestStatus;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ApproveVakalatnamaDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.PostCaseChatDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.PostCaseChatLawyerDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.RespondToClientRequestDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.UpdateHearingDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Service.LawyerService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/Lawyers")
public class LawyerRegistrationController {

    private static final Logger log = LoggerFactory.getLogger(LawyerRegistrationController.class);

    private final LawyerService service;

    public LawyerRegistrationController(LawyerService service) {
        this.service = service;
    }

    @PostMapping("/lawyerRegistrate")
    public ResponseEntity<?> registerLawyer(@RequestBody Lawyer lawyerDTO){
        try {
            log.debug("Registering lawyer: fullName={}, email={}, gender={}, nominatedOrElected={}",
                    lawyerDTO.getFullName(),
                    lawyerDTO.getEmail(),
                    lawyerDTO.getGender(),
                    lawyerDTO.getNominatedOrElected());

            Lawyer lawyer = service.registerLawyer(lawyerDTO);

            log.info("Lawyer registered successfully with id={}", lawyer.getLawyer_id());
            return ResponseEntity.status(HttpStatus.CREATED).body(lawyer);
        } catch (ResponseStatusException e) {
            log.warn("Lawyer registration rejected: {}", e.getReason());
            return ResponseEntity.status(e.getStatusCode()).body(e.getReason());
        } catch (IllegalArgumentException e) {
            log.warn("Lawyer registration validation failed: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        } catch (Exception e) {
            log.error("Failed to register lawyer with email={}", lawyerDTO.getEmail(), e);
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("Registration failed: " + e.getMessage());
        }
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<?> handleJsonParseError(HttpMessageNotReadableException ex) {
        log.warn("JSON parse error while processing request", ex);
        return ResponseEntity.badRequest()
                .body("Invalid JSON format: " + ex.getMostSpecificCause().getMessage());
    }

    @GetMapping("/list")
    public ResponseEntity<List<LawyerSummary>> listLawyersForClients() {
        return ResponseEntity.ok(service.listLawyersForClients());
    }

    @GetMapping("/search")
    public ResponseEntity<?> searchLawyers(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String cityScope) {
        LawyerType lawyerType = null;
        if (type != null && !type.isBlank()) {
            try {
                lawyerType = LawyerType.valueOf(type.trim().toUpperCase());
            } catch (IllegalArgumentException ex) {
                return ResponseEntity.badRequest().body("Invalid practice type: " + type);
            }
        }
        return ResponseEntity.ok(service.searchLawyers(q, lawyerType, city, cityScope));
    }

    @GetMapping("/practice-types")
    public ResponseEntity<String[]> practiceTypes() {
        String[] names = Arrays.stream(LawyerType.values()).map(Enum::name).toArray(String[]::new);
        return ResponseEntity.ok(names);
    }

    @GetMapping("/dashboard-stats")
    public ResponseEntity<?> lawyerDashboardStats(@RequestParam Integer lawyerId) {
        try {
            LawyerDashboardStats stats = service.getLawyerDashboardStats(lawyerId);
            return ResponseEntity.ok(stats);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/request")
    public ResponseEntity<?> requestLawyer(@RequestBody CreateLawyerRequestDto dto) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(service.createClientRequest(dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/my-requests")
    public ResponseEntity<?> getMyClientRequests(@RequestParam Integer lawyerId) {
        try {
            List<LawyerRequestResponse> list = service.getClientRequestsForLawyer(lawyerId);
            return ResponseEntity.ok(list);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/my-accepted-cases")
    public ResponseEntity<?> getMyAcceptedCases(@RequestParam Integer lawyerId) {
        try {
            List<LawyerAcceptedCaseDto> list = service.getAcceptedCasesForLawyer(lawyerId);
            return ResponseEntity.ok(list);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/accepted-cases/{acceptanceId}/hearing")
    public ResponseEntity<?> updateClientHearing(
            @PathVariable Long acceptanceId,
            @RequestBody UpdateHearingDto body) {
        try {
            LawyerAcceptedCaseDto updated = service.updateClientHearing(acceptanceId, body);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping({"/clientAcceptedRequests", "/client/accepted-requests"})
    public ResponseEntity<?> clientAcceptedRequests(@RequestParam String clientEmail) {
        try {
            List<ClientAcceptedRequestSummary> list = service.getAcceptedRequestsForClient(clientEmail);
            return ResponseEntity.ok(list);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/requests/{requestId}/chat")
    public ResponseEntity<?> getCaseChatForClient(
            @PathVariable Long requestId,
            @RequestParam String clientEmail) {
        try {
            List<CaseChatMessageDto> list = service.getCaseChatForClient(requestId, clientEmail);
            return ResponseEntity.ok(list);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/requests/{requestId}/chat")
    public ResponseEntity<?> postCaseChatFromClient(
            @PathVariable Long requestId,
            @RequestBody PostCaseChatDto body) {
        try {
            CaseChatMessageDto saved = service.postCaseChatFromClient(requestId, body);
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    /**
     * Lawyer reads / posts the same case thread as the client.
     * Two URL shapes: {@code .../chat/lawyer} and {@code .../lawyer-chat} (same behaviour).
     */
    @GetMapping({"/requests/{requestId}/chat/lawyer", "/requests/{requestId}/lawyer-chat"})
    public ResponseEntity<?> getCaseChatForLawyer(
            @PathVariable Long requestId, @RequestParam Integer lawyerId) {
        try {
            List<CaseChatMessageDto> list = service.getCaseChatForLawyer(requestId, lawyerId);
            return ResponseEntity.ok(list);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping({"/requests/{requestId}/chat/lawyer", "/requests/{requestId}/lawyer-chat"})
    public ResponseEntity<?> postCaseChatFromLawyer(
            @PathVariable Long requestId, @RequestBody PostCaseChatLawyerDto body) {
        try {
            CaseChatMessageDto saved = service.postCaseChatFromLawyer(requestId, body);
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/requests/{requestId}/vakalatnama/approve")
    public ResponseEntity<?> approveVakalatnamaExtraction(
            @PathVariable Long requestId, @RequestBody ApproveVakalatnamaDto body) {
        try {
            return ResponseEntity.ok(service.approveVakalatnamaExtraction(requestId, body));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/requests/{requestId}/vakalatnama")
    public ResponseEntity<?> getVakalatnamaForLawyer(
            @PathVariable Long requestId, @RequestParam Integer lawyerId) {
        try {
            return ResponseEntity.ok(service.getVakalatnamaForLawyer(requestId, lawyerId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/requests/{requestId}/vakalatnama/client")
    public ResponseEntity<?> getVakalatnamaForClient(
            @PathVariable Long requestId, @RequestParam String clientEmail) {
        try {
            return ResponseEntity.ok(service.getVakalatnamaForClient(requestId, clientEmail));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/requests/{requestId}/respond")
    public ResponseEntity<?> respondToClientRequest(
            @PathVariable Long requestId,
            @RequestBody RespondToClientRequestDto body) {
        try {
            if (body.getLawyerId() == null || body.getDecision() == null || body.getDecision().isBlank()) {
                return ResponseEntity.badRequest().body("lawyerId and decision are required");
            }
            RequestStatus status;
            String d = body.getDecision().trim().toUpperCase();
            if (d.equals("ACCEPT") || d.equals("ACCEPTED")) {
                status = RequestStatus.ACCEPTED;
            } else if (d.equals("REJECT") || d.equals("REJECTED") || d.equals("DENY")) {
                status = RequestStatus.REJECTED;
            } else {
                return ResponseEntity.badRequest().body("decision must be ACCEPT or REJECT");
            }
            service.respondToClientRequest(requestId, body.getLawyerId(), status);
            /** Same response the dashboard uses — avoids stale counts from a follow-up GET. */
            LawyerDashboardStats freshStats = service.getLawyerDashboardStats(body.getLawyerId());
            return ResponseEntity.ok(freshStats);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest loginRequest){
        try {
            Lawyer lawyer = service.getLawyer(loginRequest);
            return ResponseEntity.ok(lawyer);
        } catch (ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode()).body(e.getReason());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("Login failed: " + e.getMessage());
        }
    }
}