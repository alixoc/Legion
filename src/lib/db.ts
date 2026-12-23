/* ============================================================
   Legion QA Management — data layer
   Faithful to hello.xlsx:
   - Daily Ticket Log (24 cols A–X) = source of truth
   - Daily QA Capacity (13 cols A–M), QA activity derived from ticket logs
   - E2E Bug Findings / E2E Gaps registers
   ============================================================ */

export interface Employee {
  id: string; name: string; job_title: string; team_name: string; employment_status: string;
  color: string; initials: string;
}

/* ---------- Dropdown option sets (one consistent list per field) ---------- */
export const E2E_USED_OPTS = ["Yes", "No", "Not Required", "E2E not Implemented Yet"] as const;
export const E2E_RESULT_OPTS = ["Completed", "Pending", "Not Required", "In Progress"] as const;
export const MANUAL_REQ_OPTS = ["Yes", "No", "Not Required"] as const;
export const FINAL_STATUS_OPTS = ["Pass", "Fail", "Ready for Dev", "Blocked"] as const;
export const BOT_OPTS = ["Yes", "No", "Not Required", "E2E not Implemented Yet"] as const;
export const PRODUCTS = ["Bayut KSA", "Hatla2ee EG", "Zameen", "myZameen", "BnB", "Bayut UAE", "Bayut EG"] as const;
export const RAISED_AS_OPTS = ["Product bug", "Environment", "Test problem", "Not a bug", "Pending"] as const;
export const REAL_ISSUE_OPTS = ["Yes", "No", "Open"] as const;
export const CATCHABILITY_OPTS = ["Yes", "Partly", "No"] as const;
export const RUNNING_OPTS = ["Yes", "No"] as const;

/* ---------- Daily Ticket Log — columns A–X ---------- */
export interface TicketLog {
  id: string;
  workDate: string;                 // A
  employeeId: string;               // B QA Owner
  ticketId: string;                 // C
  ticketTitle: string;              // D
  e2eRunLink: string;               // E
  e2eUsed: string;                  // F
  e2eIterations: number;            // G
  e2eResult: string;                // H
  e2eRuntimeMinutes: number;        // I (informational, NOT QA effort)
  e2eReviewMinutes: number;         // J — hands-on E2E review
  manualValidationRequired: string; // K
  manualValidationMinutes: number;  // L
  regressionMinutes: number;        // M
  // N, P, Q — calculated, never user-editable
  totalQaEffortHours: number;       // N = (J+L+M)/60
  manualBaselineMinutes: number;    // O
  netTimeSavedMinutes: number;      // P = O - N*60
  effortReductionPercent: number | null; // Q = P/O*100
  coverageNotes: string;            // R
  gapsOutsideE2e: string;           // S
  defectLinks: string;              // T
  finalQaStatus: string;            // U
  smokeBotUpdated: string;          // V
  regressionBotUpdated: string;     // W
  comments: string;                 // X
}

/* ---------- Daily QA Capacity — columns A–M ---------- */
export interface CapacityRow {
  employeeId: string;               // B
  workDate: string;                 // A
  availableHours: number;           // C (normally 8)
  leaveHolidayHours: number;        // D
  meetingsOtherMinutes: number;     // E
  netQaCapacityHours: number;       // F = max(0, C - D/60 - E/60)  [calc]
  e2eReviewMinutes: number;         // G — derived from ticket log J
  manualQaHours: number;            // H — derived from ticket log L /60
  regressionMinutes: number;        // I — derived from ticket log M
  totalQaWorkHours: number;          // J = G/60 + H + I/60  [calc]
  freeCapacityMinutes: number;      // K = (F-J)*60  [calc, can be negative]
  utilizationPercent: number | null; // L = J/F*100  [calc]
  notes: string;                    // M
  saved: boolean;                   // whether a capacity record was saved for this employee+date
}

/* ---------- Bug registers ---------- */
export interface BugFinding {
  id: string; ticketId: string; product: string; ticketLink: string; employeeId: string;
  finding: string; raisedAs: string; verdict: string; isRealIssue: string; outcome: string; findingDate: string;
}
export interface MissedBug {
  id: string; ticketId: string; product: string; ticketLink: string; employeeId: string;
  bugDescription: string; dateFound: string; e2eCatchability: string; e2eRunningThen: string; note: string;
}

export interface DB {
  employees: Employee[];
  ticketLogs: TicketLog[];
  capacity: CapacityRow[];        // saved daily capacity inputs+derived
  bugFindings: BugFinding[];
  missedBugs: MissedBug[];
}

