import { useMemo, useRef, useState } from "react";
import { Plus, Search, Trash2, X, Save, AlertTriangle, Pencil, Lock, ClipboardList, Bot, Clock3, Flag, FileText, Calculator } from "lucide-react";
import {
  E2E_USED_OPTS, E2E_RESULT_OPTS, MANUAL_REQ_OPTS, FINAL_STATUS_OPTS, BOT_OPTS,
  todayStr, prettyDate, isFuture, withCalculated, uid,
  type DB, type TicketLog,
} from "../lib/db";
import ConfirmDialog, { type ConfirmRequest } from "./ConfirmDialog";

interface Props { db: DB; onChange: (db: DB) => void; }

const EMPTY: Omit<TicketLog, "id" | "totalQaEffortHours" | "netTimeSavedMinutes" | "effortReductionPercent"> = {
  workDate: todayStr(), employeeId: "", ticketId: "", ticketTitle: "", e2eRunLink: "",
  e2eUsed: "Yes", e2eIterations: 1, e2eResult: "Completed", e2eRuntimeMinutes: 0,
  e2eReviewMinutes: 0, manualValidationRequired: "Yes", manualValidationMinutes: 0,
  regressionMinutes: 0, manualBaselineMinutes: 60, coverageNotes: "", gapsOutsideE2e: "",
  defectLinks: "", finalQaStatus: "Pass", smokeBotUpdated: "Yes", regressionBotUpdated: "Yes", comments: "",
};

const STATUS_STYLE: Record<string, string> = { Pass: "bg-emerald-100 text-emerald-700", Fail: "bg-red-100 text-red-700", "Ready for Dev": "bg-sky-100 text-sky-700", Blocked: "bg-amber-100 text-amber-700" };

const E2E_FIELDS = { e2eIterations: 0, e2eResult: "Not Required", e2eRuntimeMinutes: 0, e2eReviewMinutes: 0 };

