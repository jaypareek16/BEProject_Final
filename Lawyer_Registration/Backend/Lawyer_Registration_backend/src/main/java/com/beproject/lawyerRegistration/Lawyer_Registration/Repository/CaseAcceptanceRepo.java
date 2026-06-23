package com.beproject.lawyerRegistration.Lawyer_Registration.Repository;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.CaseAcceptance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CaseAcceptanceRepo extends JpaRepository<CaseAcceptance, Long> {

    boolean existsByRequestId(Long requestId);

    Optional<CaseAcceptance> findByRequestId(Long requestId);

    /** {@link CaseAcceptance#getCaseInfo()} is EAGER so details load in one round-trip. */
    List<CaseAcceptance> findByLawyerIdOrderByAcceptedAtDesc(Integer lawyerId);
}
