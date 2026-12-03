// domain classes, no imports from other folders
const { addDays } = require("./format");
const { STATES } = require("./swapStates");

// employmentType is "fullTime" or "partTime". part timers have a weekly hour cap (R12)
class Employee {
  constructor({ id, name, dateOfBirth, hireDate, maxHoursPreference = null, employmentType = "fullTime" }) {
    Object.assign(this, { id, name, dateOfBirth, hireDate, maxHoursPreference, employmentType });
    this.qualifications = [];
    this.availability = [];
    this.timeOff = [];
    this.certs = [];
  }
  ageOn(date) {
    // noon local time, so the birthday lands on the right day in any time zone
    const d = new Date(date + "T12:00:00"), b = new Date(this.dateOfBirth + "T12:00:00");
    let age = d.getFullYear() - b.getFullYear();
    const m = d.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && d.getDate() < b.getDate())) age -= 1;
    return age;
  }
  isMinorOn(date) { return this.ageOn(date) < 18; }
  isPartTime() { return this.employmentType === "partTime"; }

  // availability for a date = the newest one that started on or before it (UC-01)
  availabilityOn(date) {
    const from = this.availability.map((a) => a.effectiveFrom).filter((f) => f <= date).sort().pop();
    return this.availability.filter((a) => a.effectiveFrom === from);
  }
  // Information Expert: employee has the availability data
  isAvailableOn(date, startTime, endTime) {
    const weekday = new Date(date + "T12:00:00").getDay();
    return this.availabilityOn(date).some((a) =>
      a.weekday === weekday && a.startTime <= startTime && a.endTime >= endTime);
  }
  hasApprovedTimeOffOn(date) {
    return this.timeOff.some((t) => t.status === "approved" && t.startDate <= date && t.endDate >= date);
  }
  qualificationFor(roleId) {
    return this.qualifications.find((q) => q.roleId === roleId) || null;
  }
  // where this person stands on one cert as of a date.
  // new hires get the grace window, renewals don't
  certStatus(type, date) {
    const held = this.certs.filter((c) => c.certTypeId === type.id && c.issuedOn <= date);
    const current = held.find((c) => c.expiresOn >= date);
    if (current) return { ok: true, expiresOn: current.expiresOn };
    if (held.length) {
      const expiredOn = held.map((c) => c.expiresOn).sort().pop();
      return { ok: false, expiredOn };
    }
    if (type.graceDays) {
      const graceEnds = addDays(this.hireDate, type.graceDays);
      return { ok: date <= graceEnds, missing: true, graceEnds };
    }
    return { ok: false, missing: true };
  }
  rateFor(roleId) {
    const q = this.qualificationFor(roleId);
    return q ? q.hourlyRate : 0;
  }
  // every cert some role they're trained for asks for. certTypeId -> the duty that
  // makes it count, or null when one of their roles always needs it
  requiredCerts(rolesById) {
    const needed = new Map();
    this.qualifications.forEach((q) => (rolesById.get(q.roleId)?.certs || []).forEach((c) => {
      if (!needed.has(c.certTypeId) || !c.onlyIf) needed.set(c.certTypeId, c.onlyIf);
    }));
    return needed;
  }
}

class Role {
  constructor({ id, name, certs = [] }) {
    Object.assign(this, { id, name });
    // "alcohol" or { certTypeId: "alcohol", onlyIf: "carriesDrinks" }
    this.certs = certs.map((c) => (typeof c === "string" ? { certTypeId: c, onlyIf: null } : c));
  }
  // some certs only count if the shift has that duty
  certsFor(shift) {
    return this.certs.filter((c) => !c.onlyIf || shift.duties.includes(c.onlyIf));
  }
}

class Qualification {
  constructor({ roleId, hourlyRate }) { Object.assign(this, { roleId, hourlyRate }); }
}

// graceDays = how long a new hire has to get it. 0 means before their first shift
class CertType {
  constructor({ id, name, graceDays = 0, renewYears }) {
    Object.assign(this, { id, name, graceDays, renewYears });
  }
}

class Certificate {
  constructor({ certTypeId, issuedOn, expiresOn }) {
    Object.assign(this, { certTypeId, issuedOn, expiresOn });
  }
}

class Availability {
  constructor({ weekday, startTime, endTime, effectiveFrom }) {
    Object.assign(this, { weekday, startTime, endTime, effectiveFrom });
  }
}

