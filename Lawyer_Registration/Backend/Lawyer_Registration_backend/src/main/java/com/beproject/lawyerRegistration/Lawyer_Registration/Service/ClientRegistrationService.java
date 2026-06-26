package com.beproject.lawyerRegistration.Lawyer_Registration.Service;

import com.beproject.lawyerRegistration.Lawyer_Registration.Model.Client;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.ClientRegistrationRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Model.LoginRequest;
import com.beproject.lawyerRegistration.Lawyer_Registration.Repository.ClientRepo;
import com.beproject.lawyerRegistration.Lawyer_Registration.util.AuthValidationUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.Optional;

@Service
public class ClientRegistrationService {

    private final ClientRepo clientRepo;

    public ClientRegistrationService(ClientRepo clientRepo) {
        this.clientRepo = clientRepo;
    }

    public Client register(ClientRegistrationRequest req) {
        AuthValidationUtil.validateClientRegistration(req);

        String email = AuthValidationUtil.normalizeEmail(req.getPersonalInfo().getEmail());
        if (clientRepo.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        Client c = new Client();
        var p = req.getPersonalInfo();
        c.setFullName(AuthValidationUtil.normalize(p.getFullName()));
        c.setEmail(email);
        c.setPassword(p.getPassword());
        c.setMobile(AuthValidationUtil.digitsOnly(p.getMobile()));
        c.setGender(AuthValidationUtil.normalize(p.getGender()));
        c.setDateOfBirth(LocalDate.parse(p.getDateOfBirth().trim()));

        var a = req.getAddress();
        c.setAddressLine1(AuthValidationUtil.normalize(a.getAddressLine1()));
        c.setAddressLine2(AuthValidationUtil.normalize(a.getAddressLine2()));
        c.setCity(AuthValidationUtil.normalize(a.getCity()));
        c.setState(AuthValidationUtil.normalize(a.getState()));
        c.setPincode(AuthValidationUtil.digitsOnly(a.getPincode()));

        var i = req.getIdentification();
        c.setAadhaarNumber(AuthValidationUtil.digitsOnly(i.getAadhaarNumber()));
        c.setPanNumber(AuthValidationUtil.normalizePan(i.getPanNumber()));

        return clientRepo.save(c);
    }

    public Client login(LoginRequest loginRequest) {
        AuthValidationUtil.validateLogin(loginRequest);
        String email = AuthValidationUtil.normalizeEmail(loginRequest.getEmail());
        Optional<Client> opt = clientRepo.findByEmailIgnoreCase(email);
        if (opt.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        Client c = opt.get();
        if (c.getPassword() == null || !c.getPassword().equals(loginRequest.getPassword())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        return c;
    }
}
