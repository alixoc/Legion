const TABLES = {
  employees: 'employees',
  ticketLogs: 'daily_ticket_logs',
  capacity: 'daily_capacity',
  bugFindings: 'e2e_bug_findings',
  missedBugs: 'e2e_missed_bugs',
};

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase server environment variables are not configured.');
  return { url: url.replace(/\/$/, ''), key };
}

async function request(path, options = {}) {
  const { url, key } = config();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      ...(key.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }),
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = response.status === 204 ? null : await response.text();
  if (!response.ok) {
    console.error('Supabase request failed:', response.status, body);
    throw new Error(`Database request failed (${response.status}). Check the Vercel function logs.`);
  }
  return body ? JSON.parse(body) : null;
}

const n = (value) => Number(value ?? 0);
const s = (value) => value ?? '';

function fromTicket(row) {
  return {
    id: row.id, workDate: row.work_date, employeeId: row.employee_id,
    ticketId: row.ticket_id, ticketTitle: s(row.ticket_title), e2eRunLink: s(row.e2e_run_link),
    e2eUsed: s(row.e2e_used), e2eIterations: n(row.e2e_iterations), e2eResult: s(row.e2e_result),
    e2eRuntimeMinutes: n(row.e2e_runtime_minutes), e2eReviewMinutes: n(row.e2e_review_minutes),
    manualValidationRequired: s(row.manual_validation_required), manualValidationMinutes: n(row.manual_validation_minutes),
    regressionMinutes: n(row.regression_minutes), totalQaEffortHours: n(row.total_qa_effort_hours),
    manualBaselineMinutes: n(row.manual_baseline_minutes), netTimeSavedMinutes: n(row.net_time_saved_minutes),
    effortReductionPercent: row.effort_reduction_percent == null ? null : n(row.effort_reduction_percent),
    coverageNotes: s(row.coverage_notes), gapsOutsideE2e: s(row.gaps_outside_e2e), defectLinks: s(row.defect_links),
    finalQaStatus: s(row.final_qa_status), smokeBotUpdated: s(row.smoke_bot_updated),
    regressionBotUpdated: s(row.regression_bot_updated), comments: s(row.comments),
  };
}

function toTicket(row) {
  return {
    id: row.id, work_date: row.workDate, employee_id: row.employeeId,
    ticket_id: row.ticketId, ticket_title: row.ticketTitle, e2e_run_link: row.e2eRunLink,
    e2e_used: row.e2eUsed, e2e_iterations: row.e2eIterations, e2e_result: row.e2eResult,
    e2e_runtime_minutes: row.e2eRuntimeMinutes, e2e_review_minutes: row.e2eReviewMinutes,
    manual_validation_required: row.manualValidationRequired, manual_validation_minutes: row.manualValidationMinutes,
    regression_minutes: row.regressionMinutes, manual_baseline_minutes: row.manualBaselineMinutes,
    coverage_notes: row.coverageNotes, gaps_outside_e2e: row.gapsOutsideE2e, defect_links: row.defectLinks,
    final_qa_status: row.finalQaStatus, smoke_bot_updated: row.smokeBotUpdated,
    regression_bot_updated: row.regressionBotUpdated, comments: row.comments, updated_at: new Date().toISOString(),
  };
}

function fromCapacity(row) {
  return {
    employeeId: row.employee_id, workDate: row.work_date, availableHours: n(row.available_hours),
    leaveHolidayHours: n(row.leave_holiday_hours), meetingsOtherMinutes: n(row.meetings_other_minutes),
    netQaCapacityHours: n(row.net_qa_capacity_hours), e2eReviewMinutes: n(row.e2e_review_minutes),
    manualQaHours: n(row.manual_qa_hours), regressionMinutes: n(row.regression_minutes),
    totalQaWorkHours: n(row.total_qa_work_hours), freeCapacityMinutes: n(row.free_capacity_minutes),
    utilizationPercent: row.utilization_percent == null ? null : n(row.utilization_percent), notes: s(row.notes), saved: true,
  };
}

