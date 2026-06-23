package com.beproject.lawyerRegistration.Lawyer_Registration.Repository;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerRequestEntity;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.RequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

@Repository
public interface LawyerRequestRepo extends JpaRepository<LawyerRequestEntity, Long> {

    List<LawyerRequestEntity> findByLawyerIdOrderByCreatedAtDesc(Integer lawyerId);

    List<LawyerRequestEntity> findByClientEmailIgnoreCaseOrderByCreatedAtDesc(String clientEmail);

    List<LawyerRequestEntity> findByClientEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(
            String clientEmail, RequestStatus status);

    boolean existsByClientEmailIgnoreCaseAndStatusAndIdNot(
            String clientEmail, RequestStatus status, Long id);

    long countByLawyerId(Integer lawyerId);

    long countByLawyerIdAndStatus(Integer lawyerId, RequestStatus status);

    long countByLawyerIdAndCreatedAtGreaterThanEqual(Integer lawyerId, Instant createdAt);

    @Query("SELECT COUNT(DISTINCT r.clientEmail) FROM LawyerRequestEntity r WHERE r.lawyerId = :lawyerId AND r.status = :status")
    long countDistinctClientEmailsByLawyerAndStatus(
            @Param("lawyerId") Integer lawyerId,
            @Param("status") RequestStatus status);
}
