package com.beproject.lawyerRegistration.Lawyer_Registration.Repository;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.VakalatnamaExtractionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface VakalatnamaExtractionRepo extends JpaRepository<VakalatnamaExtractionEntity, Long> {

    Optional<VakalatnamaExtractionEntity> findByRequestId(Long requestId);
}
