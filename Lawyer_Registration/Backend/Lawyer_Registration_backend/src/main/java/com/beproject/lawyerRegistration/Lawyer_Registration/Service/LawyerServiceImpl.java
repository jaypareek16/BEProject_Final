package com.beproject.lawyerRegistration.Lawyer_Registration.Service;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CreateLawyerRequestDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.Lawyer;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CaseChatMessageDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ClientAcceptedRequestSummary;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerAcceptedCaseDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerRequestEntity;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.PostCaseChatDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.PostCaseChatLawyerDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerDashboardStats;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ApproveVakalatnamaDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerRequestResponse;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerSummary;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerType;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LoginRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.RequestStatus;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.UpdateHearingDto;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.VakalatnamaExtractionViewDto;

import java.util.List;

public interface LawyerServiceImpl {

    Lawyer registerLawyer(Lawyer lawyer);

    Lawyer getLawyer(LoginRequest loginRequest);

    void deleteLawyer(String email);

    List<LawyerSummary> listLawyersForClients();

    List<LawyerSummary> searchLawyers(String q, LawyerType type, String city, String cityScope);

    LawyerRequestEntity createClientRequest(CreateLawyerRequestDto dto);

    List<LawyerRequestResponse> getClientRequestsForLawyer(Integer lawyerId);

    LawyerRequestEntity respondToClientRequest(Long requestId, Integer lawyerId, RequestStatus newStatus);

    LawyerDashboardStats getLawyerDashboardStats(Integer lawyerId);

    List<LawyerAcceptedCaseDto> getAcceptedCasesForLawyer(Integer lawyerId);

    LawyerAcceptedCaseDto updateClientHearing(Long acceptanceId, UpdateHearingDto dto);

    List<ClientAcceptedRequestSummary> getAcceptedRequestsForClient(String clientEmail);

    List<CaseChatMessageDto> getCaseChatForClient(Long requestId, String clientEmail);

    CaseChatMessageDto postCaseChatFromClient(Long requestId, PostCaseChatDto dto);

    List<CaseChatMessageDto> getCaseChatForLawyer(Long requestId, Integer lawyerId);

    CaseChatMessageDto postCaseChatFromLawyer(Long requestId, PostCaseChatLawyerDto dto);

    VakalatnamaExtractionViewDto approveVakalatnamaExtraction(Long requestId, ApproveVakalatnamaDto dto);

    VakalatnamaExtractionViewDto getVakalatnamaForLawyer(Long requestId, Integer lawyerId);

    VakalatnamaExtractionViewDto getVakalatnamaForClient(Long requestId, String clientEmail);
}