function toCapacity(row) {
  return {
    employee_id: row.employeeId, work_date: row.workDate, available_hours: row.availableHours,
    leave_holiday_hours: row.leaveHolidayHours, meetings_other_minutes: row.meetingsOtherMinutes,
    e2e_review_minutes: row.e2eReviewMinutes, manual_qa_hours: row.manualQaHours,
    regression_minutes: row.regressionMinutes, notes: row.notes, updated_at: new Date().toISOString(),
  };
}

function fromFinding(row) {
  return { id: row.id, ticketId: row.ticket_id, product: s(row.product), ticketLink: s(row.ticket_link),
    employeeId: row.employee_id, finding: s(row.finding), raisedAs: s(row.raised_as), verdict: s(row.verdict),
    isRealIssue: s(row.is_real_issue), outcome: s(row.outcome), findingDate: row.finding_date };
}
function toFinding(row) {
  return { id: row.id, ticket_id: row.ticketId, product: row.product, ticket_link: row.ticketLink,
    employee_id: row.employeeId, finding: row.finding, raised_as: row.raisedAs, verdict: row.verdict,
    is_real_issue: row.isRealIssue, outcome: row.outcome, finding_date: row.findingDate, updated_at: new Date().toISOString() };
}
function fromMissed(row) {
  return { id: row.id, ticketId: row.ticket_id, product: s(row.product), ticketLink: s(row.ticket_link),
    employeeId: row.employee_id, bugDescription: s(row.bug_description), dateFound: row.date_found,
    e2eCatchability: s(row.e2e_catchability), e2eRunningThen: s(row.e2e_running_then), note: s(row.note) };
}
function toMissed(row) {
  return { id: row.id, ticket_id: row.ticketId, product: row.product, ticket_link: row.ticketLink,
    employee_id: row.employeeId, bug_description: row.bugDescription, date_found: row.dateFound,
    e2e_catchability: row.e2eCatchability, e2e_running_then: row.e2eRunningThen, note: row.note,
    updated_at: new Date().toISOString() };
}

export async function loadDatabase() {
  const [employees, tickets, capacity, findings, missed] = await Promise.all([
    request('employees?select=*&order=name.asc'),
    request('daily_ticket_logs?select=*&order=work_date.desc,created_at.desc'),
    request('daily_capacity?select=*&order=work_date.desc'),
    request('e2e_bug_findings?select=*&order=finding_date.desc,created_at.desc'),
    request('e2e_missed_bugs?select=*&order=date_found.desc,created_at.desc'),
  ]);
  return {
    employees: employees.map((e) => ({ id: e.id, name: e.name, job_title: e.job_title, team_name: e.team_name,
      employment_status: e.employment_status, color: e.color, initials: e.initials })),
    ticketLogs: tickets.map(fromTicket), capacity: capacity.map(fromCapacity),
    bugFindings: findings.map(fromFinding), missedBugs: missed.map(fromMissed),
  };
}

async function upsert(table, rows, conflict) {
  if (!rows?.length) return;
  const suffix = conflict ? `?on_conflict=${encodeURIComponent(conflict)}` : '';
  await request(`${table}${suffix}`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) });
}
async function deleteIds(table, ids) {
  if (!ids?.length) return;
  const unique = [...new Set(ids)].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (!unique.length) return;
  await request(`${table}?id=${encodeURIComponent(`in.(${unique.join(',')})`)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}

export async function applyChanges(changes) {
  const configs = {
    ticketLogs: { table: TABLES.ticketLogs, map: toTicket },
    bugFindings: { table: TABLES.bugFindings, map: toFinding },
    missedBugs: { table: TABLES.missedBugs, map: toMissed },
  };
  for (const [key, config] of Object.entries(configs)) {
    const change = changes?.[key];
    if (!change) continue;
    await upsert(config.table, (change.upsert || []).map(config.map), 'id');
    await deleteIds(config.table, change.deleteIds || []);
  }
  if (changes?.capacity) {
    await upsert(TABLES.capacity, (changes.capacity.upsert || []).map(toCapacity), 'employee_id,work_date');
    for (const item of changes.capacity.deleteKeys || []) {
      if (!/^[0-9a-f-]{36}$/i.test(item.employeeId || '') || !/^\d{4}-\d{2}-\d{2}$/.test(item.workDate || '')) continue;
      const query = `employee_id=eq.${item.employeeId}&work_date=eq.${item.workDate}`;
      await request(`${TABLES.capacity}?${query}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    }
  }
}
