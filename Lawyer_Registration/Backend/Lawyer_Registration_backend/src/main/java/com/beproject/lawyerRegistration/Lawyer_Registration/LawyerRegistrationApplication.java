package com.beproject.lawyerRegistration.Lawyer_Registration;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

import com.beproject.lawyerRegistration.Lawyer_Registration.config.ChatEncryptionProperties;
import com.beproject.lawyerRegistration.Lawyer_Registration.config.RateLimitProperties;

@SpringBootApplication
@EnableConfigurationProperties({ RateLimitProperties.class, ChatEncryptionProperties.class })
public class LawyerRegistrationApplication {

	public static void main(String[] args) {
		SpringApplication.run(LawyerRegistrationApplication.class, args);
	}

}
