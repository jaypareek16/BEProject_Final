package com.phoneAndEmail.phoneAndEmail.Model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Data
@AllArgsConstructor
@NoArgsConstructor
public class OTPResponse {

    @Id
    public Long otpId;

    public String name;

    public String otp;

    public String mobile;

    public String email;
}
