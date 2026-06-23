package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;


import java.util.Date;

@AllArgsConstructor
@NoArgsConstructor
@Entity
public class Lawyer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer lawyer_id;


    private String fullName;

    @JsonFormat(pattern = "yyyy-MM-dd", timezone = "Asia/Kolkata")
    private Date dob;

    private String email;

    private String mobile;


    private String gender ;


    private String aadhaar;

    private String pan;

    private String enrollmentNo;

    @JsonFormat(pattern = "yyyy-MM-dd", timezone = "Asia/Kolkata")
    private Date enrollmentDate;

    private String barCouncil;


    private String barAssociationName;

    private String district;

    private String taluka;

    private String membershipDuration;


    private String nominatedOrElected;

    private String proposerBarCouncilId;

    private String seconderBarCouncilId;

    /** Practice area / specialization shown to clients on the dashboard. */
    @Enumerated(EnumType.STRING)
    private LawyerType lawyerType;

    private String password;

    public int getLawyer_id() {
        return lawyer_id;
    }

    public void setLawyer_id(int lawyer_id) {
        this.lawyer_id = lawyer_id;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public Date getDob() {
        return dob;
    }

    public void setDob(Date dob) {
        this.dob = dob;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getMobile() {
        return mobile;
    }

    public void setMobile(String mobile) {
        this.mobile = mobile;
    }

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        this.gender = gender;
    }

    public String getAadhaar() {
        return aadhaar;
    }

    public void setAadhaar(String aadhaar) {
        this.aadhaar = aadhaar;
    }

    public String getPan() {
        return pan;
    }

    public void setPan(String pan) {
        this.pan = pan;
    }

    public String getEnrollmentNo() {
        return enrollmentNo;
    }

    public void setEnrollmentNo(String enrollmentNo) {
        this.enrollmentNo = enrollmentNo;
    }

    public Date getEnrollmentDate() {
        return enrollmentDate;
    }

    public void setEnrollmentDate(Date enrollmentDate) {
        this.enrollmentDate = enrollmentDate;
    }

    public String getBarCouncil() {
        return barCouncil;
    }

    public void setBarCouncil(String barCouncil) {
        this.barCouncil = barCouncil;
    }

    public String getBarAssociationName() {
        return barAssociationName;
    }

    public void setBarAssociationName(String barAssociationName) {
        this.barAssociationName = barAssociationName;
    }

    public String getDistrict() {
        return district;
    }

    public void setDistrict(String district) {
        this.district = district;
    }

    public String getTaluka() {
        return taluka;
    }

    public void setTaluka(String taluka) {
        this.taluka = taluka;
    }

    public String getMembershipDuration() {
        return membershipDuration;
    }

    public void setMembershipDuration(String membershipDuration) {
        this.membershipDuration = membershipDuration;
    }

    public String getNominatedOrElected() {
        return nominatedOrElected;
    }

    public void setNominatedOrElected(String nominatedOrElected) {
        this.nominatedOrElected = nominatedOrElected;
    }

    public String getProposerBarCouncilId() {
        return proposerBarCouncilId;
    }

    public void setProposerBarCouncilId(String proposerBarCouncilId) {
        this.proposerBarCouncilId = proposerBarCouncilId;
    }

    public String getSeconderBarCouncilId() {
        return seconderBarCouncilId;
    }

    public void setSeconderBarCouncilId(String seconderBarCouncilId) {
        this.seconderBarCouncilId = seconderBarCouncilId;
    }

    public LawyerType getLawyerType() {
        return lawyerType;
    }

    public void setLawyerType(LawyerType lawyerType) {
        this.lawyerType = lawyerType;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }
}