package com.phoneAndEmail.phoneAndEmail.Service;


import com.phoneAndEmail.phoneAndEmail.Model.OTPResponse;

public interface EmailOrPhoneServiceInterface {
    String GenerateOTP();

    Long sendOtpThroughPhone();

    String sendOtpThroughEmail(OTPResponse otpResponse);

    Boolean verifyMobileOtp();

    Boolean verifyEmailOtp(OTPResponse otpResponse) throws Exception;
}