/* ---------- Hardcoded people init (exact Supabase employees) ---------- */
export const EMPLOYEES: Employee[] = [
  { id: "10000000-0000-4000-8000-000000000001", name: "Ali Ahmed Awan", job_title: "SE", team_name: "Legion", employment_status: "active", color: "#6366f1", initials: "AA" },
  { id: "10000000-0000-4000-8000-000000000002", name: "Zeeshan Zahoor", job_title: "SE", team_name: "Legion", employment_status: "active", color: "#0ea5e9", initials: "ZZ" },
  { id: "10000000-0000-4000-8000-000000000003", name: "Abdullah Khan", job_title: "SE", team_name: "Legion", employment_status: "active", color: "#ec4899", initials: "AK" },
  { id: "10000000-0000-4000-8000-000000000004", name: "Zarish", job_title: "SE", team_name: "Legion", employment_status: "active", color: "#f59e0b", initials: "Z" },
  { id: "10000000-0000-4000-8000-000000000005", name: "Areej", job_title: "SE", team_name: "Legion", employment_status: "active", color: "#10b981", initials: "A" },
  { id: "10000000-0000-4000-8000-000000000006", name: "Uzair", job_title: "SE", team_name: "Legion", employment_status: "active", color: "#8b5cf6", initials: "U" },
  { id: "10000000-0000-4000-8000-000000000007", name: "Zeeshan Ali", job_title: "SE", team_name: "Legion", employment_status: "active", color: "#ef4444", initials: "ZA" },
  { id: "10000000-0000-4000-8000-000000000008", name: "Naveed", job_title: "SE", team_name: "Legion", employment_status: "active", color: "#14b8a6", initials: "N" },
];

