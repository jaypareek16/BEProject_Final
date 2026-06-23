package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

/**
 * Aggregated numbers for the advocate dashboard (from client case requests).
 */
public class LawyerDashboardStats {

    private String lawyerFullName;
    private String enrollmentNo;
    private String district;
    private String taluka;
    private long totalCases;
    private long pendingCases;
    /** Accepted client requests (each acceptance increments this). */
    private long activeCases;
    /** Client requests created in the current calendar month */
    private long thisMonthCases;

    public String getLawyerFullName() {
        return lawyerFullName;
    }

    public void setLawyerFullName(String lawyerFullName) {
        this.lawyerFullName = lawyerFullName;
    }

    public String getEnrollmentNo() {
        return enrollmentNo;
    }

    public void setEnrollmentNo(String enrollmentNo) {
        this.enrollmentNo = enrollmentNo;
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

    public long getTotalCases() {
        return totalCases;
    }

    public void setTotalCases(long totalCases) {
        this.totalCases = totalCases;
    }

    public long getPendingCases() {
        return pendingCases;
    }

    public void setPendingCases(long pendingCases) {
        this.pendingCases = pendingCases;
    }

    public long getActiveCases() {
        return activeCases;
    }

    public void setActiveCases(long activeCases) {
        this.activeCases = activeCases;
    }

    public long getThisMonthCases() {
        return thisMonthCases;
    }

    public void setThisMonthCases(long thisMonthCases) {
        this.thisMonthCases = thisMonthCases;
    }
}
