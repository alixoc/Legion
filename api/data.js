import { applyChanges, loadDatabase } from './_lib/supabase.js';
import { hasEditorSession, requireEditor, requireSameOrigin } from './_lib/auth.js';

const today = () => new Date().toISOString().slice(0, 10);
const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value <= today();
const finiteBetween = (value, min, max) => Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max;


function publicDashboardData(db) {
  return {
    employees: db.employees,
    ticketLogs: db.ticketLogs.map((row) => ({
      id: row.id, workDate: row.workDate, employeeId: row.employeeId, ticketId: '', ticketTitle: '', e2eRunLink: '',
      e2eUsed: row.e2eUsed, e2eIterations: row.e2eIterations, e2eResult: '', e2eRuntimeMinutes: row.e2eRuntimeMinutes,
      e2eReviewMinutes: row.e2eReviewMinutes, manualValidationRequired: '', manualValidationMinutes: row.manualValidationMinutes,
      regressionMinutes: row.regressionMinutes, totalQaEffortHours: row.totalQaEffortHours,
      manualBaselineMinutes: row.manualBaselineMinutes, netTimeSavedMinutes: row.netTimeSavedMinutes,
      effortReductionPercent: row.effortReductionPercent, coverageNotes: '', gapsOutsideE2e: '', defectLinks: '',
      finalQaStatus: row.finalQaStatus, smokeBotUpdated: '', regressionBotUpdated: '', comments: '',
    })),
    capacity: db.capacity.map((row) => ({ ...row, notes: '' })),
    bugFindings: [],
    missedBugs: [],
  };
}

function validateChanges(changes) {
  const errors = [];
  for (const row of changes.ticketLogs?.upsert || []) {
    if (!validDate(row.workDate)) errors.push('Ticket log dates must be valid and cannot be in the future.');
    if (!String(row.ticketId || '').trim()) errors.push('Ticket ID is required.');
    for (const field of ['e2eIterations', 'e2eRuntimeMinutes', 'e2eReviewMinutes', 'manualValidationMinutes', 'regressionMinutes', 'manualBaselineMinutes']) {
      if (!finiteBetween(row[field], 0, 100000)) errors.push(`Invalid numeric value for ${field}.`);
    }
  }
  for (const row of changes.capacity?.upsert || []) {
    if (!validDate(row.workDate)) errors.push('Capacity dates must be valid and cannot be in the future.');
    if (!finiteBetween(row.availableHours, 0, 24) || !finiteBetween(row.leaveHolidayHours, 0, 24) || !finiteBetween(row.meetingsOtherMinutes, 0, 1440)) errors.push('Capacity inputs are outside the allowed limits.');
  }
  for (const row of changes.bugFindings?.upsert || []) {
    if (!validDate(row.findingDate)) errors.push('Finding dates must be valid and cannot be in the future.');
    if (!String(row.ticketId || '').trim() || !String(row.finding || '').trim()) errors.push('Ticket ID and finding are required.');
  }
  for (const row of changes.missedBugs?.upsert || []) {
    if (!validDate(row.dateFound)) errors.push('Missed-bug dates must be valid and cannot be in the future.');
    if (!String(row.ticketId || '').trim() || !String(row.bugDescription || '').trim()) errors.push('Ticket ID and bug description are required.');
  }
  return errors;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    try {
      const database = await loadDatabase();
      return res.status(200).json(hasEditorSession(req) ? database : publicDashboardData(database));
    }
    catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Could not load LEGION data. Check Supabase environment variables and Vercel logs.' });
    }
  }
  if (req.method === 'POST') {
    if (!requireSameOrigin(req, res)) return;
    if (!requireEditor(req, res)) return;
    try {
      const changes = req.body?.changes || {};
      const errors = validateChanges(changes);
      if (errors.length) return res.status(400).json({ error: errors[0] });
      await applyChanges(changes);
      return res.status(200).json({ saved: true });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: error.message || 'Could not save changes.' });
    }
  }
  return res.status(405).json({ error: 'Method not allowed.' });
}