/* ---------- Date helpers ---------- */
export function todayStr(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
export function shiftDate(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00"); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10);
}
export function prettyDate(dateStr: string): string {
  return new Date(dateStr + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}
export function shortDate(dateStr: string): string {
  return new Date(dateStr + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(b + "T12:00:00").getTime() - new Date(a + "T12:00:00").getTime()) / 86400000);
}
export const isFuture = (date: string) => date > todayStr();

/* ---------- Workbook formulas (exact) ---------- */
// N — Total QA Effort (hrs): (J + L + M) / 60   [I excluded deliberately]
export const calcTotalEffortHrs = (e2eReviewMin: number, manualMin: number, regMin: number) =>
  ((e2eReviewMin || 0) + (manualMin || 0) + (regMin || 0)) / 60;
// P — Net QA Time Saved (min): O - N*60
export const calcNetSavedMin = (totalEffortHrs: number, baselineMin: number) => baselineMin - totalEffortHrs * 60;
// Q — Effort Reduction %: P / O * 100
export const calcReductionPct = (netSaved: number, baselineMin: number): number | null =>
  baselineMin ? Math.round((netSaved / baselineMin) * 10000) / 100 : null;

export function withCalculated(t: Omit<TicketLog, "totalQaEffortHours" | "netTimeSavedMinutes" | "effortReductionPercent">): TicketLog {
  const n = calcTotalEffortHrs(t.e2eReviewMinutes, t.manualValidationMinutes, t.regressionMinutes);
  const p = calcNetSavedMin(n, t.manualBaselineMinutes);
  return { ...t, totalQaEffortHours: n, netTimeSavedMinutes: p, effortReductionPercent: calcReductionPct(p, t.manualBaselineMinutes) };
}

// Capacity formulas
// F = max(0, available hours - leave/holiday hours - meetings/60)
export const calcNetCapacity = (availableHours: number, leaveHolidayHours: number, meetingsOtherMinutes: number) =>
  Math.max(0, availableHours - leaveHolidayHours - meetingsOtherMinutes / 60);
// J = G/60 + H + I/60
export const calcTotalQaWork = (e2eReviewMin: number, manualQaHours: number, regressionMin: number) =>
  e2eReviewMin / 60 + manualQaHours + regressionMin / 60;
// K = (F - J) * 60  (negative allowed)
export const calcFreeCapacityMin = (netCap: number, totalWork: number) => (netCap - totalWork) * 60;
// L = J / F * 100
export const calcUtilization = (totalWork: number, netCap: number): number | null =>
  netCap > 0 ? Math.round((totalWork / netCap) * 10000) / 100 : null;

/* ---------- Derive capacity QA activity from ticket logs (per spec §3) ---------- */
export function deriveQaFromTickets(db: DB, employeeId: string, date: string) {
  const logs = db.ticketLogs.filter((t) => t.employeeId === employeeId && t.workDate === date);
  const e2eReviewMinutes = logs.reduce((s, t) => s + t.e2eReviewMinutes, 0);      // G = Σ J
  const manualQaHours = logs.reduce((s, t) => s + t.manualValidationMinutes, 0) / 60; // H = Σ L / 60
  const regressionMinutes = logs.reduce((s, t) => s + t.regressionMinutes, 0);     // I = Σ M
  return { e2eReviewMinutes, manualQaHours, regressionMinutes, ticketCount: logs.length };
}

export function buildCapacityRows(db: DB, date: string): CapacityRow[] {
  return db.employees.map((e) => {
    const saved = db.capacity.find((c) => c.employeeId === e.id && c.workDate === date);
    const d = deriveQaFromTickets(db, e.id, date);
    const availableHours = saved?.availableHours ?? 8;
    const leaveHolidayHours = saved?.leaveHolidayHours ?? 0;
    const meetingsOtherMinutes = saved?.meetingsOtherMinutes ?? 0;
    const net = calcNetCapacity(availableHours, leaveHolidayHours, meetingsOtherMinutes);
    const totalWork = calcTotalQaWork(d.e2eReviewMinutes, d.manualQaHours, d.regressionMinutes);
    return {
      employeeId: e.id, workDate: date,
      availableHours, leaveHolidayHours, meetingsOtherMinutes,
      netQaCapacityHours: net,
      e2eReviewMinutes: d.e2eReviewMinutes, manualQaHours: d.manualQaHours, regressionMinutes: d.regressionMinutes,
      totalQaWorkHours: totalWork,
      freeCapacityMinutes: calcFreeCapacityMin(net, totalWork),
      utilizationPercent: calcUtilization(totalWork, net),
      notes: saved?.notes ?? "",
      saved: !!saved,
    };
  });
}

/* ---------- Idle / login detection (capacity saved OR ticket log today) ---------- */
export interface IdleInfo {
  employee: Employee; lastActivity: string | null; daysSince: number | null;
  activeToday: boolean; loggedLast3: boolean; status: "active" | "missing-today" | "idle-3d" | "idle-7d"; label: string;
}
export function getIdlePeople(db: DB, today = todayStr()): IdleInfo[] {
  const last3 = shiftDate(today, -3);
  return db.employees.map((employee) => {
    const dates = [
      ...db.capacity.filter((c) => c.employeeId === employee.id && c.saved).map((c) => c.workDate),
      ...db.ticketLogs.filter((t) => t.employeeId === employee.id).map((t) => t.workDate),
    ].filter((d, i, arr) => arr.indexOf(d) === i).sort();
    const lastActivity = dates.length ? dates[dates.length - 1] : null;
    const daysSince = lastActivity ? daysBetween(lastActivity, today) : null;
    const activeToday = lastActivity === today;
    const loggedLast3 = !!lastActivity && lastActivity >= last3;
    let status: IdleInfo["status"] = "active", label = "Active today";
    if (!activeToday && !loggedLast3) {
      status = daysSince !== null && daysSince > 7 ? "idle-7d" : "idle-3d";
      label = lastActivity ? `No activity for ${daysSince}d` : "Never active";
    } else if (!activeToday) {
      status = "missing-today";
      label = `Missing today • last ${lastActivity ? shortDate(lastActivity) : "—"}`;
    }
    return { employee, lastActivity, daysSince, activeToday, loggedLast3, status, label };
  }).sort((a, b) => {
    const o = { "idle-7d": 0, "idle-3d": 1, "missing-today": 2, active: 3 };
    return o[a.status] - o[b.status] || (b.daysSince ?? 0) - (a.daysSince ?? 0);
  });
}

/* ---------- Dashboard aggregations (date range) ---------- */
export interface TeamKpis {
  ticketsLogged: number; ticketsWithE2E: number; botRuntimeHrs: number; totalIterations: number;
  e2eReviewHrs: number; manualHrs: number; regressionHrs: number; totalQaEffortHrs: number;
  baselineHrs: number; netSavedHrs: number; reductionPct: number | null;
  netCapacityHrs: number; qaWorkHrs: number; freeCapacityHrs: number; utilizationPct: number | null;
}
export function teamKpis(db: DB, start: string, end: string): TeamKpis {
  const logs = db.ticketLogs.filter((t) => t.workDate >= start && t.workDate <= end);
  const caps = db.capacity.filter((c) => c.workDate >= start && c.workDate <= end && c.saved);
  const sum = (f: (t: TicketLog) => number) => logs.reduce((s, t) => s + f(t), 0);
  const totalQa = sum((t) => t.totalQaEffortHours);
  const baselineMin = sum((t) => t.manualBaselineMinutes);
  const netSavedMin = sum((t) => t.netTimeSavedMinutes);
  const netCap = caps.reduce((s, c) => s + c.netQaCapacityHours, 0);
  const qaWork = caps.reduce((s, c) => s + c.totalQaWorkHours, 0);
  return {
    ticketsLogged: logs.length,
    ticketsWithE2E: logs.filter((t) => t.e2eUsed === "Yes").length,
    botRuntimeHrs: sum((t) => t.e2eRuntimeMinutes) / 60,
    totalIterations: sum((t) => t.e2eIterations),
    e2eReviewHrs: sum((t) => t.e2eReviewMinutes) / 60,
    manualHrs: sum((t) => t.manualValidationMinutes) / 60,
    regressionHrs: sum((t) => t.regressionMinutes) / 60,
    totalQaEffortHrs: totalQa,
    baselineHrs: baselineMin / 60,
    netSavedHrs: netSavedMin / 60,
    reductionPct: baselineMin ? Math.round((netSavedMin / baselineMin) * 10000) / 100 : null,
    netCapacityHrs: netCap,
    qaWorkHrs: qaWork,
    freeCapacityHrs: caps.reduce((s, c) => s + c.freeCapacityMinutes, 0) / 60,
    utilizationPct: netCap > 0 ? Math.round((qaWork / netCap) * 10000) / 100 : null,
  };
}

export interface EmpBreakdown {
  employee: Employee; tickets: number; effortHrs: number; capacityHrs: number; freeHrs: number;
  utilizationPct: number | null; savedMin: number; passed: number; failed: number; blocked: number;
}
export function employeeBreakdown(db: DB, start: string, end: string): EmpBreakdown[] {
  return db.employees.map((employee) => {
    const logs = db.ticketLogs.filter((t) => t.employeeId === employee.id && t.workDate >= start && t.workDate <= end);
    const caps = db.capacity.filter((c) => c.employeeId === employee.id && c.workDate >= start && c.workDate <= end && c.saved);
    const effort = logs.reduce((s, t) => s + t.totalQaEffortHours, 0);
    const capHrs = caps.reduce((s, c) => s + c.netQaCapacityHours, 0);
    const qaWork = caps.reduce((s, c) => s + c.totalQaWorkHours, 0);
    const freeMin = caps.reduce((s, c) => s + c.freeCapacityMinutes, 0);
    return {
      employee, tickets: logs.length, effortHrs: effort,
      capacityHrs: capHrs, freeHrs: freeMin / 60,
      utilizationPct: capHrs > 0 ? Math.round((qaWork / capHrs) * 10000) / 100 : null,
      savedMin: logs.reduce((s, t) => s + t.netTimeSavedMinutes, 0),
      passed: logs.filter((t) => t.finalQaStatus === "Pass").length,
      failed: logs.filter((t) => t.finalQaStatus === "Fail").length,
      blocked: logs.filter((t) => t.finalQaStatus === "Blocked").length,
    };
  }).sort((a, b) => b.effortHrs - a.effortHrs);
}

export interface DailyTrendPoint { date: string; label: string; effortHrs: number; tickets: number; savedMin: number; capacityHrs: number; }
export function dailyTrend(db: DB, start: string, end: string): DailyTrendPoint[] {
  const out: DailyTrendPoint[] = [];
  for (let d = start; d <= end; d = shiftDate(d, 1)) {
    const logs = db.ticketLogs.filter((t) => t.workDate === d);
    const caps = db.capacity.filter((c) => c.workDate === d && c.saved);
    out.push({
      date: d, label: shortDate(d),
      effortHrs: logs.reduce((s, t) => s + t.totalQaEffortHours, 0),
      tickets: logs.length,
      savedMin: logs.reduce((s, t) => s + t.netTimeSavedMinutes, 0),
      capacityHrs: caps.reduce((s, c) => s + c.netQaCapacityHours, 0),
    });
    if (daysBetween(start, d) > 40) break;
  }
  return out;
}

/* ---------- Seed data: clean slate (employees only) ---------- */
export function seedDB(): DB {
  return { employees: EMPLOYEES, ticketLogs: [], capacity: [], bugFindings: [], missedBugs: [] };
}

export const uid = () => globalThis.crypto?.randomUUID?.() ?? "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16); });
