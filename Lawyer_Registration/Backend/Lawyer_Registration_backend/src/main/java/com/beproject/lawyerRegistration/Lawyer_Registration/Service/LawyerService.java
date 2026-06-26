package com.beproject.lawyerRegistration.Lawyer_Registration.Service;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ApproveVakalatnamaDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CaseAcceptance;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CaseChatMessage;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CaseChatMessageDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CaseInfo;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ChatSenderRole;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ClientAcceptedRequestSummary;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CreateLawyerRequestDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.Lawyer;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerAcceptedCaseDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerRequestEntity;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.PostCaseChatDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.PostCaseChatLawyerDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerDashboardStats;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerRequestResponse;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerSummary;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerType;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LoginRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.RequestStatus;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.UpdateHearingDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.VakalatnamaExtractionEntity;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.VakalatnamaExtractionStatus;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.VakalatnamaExtractionViewDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Repository.CaseAcceptanceRepo;
import com.beproject.lawyerRegistration.Lawyer_Registration.Repository.CaseChatMessageRepo;
import com.beproject.lawyerRegistration.Lawyer_Registration.Repository.LawyerRepo;
import com.beproject.lawyerRegistration.Lawyer_Registration.Repository.LawyerRequestRepo;
import com.beproject.lawyerRegistration.Lawyer_Registration.Repository.VakalatnamaExtractionRepo;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;
import com.beproject.lawyerRegistration.Lawyer_Registration.util.AuthValidationUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class LawyerService implements LawyerServiceImpl {

    private final LawyerRepo repo;
    private final LawyerRequestRepo lawyerRequestRepo;
    private final CaseAcceptanceRepo caseAcceptanceRepo;
    private final CaseChatMessageRepo caseChatMessageRepo;
    private final VakalatnamaExtractionRepo vakalatnamaExtractionRepo;
    private final ChatEncryptionService chatEncryptionService;
    /** Spring Boot 4 / Jackson 3 — use JsonMapper, not com.fasterxml.jackson.databind.ObjectMapper. */
    private final JsonMapper jsonMapper;

    public LawyerService(
            LawyerRepo repo,
            LawyerRequestRepo lawyerRequestRepo,
            CaseAcceptanceRepo caseAcceptanceRepo,
            CaseChatMessageRepo caseChatMessageRepo,
            VakalatnamaExtractionRepo vakalatnamaExtractionRepo,
            ChatEncryptionService chatEncryptionService,
            JsonMapper jsonMapper) {
        this.repo = repo;
        this.lawyerRequestRepo = lawyerRequestRepo;
        this.caseAcceptanceRepo = caseAcceptanceRepo;
        this.caseChatMessageRepo = caseChatMessageRepo;
        this.vakalatnamaExtractionRepo = vakalatnamaExtractionRepo;
        this.chatEncryptionService = chatEncryptionService;
        this.jsonMapper = jsonMapper;
    }

    @Override
    public Lawyer registerLawyer(Lawyer lawyer) {
        AuthValidationUtil.validateLawyerRegistration(lawyer);

        String email = AuthValidationUtil.normalizeEmail(lawyer.getEmail());
        if (repo.findByEmailIgnoreCase(email) != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        lawyer.setEmail(email);
        lawyer.setFullName(AuthValidationUtil.normalize(lawyer.getFullName()));
        lawyer.setMobile(AuthValidationUtil.digitsOnly(lawyer.getMobile()));
        lawyer.setGender(AuthValidationUtil.normalize(lawyer.getGender()));
        lawyer.setAadhaar(AuthValidationUtil.digitsOnly(lawyer.getAadhaar()));
        lawyer.setPan(AuthValidationUtil.normalizePan(lawyer.getPan()));
        lawyer.setEnrollmentNo(AuthValidationUtil.normalize(lawyer.getEnrollmentNo()));
        lawyer.setBarCouncil(AuthValidationUtil.normalize(lawyer.getBarCouncil()));
        lawyer.setBarAssociationName(AuthValidationUtil.normalize(lawyer.getBarAssociationName()));
        lawyer.setDistrict(AuthValidationUtil.normalize(lawyer.getDistrict()));
        lawyer.setTaluka(AuthValidationUtil.normalize(lawyer.getTaluka()));
        lawyer.setMembershipDuration(AuthValidationUtil.normalize(lawyer.getMembershipDuration()));
        lawyer.setNominatedOrElected(AuthValidationUtil.normalize(lawyer.getNominatedOrElected()));
        lawyer.setProposerBarCouncilId(AuthValidationUtil.normalize(lawyer.getProposerBarCouncilId()));
        lawyer.setSeconderBarCouncilId(AuthValidationUtil.normalize(lawyer.getSeconderBarCouncilId()));

        return repo.save(lawyer);
    }

    @Override
    public Lawyer getLawyer(LoginRequest loginRequest) {
        AuthValidationUtil.validateLogin(loginRequest);
        String email = AuthValidationUtil.normalizeEmail(loginRequest.getEmail());
        Lawyer lawyer = repo.findByEmailIgnoreCase(email);
        if (lawyer == null
                || lawyer.getPassword() == null
                || !lawyer.getPassword().equals(loginRequest.getPassword())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        return lawyer;
    }

    @Override
    public void deleteLawyer(String email) {
        Lawyer lawyer = repo.findByEmail(email);
        if (lawyer != null) {
            repo.delete(lawyer);
        }
    }

    @Override
    public List<LawyerSummary> listLawyersForClients() {
        return repo.findAll().stream().map(LawyerSummary::new).collect(Collectors.toList());
    }

    @Override
    public List<LawyerSummary> searchLawyers(String q, LawyerType type, String city, String cityScope) {
        String query = q == null ? "" : q.trim();
        String cityFilter = null;
        if (city != null && !city.isBlank()) {
            cityFilter = city.trim();
        }
        String scope = "ALL";
        if (cityScope != null && !cityScope.isBlank()) {
            String s = cityScope.trim().toUpperCase();
            if ("SAME".equals(s) || "OTHER".equals(s) || "ALL".equals(s)) {
                scope = s;
            }
        } else if (cityFilter != null) {
            scope = "SAME";
        }
        if (cityFilter == null) {
            scope = "ALL";
        }
        return repo.search(query, type, cityFilter, scope).stream()
                .map(LawyerSummary::new)
                .collect(Collectors.toList());
    }

    @Override
    public LawyerRequestEntity createClientRequest(CreateLawyerRequestDto dto) {
        if (dto.getLawyerId() == null) {
            throw new IllegalArgumentException("lawyerId is required");
        }
        if (dto.getClientName() == null || dto.getClientName().isBlank()) {
            throw new IllegalArgumentException("clientName is required");
        }
        if (dto.getClientEmail() == null || dto.getClientEmail().isBlank()) {
            throw new IllegalArgumentException("clientEmail is required");
        }
        Lawyer lawyer = repo.findById(dto.getLawyerId())
                .orElseThrow(() -> new IllegalArgumentException("Lawyer not found: " + dto.getLawyerId()));

        LawyerRequestEntity entity = new LawyerRequestEntity();
        entity.setLawyerId(lawyer.getLawyer_id());
        entity.setClientName(dto.getClientName().trim());
        entity.setClientEmail(dto.getClientEmail().trim());
        entity.setClientPhone(dto.getClientPhone() != null ? dto.getClientPhone().trim() : null);
        entity.setMessage(dto.getMessage() != null ? dto.getMessage().trim() : null);
        return lawyerRequestRepo.save(entity);
    }

    @Override
    public List<LawyerRequestResponse> getClientRequestsForLawyer(Integer lawyerId) {
        if (lawyerId == null) {
            throw new IllegalArgumentException("lawyerId is required");
        }
        List<LawyerRequestEntity> rows =
                lawyerRequestRepo.findByLawyerIdOrderByCreatedAtDesc(lawyerId);
        return rows.stream()
                .map(e -> {
                    String lawyerName = repo.findById(e.getLawyerId())
                            .map(Lawyer::getFullName)
                            .orElse("Unknown lawyer");
                    return new LawyerRequestResponse(e, lawyerName);
                })
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public LawyerRequestEntity respondToClientRequest(Long requestId, Integer lawyerId, RequestStatus newStatus) {
        if (requestId == null || lawyerId == null) {
            throw new IllegalArgumentException("requestId and lawyerId are required");
        }
        if (newStatus != RequestStatus.ACCEPTED && newStatus != RequestStatus.REJECTED) {
            throw new IllegalArgumentException("Only ACCEPTED or REJECTED is allowed");
        }
        LawyerRequestEntity entity = lawyerRequestRepo.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found"));
        if (!entity.getLawyerId().equals(lawyerId)) {
            throw new IllegalArgumentException("This request does not belong to you");
        }
        if (entity.getStatus() != RequestStatus.PENDING) {
            throw new IllegalArgumentException("This request was already answered");
        }
        if (newStatus == RequestStatus.ACCEPTED) {
            String clientEmail = entity.getClientEmail();
            if (clientEmail != null && !clientEmail.isBlank()) {
                if (lawyerRequestRepo.existsByClientEmailIgnoreCaseAndStatusAndIdNot(
                        clientEmail.trim(), RequestStatus.ACCEPTED, requestId)) {
                    throw new IllegalArgumentException(
                            "This client's case has already been accepted by another lawyer.");
                }
            }
        }
        entity.setStatus(newStatus);
        LawyerRequestEntity saved = lawyerRequestRepo.save(entity);
        lawyerRequestRepo.flush();

        if (newStatus == RequestStatus.ACCEPTED && !caseAcceptanceRepo.existsByRequestId(saved.getId())) {
            Lawyer lawyerRow = repo.findById(lawyerId).orElse(null);
            String practiceTypeLabel = "GENERAL";
            if (lawyerRow != null && lawyerRow.getLawyerType() != null) {
                practiceTypeLabel = lawyerRow.getLawyerType().name();
            }

            CaseAcceptance acceptance = new CaseAcceptance();
            acceptance.setLawyerId(saved.getLawyerId());
            acceptance.setRequestId(saved.getId());
            acceptance.setClientName(saved.getClientName());
            acceptance.setClientEmail(saved.getClientEmail());
            acceptance.setClientPhone(saved.getClientPhone());
            acceptance.setAcceptedAt(Instant.now());

            CaseInfo caseInfo = new CaseInfo();
            caseInfo.setAcceptance(acceptance);
            acceptance.setCaseInfo(caseInfo);

            String client = saved.getClientName() != null ? saved.getClientName().trim() : "";
            String title = !client.isEmpty() ? "Matter — " + client : "Client matter #" + saved.getId();
            caseInfo.setCaseTitle(title);
            caseInfo.setCaseType(practiceTypeLabel);
            if (saved.getMessage() != null && !saved.getMessage().isBlank()) {
                caseInfo.setDescription(saved.getMessage().trim());
            }

            caseAcceptanceRepo.save(acceptance);
        }

        // Same client email: delete all other requests (chat + stray acceptance first); only the accepted row remains.
        if (newStatus == RequestStatus.ACCEPTED) {
            String ce = saved.getClientEmail();
            if (ce != null && !ce.isBlank()) {
                List<LawyerRequestEntity> allForClient =
                        lawyerRequestRepo.findByClientEmailIgnoreCaseOrderByCreatedAtDesc(ce.trim());
                for (LawyerRequestEntity other : allForClient) {
                    if (other.getId().equals(saved.getId())) {
                        continue;
                    }
                    caseChatMessageRepo.deleteByRequestId(other.getId());
                    Optional<CaseAcceptance> acc = caseAcceptanceRepo.findByRequestId(other.getId());
                    acc.ifPresent(caseAcceptanceRepo::delete);
                    lawyerRequestRepo.delete(other);
                }
            }
        }

        return saved;
    }

    @Override
    @Transactional(readOnly = true)
    public List<LawyerAcceptedCaseDto> getAcceptedCasesForLawyer(Integer lawyerId) {
        if (lawyerId == null) {
            throw new IllegalArgumentException("lawyerId is required");
        }
        String lawyerName = repo.findById(lawyerId).map(Lawyer::getFullName).orElse("");
        return caseAcceptanceRepo.findByLawyerIdOrderByAcceptedAtDesc(lawyerId).stream()
                .map(a -> new LawyerAcceptedCaseDto(a, lawyerName))
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public LawyerAcceptedCaseDto updateClientHearing(Long acceptanceId, UpdateHearingDto dto) {
        if (acceptanceId == null) {
            throw new IllegalArgumentException("acceptanceId is required");
        }
        if (dto == null || dto.getLawyerId() == null) {
            throw new IllegalArgumentException("lawyerId is required");
        }

        CaseAcceptance acceptance = caseAcceptanceRepo.findById(acceptanceId)
                .orElseThrow(() -> new IllegalArgumentException("Accepted case not found"));
        if (!acceptance.getLawyerId().equals(dto.getLawyerId())) {
            throw new IllegalArgumentException("This case does not belong to you");
        }

        CaseInfo caseInfo = acceptance.getCaseInfo();
        if (caseInfo == null) {
            caseInfo = new CaseInfo();
            caseInfo.setAcceptance(acceptance);
            acceptance.setCaseInfo(caseInfo);
        }

        String dateRaw = dto.getNextHearingDate();
        if (dateRaw == null || dateRaw.isBlank()) {
            caseInfo.setNextHearingDate(null);
            caseInfo.setNextHearingTime(null);
        } else {
            try {
                caseInfo.setNextHearingDate(LocalDate.parse(dateRaw.trim()));
            } catch (DateTimeParseException e) {
                throw new IllegalArgumentException("Invalid hearing date; use yyyy-MM-dd");
            }
            String timeRaw = dto.getNextHearingTime();
            if (timeRaw == null || timeRaw.isBlank()) {
                caseInfo.setNextHearingTime(null);
            } else {
                caseInfo.setNextHearingTime(timeRaw.trim());
            }
        }

        String court = AuthValidationUtil.normalize(dto.getCourtName());
        if (court != null) {
            caseInfo.setCourtName(court);
        }

        CaseAcceptance saved = caseAcceptanceRepo.save(acceptance);
        String lawyerName = repo.findById(saved.getLawyerId()).map(Lawyer::getFullName).orElse("");
        return new LawyerAcceptedCaseDto(saved, lawyerName);
    }

    @Override
    public LawyerDashboardStats getLawyerDashboardStats(Integer lawyerId) {
        if (lawyerId == null) {
            throw new IllegalArgumentException("lawyerId is required");
        }
        Lawyer lawyer = repo.findById(lawyerId)
                .orElseThrow(() -> new IllegalArgumentException("Lawyer not found: " + lawyerId));

        LawyerDashboardStats stats = new LawyerDashboardStats();
        stats.setLawyerFullName(lawyer.getFullName());
        stats.setEnrollmentNo(lawyer.getEnrollmentNo());
        stats.setDistrict(lawyer.getDistrict());
        stats.setTaluka(lawyer.getTaluka());

        stats.setTotalCases(lawyerRequestRepo.countByLawyerId(lawyerId));
        stats.setPendingCases(lawyerRequestRepo.countByLawyerIdAndStatus(lawyerId, RequestStatus.PENDING));
        stats.setActiveCases(
                lawyerRequestRepo.countByLawyerIdAndStatus(lawyerId, RequestStatus.ACCEPTED));

        Instant startOfMonth = ZonedDateTime.now(ZoneId.systemDefault())
                .toLocalDate()
                .withDayOfMonth(1)
                .atStartOfDay(ZoneId.systemDefault())
                .toInstant();
        stats.setThisMonthCases(
                lawyerRequestRepo.countByLawyerIdAndCreatedAtGreaterThanEqual(lawyerId, startOfMonth));

        return stats;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ClientAcceptedRequestSummary> getAcceptedRequestsForClient(String clientEmail) {
        if (clientEmail == null || clientEmail.isBlank()) {
            throw new IllegalArgumentException("clientEmail is required");
        }
        String email = clientEmail.trim();
        return lawyerRequestRepo
                .findByClientEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(email, RequestStatus.ACCEPTED)
                .stream()
                .map(
                        e -> {
                            Lawyer lawyer = repo.findById(e.getLawyerId()).orElse(null);
                            String lawyerName = lawyer != null ? lawyer.getFullName() : "Advocate";
                            String enrollmentNo = lawyer != null ? lawyer.getEnrollmentNo() : null;
                            String mobile = lawyer != null ? lawyer.getMobile() : null;
                            String barCouncil = lawyer != null ? lawyer.getBarCouncil() : null;
                            return new ClientAcceptedRequestSummary(
                                    e.getId(),
                                    e.getLawyerId(),
                                    lawyerName,
                                    enrollmentNo,
                                    mobile,
                                    barCouncil,
                                    e.getMessage(),
                                    e.getCreatedAt());
                        })
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<CaseChatMessageDto> getCaseChatForClient(Long requestId, String clientEmail) {
        loadAcceptedRequestForClient(requestId, clientEmail);
        return caseChatMessageRepo.findByRequestIdOrderByCreatedAtAsc(requestId).stream()
                .map(this::toChatDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public CaseChatMessageDto postCaseChatFromClient(Long requestId, PostCaseChatDto dto) {
        if (dto == null || dto.getClientEmail() == null || dto.getClientEmail().isBlank()) {
            throw new IllegalArgumentException("clientEmail is required");
        }
        String body = dto.getMessage() == null ? "" : dto.getMessage().trim();
        if (body.isEmpty()) {
            throw new IllegalArgumentException("message cannot be empty");
        }
        if (body.length() > 4000) {
            throw new IllegalArgumentException("message is too long");
        }
        loadAcceptedRequestForClient(requestId, dto.getClientEmail().trim());

        CaseChatMessage m = new CaseChatMessage();
        m.setRequestId(requestId);
        m.setSenderRole(ChatSenderRole.CLIENT);
        m.setBody(chatEncryptionService.encrypt(body, requestId));
        return toChatDto(caseChatMessageRepo.save(m));
    }

    @Override
    @Transactional(readOnly = true)
    public List<CaseChatMessageDto> getCaseChatForLawyer(Long requestId, Integer lawyerId) {
        loadAcceptedRequestForLawyer(requestId, lawyerId);
        return caseChatMessageRepo.findByRequestIdOrderByCreatedAtAsc(requestId).stream()
                .map(this::toChatDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public CaseChatMessageDto postCaseChatFromLawyer(Long requestId, PostCaseChatLawyerDto dto) {
        if (dto == null || dto.getLawyerId() == null) {
            throw new IllegalArgumentException("lawyerId is required");
        }
        String body = dto.getMessage() == null ? "" : dto.getMessage().trim();
        if (body.isEmpty()) {
            throw new IllegalArgumentException("message cannot be empty");
        }
        if (body.length() > 4000) {
            throw new IllegalArgumentException("message is too long");
        }
        loadAcceptedRequestForLawyer(requestId, dto.getLawyerId());

        CaseChatMessage m = new CaseChatMessage();
        m.setRequestId(requestId);
        m.setSenderRole(ChatSenderRole.LAWYER);
        m.setBody(chatEncryptionService.encrypt(body, requestId));
        return toChatDto(caseChatMessageRepo.save(m));
    }

    private CaseChatMessageDto toChatDto(CaseChatMessage entity) {
        CaseChatMessageDto dto = new CaseChatMessageDto();
        dto.setId(entity.getId());
        dto.setRequestId(entity.getRequestId());
        dto.setSenderRole(entity.getSenderRole());
        dto.setBody(chatEncryptionService.decrypt(entity.getBody(), entity.getRequestId()));
        dto.setCreatedAt(entity.getCreatedAt());
        return dto;
    }

    private LawyerRequestEntity loadAcceptedRequestForLawyer(Long requestId, Integer lawyerId) {
        if (lawyerId == null) {
            throw new IllegalArgumentException("lawyerId is required");
        }
        LawyerRequestEntity e = lawyerRequestRepo
                .findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found"));
        if (e.getStatus() != RequestStatus.ACCEPTED) {
            throw new IllegalArgumentException(
                    "Chat is only available after you accept this case");
        }
        if (e.getLawyerId() == null || !e.getLawyerId().equals(lawyerId)) {
            throw new IllegalArgumentException("This case does not belong to you");
        }
        return e;
    }

    private LawyerRequestEntity loadAcceptedRequestForClient(Long requestId, String clientEmail) {
        LawyerRequestEntity e = lawyerRequestRepo
                .findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found"));
        if (e.getStatus() != RequestStatus.ACCEPTED) {
            throw new IllegalArgumentException(
                    "Chat is only available after the lawyer accepts this case");
        }
        if (e.getClientEmail() == null
                || !e.getClientEmail().trim().equalsIgnoreCase(clientEmail.trim())) {
            throw new IllegalArgumentException("This case does not belong to you");
        }
        return e;
    }

    @Override
    @Transactional
    public VakalatnamaExtractionViewDto approveVakalatnamaExtraction(Long requestId, ApproveVakalatnamaDto dto) {
        if (dto.getClientEmail() == null || dto.getClientEmail().isBlank()) {
            throw new IllegalArgumentException("clientEmail is required");
        }
        if (dto.getExtractedData() == null || dto.getExtractedData().isEmpty()) {
            throw new IllegalArgumentException("extractedData is required");
        }
        loadAcceptedRequestForClient(requestId, dto.getClientEmail().trim());
        try {
            String json = jsonMapper.writeValueAsString(dto.getExtractedData());
            VakalatnamaExtractionEntity e =
                    vakalatnamaExtractionRepo
                            .findByRequestId(requestId)
                            .orElseGet(VakalatnamaExtractionEntity::new);
            e.setRequestId(requestId);
            e.setStatus(VakalatnamaExtractionStatus.APPROVED);
            e.setExtractedDataJson(json);
            e.setClientApprovedAt(Instant.now());
            VakalatnamaExtractionEntity saved = vakalatnamaExtractionRepo.save(e);
            return toVakalatnamaView(saved);
        } catch (JacksonException ex) {
            throw new IllegalArgumentException("Invalid extracted data");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public VakalatnamaExtractionViewDto getVakalatnamaForLawyer(Long requestId, Integer lawyerId) {
        if (lawyerId == null) {
            throw new IllegalArgumentException("lawyerId is required");
        }
        LawyerRequestEntity req =
                lawyerRequestRepo
                        .findById(requestId)
                        .orElseThrow(() -> new IllegalArgumentException("Request not found"));
        if (!req.getLawyerId().equals(lawyerId)) {
            throw new IllegalArgumentException("This request does not belong to you");
        }
        if (req.getStatus() != RequestStatus.ACCEPTED) {
            throw new IllegalArgumentException("Case is not accepted");
        }
        return vakalatnamaExtractionRepo
                .findByRequestId(requestId)
                .map(this::toVakalatnamaView)
                .orElseGet(VakalatnamaExtractionViewDto::empty);
    }

    @Override
    @Transactional(readOnly = true)
    public VakalatnamaExtractionViewDto getVakalatnamaForClient(Long requestId, String clientEmail) {
        loadAcceptedRequestForClient(requestId, clientEmail);
        return vakalatnamaExtractionRepo
                .findByRequestId(requestId)
                .map(this::toVakalatnamaView)
                .orElseGet(VakalatnamaExtractionViewDto::empty);
    }

    private VakalatnamaExtractionViewDto toVakalatnamaView(VakalatnamaExtractionEntity e) {
        try {
            Map<String, Object> map =
                    jsonMapper.readValue(
                            e.getExtractedDataJson(), new TypeReference<Map<String, Object>>() {});
            VakalatnamaExtractionViewDto d = new VakalatnamaExtractionViewDto();
            d.setApproved(true);
            d.setExtractedData(map);
            d.setClientApprovedAt(e.getClientApprovedAt());
            return d;
        } catch (JacksonException ex) {
            throw new IllegalStateException("Stored extraction is invalid");
        }
    }
}