class TimeOffRequest {
  constructor({ id, employeeId, startDate, endDate, reason, status = "pending" }) {
    Object.assign(this, { id, employeeId, startDate, endDate, reason, status });
  }
  overlaps(startDate, endDate) { return this.startDate <= endDate && this.endDate >= startDate; }
}

class Shift {
  constructor({ id, periodId, roleId, date, startTime, endTime,
                employeeId = null, status = "draft", overrideReason = null, duties = [] }) {
    Object.assign(this, { id, periodId, roleId, date, startTime, endTime,
                          employeeId, status, overrideReason, duties });
  }
  get hours() {
    const [sh, sm] = this.startTime.split(":").map(Number);
    const [eh, em] = this.endTime.split(":").map(Number);
    return ((eh * 60 + em) - (sh * 60 + sm)) / 60;
  }
  // wall clock times, read as UTC so the server's time zone and daylight saving
  // can't change how many hours apart two shifts are
  get startsAt() { return new Date(`${this.date}T${this.startTime}:00Z`); }
  get endsAt() { return new Date(`${this.date}T${this.endTime}:00Z`); }
  isAssigned() { return this.employeeId !== null; }
  assign(employeeId) { this.employeeId = employeeId; this.overrideReason = null; }
  unassign() { this.employeeId = null; this.overrideReason = null; }
  // earliest first, for sorting
  static byStart(a, b) { return (a.date + a.startTime).localeCompare(b.date + b.startTime); }
}

class SchedulePeriod {
  constructor({ id, startDate, endDate, status = "draft", budget = 0, publishedOn = null }) {
    Object.assign(this, { id, startDate, endDate, status, budget, publishedOn });
    this.shifts = [];
  }
  // Creator: period holds its shifts
  addShift(shift) { this.shifts.push(shift); return shift; }
  shiftsOn(date) { return this.shifts.filter((s) => s.date === date); }
  isDraft() { return this.status === "draft"; }
  // Information Expert: the period has the shifts, the employees have the pay rates
  laborCost(employeeById, shifts = this.shifts) {
    return shifts.reduce((sum, s) => {
      const e = s.isAssigned() ? employeeById.get(s.employeeId) : null;
      return sum + (e ? e.rateFor(s.roleId) * s.hours : 0);
    }, 0);
  }
}

// posted -> claimed -> approved or denied. posted can be withdrawn by whoever
// posted it, and posted or claimed get cancelled if the week is unpublished.
// each status is a state object (swapStates.js) that knows which moves it allows
class SwapRequest {
  constructor({ id, shiftId, postedBy, claimedBy = null, status = "posted", postedOn, decidedOn = null }) {
    Object.assign(this, { id, shiftId, postedBy, claimedBy, status, postedOn, decidedOn });
  }
  get state() { return STATES[this.status]; }
  // still waiting on someone
  isOpen() { return this.state.isOpen(); }
  // null if the move is allowed right now, otherwise why not
  refuses(move) { return this.state.refuses(move); }
  claim(employeeId) { this.state.claim(this, employeeId); }
  withdraw(on) { this.state.withdraw(this, on); }
  approve(on) { this.state.approve(this, on); }
  deny(on) { this.state.deny(this, on); }
  cancel(on) { this.state.cancel(this, on); }
}

// returned by rules. severity is "blocking" or "warning". employeeId is who it's
// about, or null for the whole week (coverage, budget, notice, on-site certs)
class Violation {
  constructor({ ruleId, severity, message, shiftId = null, employeeId = null }) {
    Object.assign(this, { ruleId, severity, message, shiftId, employeeId });
  }
  static blocking(ruleId, message, shiftId = null, employeeId = null) {
    return new Violation({ ruleId, severity: "blocking", message, shiftId, employeeId });
  }
  static warning(ruleId, message, shiftId = null, employeeId = null) {
    return new Violation({ ruleId, severity: "warning", message, shiftId, employeeId });
  }
  get blocks() { return this.severity === "blocking"; }
}

// labels for shift duties. used in rule messages and sent to the ui
const DUTIES = { carriesDrinks: "carries drinks", checksIds: "checks IDs" };

module.exports = { Employee, Role, Qualification, CertType, Certificate, Availability,
                   TimeOffRequest, Shift, SchedulePeriod, SwapRequest, Violation, DUTIES };
