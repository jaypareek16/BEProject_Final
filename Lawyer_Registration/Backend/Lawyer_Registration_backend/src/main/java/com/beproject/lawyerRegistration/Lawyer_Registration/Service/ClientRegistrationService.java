package com.beproject.lawyerRegistration.Lawyer_Registration.Service;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.Client;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ClientRegistrationRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LoginRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Repository.ClientRepo;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Optional;

@Service
public class ClientRegistrationService {

    private final ClientRepo clientRepo;

    public ClientRegistrationService(ClientRepo clientRepo) {
        this.clientRepo = clientRepo;
    }

    public Client register(ClientRegistrationRequest req) {
        if (req.getPersonalInfo() == null || req.getPersonalInfo().getEmail() == null
                || req.getPersonalInfo().getEmail().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is required");
        }

        String email = req.getPersonalInfo().getEmail().trim();
        if (clientRepo.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        String plainPassword = req.getPersonalInfo().getPassword();
        if (plainPassword == null || plainPassword.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is required");
        }

        Client c = new Client();
        var p = req.getPersonalInfo();
        c.setFullName(p.getFullName() != null ? p.getFullName().trim() : null);
        c.setEmail(email);
        c.setPassword(plainPassword);
        c.setMobile(p.getMobile() != null ? p.getMobile().trim() : null);
        c.setGender(p.getGender() != null ? p.getGender().trim() : null);

        if (p.getDateOfBirth() != null && !p.getDateOfBirth().isBlank()) {
            try {
                c.setDateOfBirth(LocalDate.parse(p.getDateOfBirth().trim()));
            } catch (DateTimeParseException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid date of birth format");
            }
        }

        if (req.getAddress() != null) {
            var a = req.getAddress();
            c.setAddressLine1(trimOrNull(a.getAddressLine1()));
            c.setAddressLine2(trimOrNull(a.getAddressLine2()));
            c.setCity(trimOrNull(a.getCity()));
            c.setState(trimOrNull(a.getState()));
            c.setPincode(trimOrNull(a.getPincode()));
        }

        if (req.getIdentification() != null) {
            var i = req.getIdentification();
            c.setAadhaarNumber(trimOrNull(i.getAadhaarNumber()));
            c.setPanNumber(trimOrNull(i.getPanNumber()));
        }

        return clientRepo.save(c);
    }

    public Client login(LoginRequest loginRequest) {
        if (loginRequest.getEmail() == null || loginRequest.getPassword() == null) {
            return null;
        }
        Optional<Client> opt = clientRepo.findByEmailIgnoreCase(loginRequest.getEmail().trim());
        if (opt.isEmpty()) {
            return null;
        }
        Client c = opt.get();
        if (c.getPassword() == null || !c.getPassword().equals(loginRequest.getPassword())) {
            return null;
        }
        return c;
    }

    private static String trimOrNull(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }
}
