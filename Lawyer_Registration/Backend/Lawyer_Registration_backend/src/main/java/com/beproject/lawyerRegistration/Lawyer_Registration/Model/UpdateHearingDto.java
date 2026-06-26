package com.beproject.lawyerRegistration.Lawyer_Registration.Model;

/**
 * Lawyer sets or updates the next hearing for an accepted client case.
 */
public class UpdateHearingDto {

    private Integer lawyerId;
    /** ISO date yyyy-MM-dd; omit or blank to clear the scheduled hearing. */
    private String nextHearingDate;
    /** Optional time label, e.g. 10:30 or 14:00 */
    private String nextHearingTime;
    /** Optional court / venue for the hearing */
    private String courtName;

    public Integer getLawyerId() {
        return lawyerId;
    }

    public void setLawyerId(Integer lawyerId) {
        this.lawyerId = lawyerId;
    }

    public String getNextHearingDate() {
        return nextHearingDate;
    }

    public void setNextHearingDate(String nextHearingDate) {
        this.nextHearingDate = nextHearingDate;
    }

    public String getNextHearingTime() {
        return nextHearingTime;
    }

    public void setNextHearingTime(String nextHearingTime) {
        this.nextHearingTime = nextHearingTime;
    }

    public String getCourtName() {
        return courtName;
    }

    public void setCourtName(String courtName) {
        this.courtName = courtName;
    }
}
