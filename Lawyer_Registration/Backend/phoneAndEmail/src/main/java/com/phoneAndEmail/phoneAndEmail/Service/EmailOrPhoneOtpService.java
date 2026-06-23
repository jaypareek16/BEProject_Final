package com.phoneAndEmail.phoneAndEmail.Service;

import com.phoneAndEmail.phoneAndEmail.Model.OTPResponse;
import com.phoneAndEmail.phoneAndEmail.Repo.EmailOrPhoneOTPRepo;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import java.security.SecureRandom;


@Service
public class EmailOrPhoneOtpService implements EmailOrPhoneServiceInterface{

    private final JavaMailSender javaMailSender;

    private final EmailOrPhoneOTPRepo repo;

    @Value("${spring.mail.username}")
    private String mailFrom;




    public EmailOrPhoneOtpService(EmailOrPhoneOTPRepo repo,JavaMailSender javaMailSender){
        this.repo=repo;
        this.javaMailSender=javaMailSender;
    }
    @Override
    public String GenerateOTP() {
        SecureRandom random = new SecureRandom();
        int otp = 100000 + random.nextInt(900000);
        String x =  String.valueOf(otp);
        return x.substring(0,3)+" "+x.substring(3,x.length());
    }

    @Override
    public Long sendOtpThroughPhone() {
        return null;
    }

    @Override
    public String sendOtpThroughEmail(OTPResponse otpResponse) {
        String otp = GenerateOTP();
         otpResponse.setOtp(otp);
         repo.save(otpResponse);
         String to = otpResponse.getEmail();
         String subject = "OTP-code for your honor registration";
         String body = """
                 Hi """ + otpResponse.getName() + """
                 Your OTP for registration is : """ + otp + """
                 
                 Thank you.
                 
                 Best Regards,
                 Team Your Honor""";

         if (to==null || to.trim().isEmpty()){
             throw new IllegalArgumentException("Receiver's Mail cannot be empty");
         }
         try {
             SimpleMailMessage simpleMailMessage = new SimpleMailMessage();
            simpleMailMessage.setFrom(mailFrom);
        simpleMailMessage.setSubject(subject);
            simpleMailMessage.setText(body);
            simpleMailMessage.setTo(to);
         javaMailSender.send(simpleMailMessage);
            System.out.println("Mail sent Successfully and the otp is : " + otp );
        }catch(Exception exception){
             exception.printStackTrace();
        }

        return otp;
    }

    @Override
    public Boolean verifyMobileOtp() {
        return null;
    }

    @Override
    public Boolean verifyEmailOtp(OTPResponse info) throws Exception {
        OTPResponse people = repo.findByName(info.getName());
        if (people==null){
            throw new Exception("Email is not reigstered");
        }
        if (info.getOtp().equals(people.getOtp())){
            return true;
        }
        return false;
    }
}
