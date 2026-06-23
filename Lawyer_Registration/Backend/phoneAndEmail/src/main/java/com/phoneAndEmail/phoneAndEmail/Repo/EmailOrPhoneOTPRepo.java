package com.phoneAndEmail.phoneAndEmail.Repo;

import com.phoneAndEmail.phoneAndEmail.Model.OTPResponse;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailOrPhoneOTPRepo extends JpaRepository<OTPResponse,Long> {

    public OTPResponse findByName(String name);
}
