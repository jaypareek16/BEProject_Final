package com.beproject.lawyerRegistration.Lawyer_Registration.Repository;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.Client;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ClientRepo extends JpaRepository<Client, Integer> {

    Optional<Client> findByEmailIgnoreCase(String email);
}