function Select({ value, onChange, opts, disabled }: { value: string; onChange: (v: string) => void; opts: readonly string[]; disabled?: boolean }) {
  return (
    <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="inp">
      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function Num({ value, onChange, min = 0, disabled }: { value: number; onChange: (v: number) => void; min?: number; disabled?: boolean }) {
  return <input type="number" min={min} step="any" value={value} disabled={disabled} onChange={(e) => onChange(parseFloat(e.target.value) || 0)} className="inp font-mono" />;
}

function Text({ value, onChange, placeholder = "", disabled }: { value: string; onChange: (v: string) => void; placeholder?: string; disabled?: boolean }) {
  return <input type="text" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="inp" />;
}

function Section({ icon: Icon, title, children }: { icon: typeof FileText; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100">
        <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center"><Icon className="w-3.5 h-3.5" /></span>
        <h4 className="text-[12px] font-extrabold uppercase tracking-wider text-slate-700">{title}</h4>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">{children}</div>
    </div>
  );
}

export default function TicketLogView({ db, onChange }: Props) {
  const today = todayStr();
  const [fDate, setFDate] = useState("");
  const [fEmp, setFEmp] = useState("");
  const [fTicket, setFTicket] = useState("");
  const [fE2E, setFE2E] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TicketLog | null>(null);
  const [form, setForm] = useState({ ...EMPTY, employeeId: db.employees[0]?.id || "" });
  const [futureWarn, setFutureWarn] = useState(false);
  const [err, setErr] = useState("");
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const set = (k: keyof typeof form, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const e2eUsed = form.e2eUsed === "Yes";
  const changeE2eUsed = (v: string) =>
    setForm((f) => ({ ...f, e2eUsed: v, ...(v === "Yes" ? {} : E2E_FIELDS) }));

  const filtered = useMemo(() => db.ticketLogs.filter((t) => {
    if (fDate && t.workDate !== fDate) return false;
    if (fEmp && t.employeeId !== fEmp) return false;
    if (fTicket && !t.ticketId.toLowerCase().includes(fTicket.toLowerCase())) return false;
    if (fE2E && t.e2eUsed !== fE2E) return false;
    if (fStatus && t.finalQaStatus !== fStatus) return false;
    return true;
  }), [db.ticketLogs, fDate, fEmp, fTicket, fE2E, fStatus]);

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, workDate: todayStr(), employeeId: db.employees[0]?.id || "" }); setShowForm(true); setFutureWarn(false); setErr(""); };

  const openEdit = (t: TicketLog) => {
    setEditing(t);
    const { totalQaEffortHours, netTimeSavedMinutes, effortReductionPercent, ...rest } = t;
    setForm(rest);
    setShowForm(true); setFutureWarn(false); setErr("");
    window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };

  const pickDate = (d: string) => {
    if (isFuture(d)) { setFutureWarn(true); return; }
    setFutureWarn(false); set("workDate", d);
  };

  const save = () => {
    if (isFuture(form.workDate)) { setFutureWarn(true); return; }
    if (!form.employeeId) { setErr("Select a QA owner."); return; }
    if (!form.ticketId.trim()) { setErr("Ticket ID is required."); return; }
    setErr("");
    const rec = withCalculated({ id: editing?.id ?? uid(), ...form, ticketId: form.ticketId.trim(), ticketTitle: form.ticketTitle.trim() });
    if (editing) onChange({ ...db, ticketLogs: db.ticketLogs.map((t) => (t.id === editing.id ? rec : t)) });
    else onChange({ ...db, ticketLogs: [rec, ...db.ticketLogs] });
    setShowForm(false);
  };

  const remove = (t: TicketLog) => {
    setConfirmReq({
      title: "Delete ticket entry",
      message: `Remove ${t.ticketId} from the Daily Ticket Log?`,
      detail: `${t.ticketTitle || "Untitled ticket"} · ${prettyDate(t.workDate)}`,
      confirmLabel: "Delete entry",
      onConfirm: () => onChange({ ...db, ticketLogs: db.ticketLogs.filter((x) => x.id !== t.id) }),
    });
  };

  const emp = (id: string) => db.employees.find((e) => e.id === id);
  const previewN = (form.e2eReviewMinutes + form.manualValidationMinutes + form.regressionMinutes) / 60;
  const previewP = form.manualBaselineMinutes - previewN * 60;
  const previewQ = form.manualBaselineMinutes ? Math.round((previewP / form.manualBaselineMinutes) * 10000) / 100 : null;

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="page-head">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="page-title">Daily Ticket Log</h2>
            <span className="text-[10px] font-extrabold tracking-wider px-2 py-1 rounded-full bg-violet-600 text-white">SOURCE OF TRUTH</span>
          </div>
          <p className="page-sub">{db.ticketLogs.length} record{db.ticketLogs.length === 1 ? "" : "s"} • one row per ticket verification cycle</p>
        </div>
        <button onClick={openCreate} className="h-10 px-4 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700 flex items-center gap-1.5 transition shadow-sm"><Plus className="w-4 h-4" /> New ticket entry</button>
      </div>

      {/* Filters */}
      <div className="card p-3 flex flex-wrap gap-2 items-center">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={fTicket} onChange={(e) => setFTicket(e.target.value)} placeholder="Ticket ID…" className="h-9 pl-9 pr-3 w-36 rounded-lg border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-violet-500/30" />
        </div>
        <input type="date" value={fDate} max={today} onChange={(e) => setFDate(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white" />
        <select value={fEmp} onChange={(e) => setFEmp(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white"><option value="">All employees</option>{db.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
        <select value={fE2E} onChange={(e) => setFE2E(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white"><option value="">E2E: all</option>{E2E_USED_OPTS.map((o) => <option key={o}>{o}</option>)}</select>
        <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white"><option value="">Status: all</option>{FINAL_STATUS_OPTS.map((o) => <option key={o}>{o}</option>)}</select>
        <span className="ml-auto text-xs text-slate-400 font-mono px-2">{filtered.length} / {db.ticketLogs.length}</span>
      </div>

      {/* Entry form */}
      {showForm && (
        <div ref={formRef} className="card p-5 sm:p-6 animate-slide-up border-violet-200 scroll-mt-20">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-extrabold text-slate-900 text-base">{editing ? `Edit ${editing.ticketId}` : "New ticket log entry"}</h3>
            <button onClick={() => setShowForm(false)} className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400"><X className="w-4 h-4" /></button>
          </div>

          {futureWarn && (
            <div className="mb-4 flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm font-semibold text-red-700"><Lock className="w-4 h-4" /> Future dates are not allowed — log today or a previous day only.</div>
          )}
          {err && <div className="mb-4 text-sm font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl p-3">{err}</div>}

          <div className="grid lg:grid-cols-[1fr_300px] gap-6">
            {/* Left: sections */}
            <div className="space-y-6">
              <Section icon={ClipboardList} title="Ticket">
                <div><label className="lbl">Work Date *</label><input type="date" value={form.workDate} max={today} onChange={(e) => pickDate(e.target.value)} className="inp" /><p className="text-[10px] text-slate-400 mt-1">Today or earlier only</p></div>
                <div><label className="lbl">QA Owner *</label><select value={form.employeeId} onChange={(e) => set("employeeId", e.target.value)} className="inp">{db.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
                <div><label className="lbl">Ticket ID *</label><Text value={form.ticketId} onChange={(v) => set("ticketId", v)} placeholder="LEG-101" /></div>
                <div><label className="lbl">Ticket Title</label><Text value={form.ticketTitle} onChange={(v) => set("ticketTitle", v)} placeholder="Short title" /></div>
                <div className="sm:col-span-2"><label className="lbl">E2E Run ID / Link</label><Text value={form.e2eRunLink} onChange={(v) => set("e2eRunLink", v)} placeholder="https://github.com/legion/e2e/actions/runs/…" disabled={!e2eUsed} /></div>
              </Section>

              <Section icon={Bot} title="E2E automation">
                <div><label className="lbl">E2E Used?</label><Select value={form.e2eUsed} onChange={changeE2eUsed} opts={E2E_USED_OPTS} /></div>
                <div><label className="lbl">E2E Iterations</label><Num value={form.e2eIterations} onChange={(v) => set("e2eIterations", Math.max(0, Math.round(v)))} disabled={!e2eUsed} /></div>
                <div><label className="lbl">E2E Result</label><Select value={form.e2eResult} onChange={(v) => set("e2eResult", v)} opts={E2E_RESULT_OPTS} disabled={!e2eUsed} /></div>
                <div><label className="lbl">E2E Runtime (min)</label><Num value={form.e2eRuntimeMinutes} onChange={(v) => set("e2eRuntimeMinutes", v)} disabled={!e2eUsed} /></div>
                {!e2eUsed && <p className="sm:col-span-2 text-[11px] text-slate-400">E2E fields are disabled because E2E is not used for this ticket.</p>}
              </Section>

              <Section icon={Clock3} title="QA effort (minutes)">
                <div><label className="lbl">QA E2E Review (min)</label><Num value={form.e2eReviewMinutes} onChange={(v) => set("e2eReviewMinutes", v)} disabled={!e2eUsed} /></div>
                <div><label className="lbl">Manual Validation Required?</label><Select value={form.manualValidationRequired} onChange={(v) => set("manualValidationRequired", v)} opts={MANUAL_REQ_OPTS} /></div>
                <div><label className="lbl">Manual Validation (min)</label><Num value={form.manualValidationMinutes} onChange={(v) => set("manualValidationMinutes", v)} /></div>
                <div><label className="lbl">Regression / Retest (min)</label><Num value={form.regressionMinutes} onChange={(v) => set("regressionMinutes", v)} /></div>
                <div className="sm:col-span-2"><label className="lbl">Manual Baseline Estimate (min)</label><Num value={form.manualBaselineMinutes} onChange={(v) => set("manualBaselineMinutes", v)} /><p className="text-[10px] text-slate-400 mt-1">Estimated fully-manual time for this ticket</p></div>
              </Section>

              <Section icon={Flag} title="Outcome & bots">
                <div><label className="lbl">Final QA Status</label><Select value={form.finalQaStatus} onChange={(v) => set("finalQaStatus", v)} opts={FINAL_STATUS_OPTS} /></div>
                <div><label className="lbl">Smoke Bot updated?</label><Select value={form.smokeBotUpdated} onChange={(v) => set("smokeBotUpdated", v)} opts={BOT_OPTS} /></div>
                <div><label className="lbl">Regression Bot updated?</label><Select value={form.regressionBotUpdated} onChange={(v) => set("regressionBotUpdated", v)} opts={BOT_OPTS} /></div>
                <div><label className="lbl">Defect IDs / Links</label><Text value={form.defectLinks} onChange={(v) => set("defectLinks", v)} placeholder="DEF-101" /></div>
              </Section>

              <Section icon={FileText} title="Notes">
                <div className="sm:col-span-2"><label className="lbl">Coverage / Scope Notes</label><textarea rows={2} value={form.coverageNotes} onChange={(e) => set("coverageNotes", e.target.value)} className="inp" placeholder="What was covered…" /></div>
                <div><label className="lbl">Gaps Found Outside E2E</label><Text value={form.gapsOutsideE2e} onChange={(v) => set("gapsOutsideE2e", v)} placeholder="e.g. visual issue" /></div>
                <div><label className="lbl">Comments</label><Text value={form.comments} onChange={(v) => set("comments", v)} placeholder="Anything else…" /></div>
              </Section>
            </div>

            {/* Right: calculated values */}
            <div className="lg:sticky lg:top-20 h-fit">
              <div className="rounded-2xl bg-slate-950 text-white p-5">
                <div className="flex items-center gap-2 mb-4"><Calculator className="w-4 h-4 text-violet-400" /><h4 className="text-[12px] font-extrabold uppercase tracking-wider">Calculated automatically</h4></div>
                <div className="space-y-3">
                  <div className="bg-white/[0.07] border border-white/[0.08] rounded-xl p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total QA Effort</p>
                    <p className="text-2xl font-extrabold font-mono mt-1 text-violet-300">{previewN.toFixed(2)}h</p>
                  </div>
                  <div className={`rounded-xl p-3.5 border ${previewP < 0 ? "bg-red-500/15 border-red-400/30" : "bg-emerald-500/15 border-emerald-400/30"}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Net QA Time Saved</p>
                    <p className={`text-2xl font-extrabold font-mono mt-1 ${previewP < 0 ? "text-red-400" : "text-emerald-400"}`}>{previewP > 0 ? "+" : ""}{previewP.toFixed(0)} min</p>
                  </div>
                  <div className="bg-white/[0.07] border border-white/[0.08] rounded-xl p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Effort Reduction</p>
                    <p className="text-2xl font-extrabold font-mono mt-1 text-sky-300">{previewQ === null ? "—" : `${previewQ}%`}</p>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 mt-4 leading-relaxed">These values are calculated automatically and cannot be edited manually.</p>
                <div className="flex flex-col gap-2 mt-4">
                  <button onClick={save} className="h-10 rounded-lg bg-violet-500 text-white text-sm font-bold hover:bg-violet-400 flex items-center justify-center gap-1.5 transition"><Save className="w-4 h-4" /> {editing ? "Update entry" : "Save entry"}</button>
                  <button onClick={() => setShowForm(false)} className="h-10 rounded-lg bg-white/10 text-slate-200 text-sm font-semibold hover:bg-white/15 transition">Cancel</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="tbl-wrap">
          <table className="data min-w-[1250px]">
            <thead>
              <tr className="border-b-0">
                <th colSpan={4} className="th !bg-violet-100/70 !text-violet-800 text-center border-r border-violet-100">Ticket entry</th>
                <th colSpan={3} className="th !bg-sky-100/70 !text-sky-800 text-center border-r border-sky-100">QA time · minutes</th>
                <th colSpan={4} className="th !bg-emerald-100/70 !text-emerald-800 text-center border-r border-emerald-100">Calculated · automatic</th>
                <th className="th text-center">Outcome</th>
                <th className="th th-c">Actions</th>
              </tr>
              <tr>
                <th className="th">Work date<div className="text-[9px] font-medium normal-case text-slate-400">today or earlier</div></th>
                <th className="th">QA owner</th>
                <th className="th">Ticket<div className="text-[9px] font-medium normal-case text-slate-400">ID + title</div></th>
                <th className="th">E2E used?</th>
                <th className="th th-c">E2E review<div className="text-[9px] font-medium normal-case text-slate-400">min</div></th>
                <th className="th th-c">Manual QA<div className="text-[9px] font-medium normal-case text-slate-400">min</div></th>
                <th className="th th-c">Regression<div className="text-[9px] font-medium normal-case text-slate-400">min</div></th>
                <th className="th th-c bg-violet-50">Total effort</th>
                <th className="th th-c">Baseline<div className="text-[9px] font-medium normal-case text-slate-400">manual est. · min</div></th>
                <th className="th th-c bg-emerald-50">Time saved</th>
                <th className="th th-c bg-sky-50">Reduction</th>
                <th className="th">Final status</th>
                <th className="th th-c">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const e = emp(t.employeeId);
                return (
                  <tr key={t.id}>
                    <td className="td font-mono text-[12px] text-slate-500 whitespace-nowrap">{prettyDate(t.workDate)}</td>
                    <td className="td"><span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-700"><span className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0" style={{ background: e?.color }}>{e?.initials}</span>{e?.name}</span></td>
                    <td className="td"><p className="font-bold text-slate-900 text-[13px] font-mono">{t.ticketId}</p><p className="text-[11px] text-slate-400 truncate max-w-[200px]">{t.ticketTitle}</p></td>
                    <td className="td text-[11px] text-slate-500">{t.e2eUsed === "Yes" ? <span className="text-violet-600 font-bold">Yes</span> : t.e2eUsed}</td>
                    <td className="td text-center font-mono text-[12px] bg-sky-50/30">{t.e2eReviewMinutes}m</td>
                    <td className="td text-center font-mono text-[12px] bg-sky-50/30">{t.manualValidationMinutes}m</td>
                    <td className="td text-center font-mono text-[12px] bg-sky-50/30">{t.regressionMinutes}m</td>
                    <td className="td text-center bg-violet-50/60"><span className="badge bg-violet-100 text-violet-800 font-bold">{t.totalQaEffortHours.toFixed(2)}h</span></td>
                    <td className="td text-center font-mono text-[12px] text-slate-500">{t.manualBaselineMinutes}m</td>
                    <td className="td text-center bg-emerald-50/60"><span className={`badge font-bold ${t.netTimeSavedMinutes < 0 ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800"}`}>{t.netTimeSavedMinutes > 0 ? "+" : ""}{t.netTimeSavedMinutes.toFixed(0)}m</span></td>
                    <td className="td text-center bg-sky-50/60"><span className="badge bg-sky-100 text-sky-800 font-bold">{t.effortReductionPercent === null ? "—" : `${t.effortReductionPercent}%`}</span></td>
                    <td className="td"><span className={`text-[11px] font-bold px-2 py-1 rounded-full ${STATUS_STYLE[t.finalQaStatus] || "bg-slate-100"}`}>{t.finalQaStatus}</span></td>
                    <td className="td text-center">
                      <div className="flex gap-1 justify-center">
                        <button onClick={() => openEdit(t)} className="w-8 h-8 rounded-lg hover:bg-violet-50 text-slate-400 hover:text-violet-600 flex items-center justify-center transition" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => remove(t)} className="w-8 h-8 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 flex items-center justify-center transition cursor-pointer" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={13} className="px-4 py-14 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <span className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center"><ClipboardList className="w-6 h-6 text-slate-400" /></span>
                    <div>
                      <p className="text-sm font-bold text-slate-700">No ticket records yet</p>
                      <p className="text-xs text-slate-400 mt-1">Add your first ticket verification cycle to start the daily log.</p>
                    </div>
                    <button onClick={openCreate} className="h-9 px-4 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700 flex items-center gap-1.5"><Plus className="w-4 h-4" /> New ticket entry</button>
                  </div>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500">
          <span className="ml-auto flex items-center gap-1 text-amber-600"><AlertTriangle className="w-3.5 h-3.5" /> Reopened ticket on another day = new row</span>
        </div>
      </div>

      <ConfirmDialog request={confirmReq} onClose={() => setConfirmReq(null)} />
    </div>
  );
}