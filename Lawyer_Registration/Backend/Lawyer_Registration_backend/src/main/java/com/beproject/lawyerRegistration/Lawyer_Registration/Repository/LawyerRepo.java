package com.beproject.lawyerRegistration.Lawyer_Registration.Repository;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.Lawyer;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LawyerType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LawyerRepo extends JpaRepository<Lawyer, Integer> {

    Lawyer findByEmail(String email);

    Lawyer findByEmailIgnoreCase(String email);

    List<Lawyer> findByLawyerType(LawyerType lawyerType);

    @Query("SELECT l FROM Lawyer l WHERE " +
            "(:q IS NULL OR TRIM(:q) = '' OR LOWER(l.fullName) LIKE LOWER(CONCAT('%', :q, '%'))) AND " +
            "(:type IS NULL OR l.lawyerType = :type) AND " +
            "(:cityScope = 'ALL' OR :city IS NULL OR TRIM(:city) = '' OR " +
            " (:cityScope = 'SAME' AND (" +
            "   (l.district IS NOT NULL AND LOWER(TRIM(l.district)) = LOWER(TRIM(:city))) OR " +
            "   (l.taluka IS NOT NULL AND LOWER(TRIM(l.taluka)) = LOWER(TRIM(:city))))) OR " +
            " (:cityScope = 'OTHER' AND NOT (" +
            "   (l.district IS NOT NULL AND LOWER(TRIM(l.district)) = LOWER(TRIM(:city))) OR " +
            "   (l.taluka IS NOT NULL AND LOWER(TRIM(l.taluka)) = LOWER(TRIM(:city))))))")
    List<Lawyer> search(
            @Param("q") String q,
            @Param("type") LawyerType type,
            @Param("city") String city,
            @Param("cityScope") String cityScope);
}
