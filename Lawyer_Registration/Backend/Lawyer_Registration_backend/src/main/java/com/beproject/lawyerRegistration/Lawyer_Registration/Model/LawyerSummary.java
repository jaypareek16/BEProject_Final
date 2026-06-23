package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

/**
 * Subset of {@link Lawyer} fields safe to expose on the client dashboard.
 */
public class LawyerSummary {

    private Integer lawyer_id;
    private String fullName;
    private String email;
    private String mobile;
    private String district;
    private String taluka;
    private String barCouncil;
    private String enrollmentNo;
    private LawyerType lawyerType;

    public LawyerSummary() {
    }

    public LawyerSummary(Lawyer lawyer) {
        this.lawyer_id = lawyer.getLawyer_id();
        this.fullName = lawyer.getFullName();
        this.email = lawyer.getEmail();
        this.mobile = lawyer.getMobile();
        this.district = lawyer.getDistrict();
        this.taluka = lawyer.getTaluka();
        this.barCouncil = lawyer.getBarCouncil();
        this.enrollmentNo = lawyer.getEnrollmentNo();
        this.lawyerType = lawyer.getLawyerType();
    }

    public Integer getLawyer_id() {
        return lawyer_id;
    }

    public void setLawyer_id(Integer lawyer_id) {
        this.lawyer_id = lawyer_id;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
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

    public String getBarCouncil() {
        return barCouncil;
    }

    public void setBarCouncil(String barCouncil) {
        this.barCouncil = barCouncil;
    }

    public String getEnrollmentNo() {
        return enrollmentNo;
    }

    public void setEnrollmentNo(String enrollmentNo) {
        this.enrollmentNo = enrollmentNo;
    }

    public LawyerType getLawyerType() {
        return lawyerType;
    }

    public void setLawyerType(LawyerType lawyerType) {
        this.lawyerType = lawyerType;
    }
}
