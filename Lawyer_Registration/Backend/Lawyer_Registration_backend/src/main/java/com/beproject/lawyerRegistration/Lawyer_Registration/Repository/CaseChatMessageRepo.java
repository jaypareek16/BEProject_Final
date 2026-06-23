package com.beproject.lawyerRegistration.Lawyer_Registration.Repository;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CaseChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CaseChatMessageRepo extends JpaRepository<CaseChatMessage, Long> {

    List<CaseChatMessage> findByRequestIdOrderByCreatedAtAsc(Long requestId);

    @Modifying
    @Query("DELETE FROM CaseChatMessage m WHERE m.requestId = :requestId")
    void deleteByRequestId(@Param("requestId") Long requestId);
}
