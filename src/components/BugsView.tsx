import { useState } from "react";
import { Plus, X, Trash2 } from "lucide-react";
import {
  PRODUCTS, RAISED_AS_OPTS, REAL_ISSUE_OPTS, CATCHABILITY_OPTS, RUNNING_OPTS,
  todayStr, isFuture, uid, type DB,
} from "../lib/db";
import ConfirmDialog, { type ConfirmRequest } from "./ConfirmDialog";

function Sel({ value, onChange, opts }: { value: string; onChange: (v: string) => void; opts: readonly string[] }) {
  return <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 px-3 w-full rounded-lg border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-violet-500/30">{opts.map((o) => <option key={o}>{o}</option>)}</select>;
}
const LBL = "block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1";
const INP = "h-10 px-3 w-full rounded-lg border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-violet-500/30";

export function FindingsView({ db, onChange }: { db: DB; onChange: (db: DB) => void }) {
  const today = todayStr();
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ ticketId: "", product: PRODUCTS[0], ticketLink: "", employeeId: db.employees[0]?.id || "", finding: "", raisedAs: RAISED_AS_OPTS[0], verdict: RAISED_AS_OPTS[0], isRealIssue: "Open", outcome: "", findingDate: today });
  const [warn, setWarn] = useState(false);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  const add = () => {
    if (isFuture(f.findingDate)) { setWarn(true); return; }
    if (!f.ticketId.trim() || !f.finding.trim()) return;
    onChange({ ...db, bugFindings: [{ id: uid(), ...f, ticketId: f.ticketId.trim(), finding: f.finding.trim() }, ...db.bugFindings] });
    setShow(false);
  };

  const removeFinding = (x: DB["bugFindings"][number]) => {
    setConfirmReq({
      title: "Delete finding",
      message: `Remove this finding for ${x.ticketId}?`,
      detail: x.finding,
      confirmLabel: "Delete finding",
      onConfirm: () => onChange({ ...db, bugFindings: db.bugFindings.filter((y) => y.id !== x.id) }),
    });
  };

  const findings = db.bugFindings;
  const real = findings.filter((x) => x.isRealIssue === "Yes").length;
  const notBug = findings.filter((x) => x.isRealIssue === "No").length;
  const open = findings.filter((x) => x.isRealIssue === "Open").length;
  const decided = real + notBug;
  const realRate = decided ? Math.round((real / decided) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div><h2 className="page-title">E2E Bug Findings</h2><p className="page-sub">Multiple findings per ticket allowed • separate register from ticket log</p></div>
        <button onClick={() => setShow(!show)} className="h-9 px-4 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700 flex items-center gap-1.5"><Plus className="w-4 h-4" /> New finding</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[["Findings reported", findings.length], ["Real product+env bugs", real], ["Not a bug / test problem", notBug], ["Open (pending)", open]].map(([l, v]) => (
          <div key={l as string} className="card p-4"><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{l}</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{v}</p><p className="text-xs text-slate-500 mt-0.5">{l === "Real product+env bugs" ? `${realRate}% of decided` : ""}</p></div>
        ))}
      </div>

      {show && (
        <div className="card p-5 sm:p-6 animate-slide-up border-violet-200">
          <div className="flex justify-between items-center mb-4"><h3 className="font-bold text-slate-900">New E2E finding</h3><button onClick={() => setShow(false)} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center"><X className="w-4 h-4" /></button></div>
          {warn && <p className="mb-3 text-sm font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl p-3">Future dates not allowed.</p>}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div><label className={LBL}>Ticket ID</label><input value={f.ticketId} onChange={(e) => set("ticketId", e.target.value)} className={INP} placeholder="LEG-101" /></div>
            <div><label className={LBL}>Product</label><Sel value={f.product} onChange={(v) => set("product", v)} opts={PRODUCTS} /></div>
            <div><label className={LBL}>Ticket link</label><input value={f.ticketLink} onChange={(e) => set("ticketLink", e.target.value)} className={INP} placeholder="https://jira/…" /></div>
            <div><label className={LBL}>QA</label><select value={f.employeeId} onChange={(e) => set("employeeId", e.target.value)} className={INP}>{db.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
            <div className="lg:col-span-2"><label className={LBL}>Finding</label><input value={f.finding} onChange={(e) => set("finding", e.target.value)} className={INP} placeholder="What was found…" /></div>
            <div><label className={LBL}>Raised as</label><Sel value={f.raisedAs} onChange={(v) => set("raisedAs", v)} opts={RAISED_AS_OPTS} /></div>
            <div><label className={LBL}>Verdict</label><Sel value={f.verdict} onChange={(v) => set("verdict", v)} opts={RAISED_AS_OPTS} /></div>
            <div><label className={LBL}>Real issue?</label><Sel value={f.isRealIssue} onChange={(v) => set("isRealIssue", v)} opts={REAL_ISSUE_OPTS} /></div>
            <div><label className={LBL}>Outcome</label><input value={f.outcome} onChange={(e) => set("outcome", e.target.value)} className={INP} /></div>
            <div><label className={LBL}>Date</label><input type="date" value={f.findingDate} max={today} onChange={(e) => set("findingDate", e.target.value)} className={INP} /></div>
          </div>
          <button onClick={add} className="mt-4 h-9 px-5 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700">Save finding</button>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="tbl-wrap"><table className="data min-w-[900px]">
          <thead><tr className="bg-slate-50 text-left"><th className="th px-4">Ticket</th><th className="th">Product</th><th className="th">QA</th><th className="th px-4">Finding</th><th className="th">Raised as</th><th className="th">Verdict</th><th className="th">Real issue?</th><th className="th">Outcome</th><th className="th">Date</th><th className="th th-c">Actions</th></tr></thead>
          <tbody>
            {findings.map((x) => {
              const emp = db.employees.find((e) => e.id === x.employeeId);
              return <tr key={x.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                <td className="td font-mono font-bold text-[12px] text-slate-800">{x.ticketId}</td>
                <td className="td text-[12px] text-slate-600">{x.product}</td>
                <td className="td text-[12px] font-medium text-slate-700">{emp?.name.split(" ")[0]}</td>
                <td className="td text-[13px] font-semibold text-slate-900 max-w-[260px]">{x.finding}</td>
                <td className="td text-[11px] text-slate-500">{x.raisedAs}</td>
                <td className="td text-[11px] text-slate-500">{x.verdict}</td>
                <td className="px-3 py-3"><span className={`text-[11px] font-bold px-2 py-1 rounded-full ${x.isRealIssue === "Yes" ? "bg-red-100 text-red-700" : x.isRealIssue === "No" ? "bg-slate-100 text-slate-600" : "bg-amber-100 text-amber-700"}`}>{x.isRealIssue}</span></td>
                <td className="td text-[12px] text-slate-500">{x.outcome || "—"}</td>
                <td className="td font-mono text-[12px] text-slate-500">{x.findingDate}</td>
                <td className="px-2 py-3"><button onClick={() => removeFinding(x)} className="w-8 h-8 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 flex items-center justify-center" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button></td>
              </tr>;
            })}
            {findings.length === 0 && <tr><td colSpan={10} className="px-4 py-10 text-center text-slate-400 text-sm">No findings yet.</td></tr>}
          </tbody>
        </table></div>
      </div>

      <ConfirmDialog request={confirmReq} onClose={() => setConfirmReq(null)} />
    </div>
  );
}

export function MissedView({ db, onChange }: { db: DB; onChange: (db: DB) => void }) {
  const today = todayStr();
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ ticketId: "", product: PRODUCTS[0], ticketLink: "", employeeId: db.employees[0]?.id || "", bugDescription: "", dateFound: today, e2eCatchability: "Yes", e2eRunningThen: "Yes", note: "" });
  const [warn, setWarn] = useState(false);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  const add = () => {
    if (isFuture(f.dateFound)) { setWarn(true); return; }
    if (!f.ticketId.trim() || !f.bugDescription.trim()) return;
    onChange({ ...db, missedBugs: [{ id: uid(), ...f }, ...db.missedBugs] });
    setShow(false);
  };

  const removeGap = (b: DB["missedBugs"][number]) => {
    setConfirmReq({
      title: "Delete E2E gap",
      message: `Remove this E2E gap for ${b.ticketId}?`,
      detail: b.bugDescription,
      confirmLabel: "Delete gap",
      onConfirm: () => onChange({ ...db, missedBugs: db.missedBugs.filter((y) => y.id !== b.id) }),
    });
  };

  const bugs = db.missedBugs;
  const yes = bugs.filter((b) => b.e2eCatchability === "Yes").length;
  const partly = bugs.filter((b) => b.e2eCatchability === "Partly").length;
  const no = bugs.filter((b) => b.e2eCatchability === "No").length;

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div><h2 className="page-title">E2E Gaps</h2><p className="page-sub">Bugs found manually by QA that E2E did not catch</p></div>
        <button onClick={() => setShow(!show)} className="h-9 px-4 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700 flex items-center gap-1.5"><Plus className="w-4 h-4" /> Report gap</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[["Found by QA by hand", bugs.length], ["E2E could catch", yes], ["Partly", partly], ["Outside E2E coverage", no]].map(([l, v]) => (
          <div key={l as string} className="card p-4"><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{l}</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{v}</p></div>
        ))}
      </div>

      {show && (
        <div className="card p-5 sm:p-6 animate-slide-up border-violet-200">
          <div className="flex justify-between items-center mb-4"><h3 className="font-bold text-slate-900">New E2E gap</h3><button onClick={() => setShow(false)} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center"><X className="w-4 h-4" /></button></div>
          {warn && <p className="mb-3 text-sm font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl p-3">Future dates not allowed.</p>}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div><label className={LBL}>Ticket ID</label><input value={f.ticketId} onChange={(e) => set("ticketId", e.target.value)} className={INP} placeholder="LEG-102" /></div>
            <div><label className={LBL}>Product</label><Sel value={f.product} onChange={(v) => set("product", v)} opts={PRODUCTS} /></div>
            <div><label className={LBL}>Ticket link</label><input value={f.ticketLink} onChange={(e) => set("ticketLink", e.target.value)} className={INP} /></div>
            <div><label className={LBL}>QA</label><select value={f.employeeId} onChange={(e) => set("employeeId", e.target.value)} className={INP}>{db.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
            <div className="lg:col-span-2"><label className={LBL}>Bug found by hand</label><input value={f.bugDescription} onChange={(e) => set("bugDescription", e.target.value)} className={INP} placeholder="What QA found manually…" /></div>
            <div><label className={LBL}>Date found</label><input type="date" value={f.dateFound} max={today} onChange={(e) => set("dateFound", e.target.value)} className={INP} /></div>
            <div><label className={LBL}>Could E2E catch it?</label><Sel value={f.e2eCatchability} onChange={(v) => set("e2eCatchability", v)} opts={CATCHABILITY_OPTS} /></div>
            <div><label className={LBL}>E2E running then?</label><Sel value={f.e2eRunningThen} onChange={(v) => set("e2eRunningThen", v)} opts={RUNNING_OPTS} /></div>
            <div className="lg:col-span-2"><label className={LBL}>Note</label><input value={f.note} onChange={(e) => set("note", e.target.value)} className={INP} /></div>
          </div>
          <button onClick={add} className="mt-4 h-9 px-5 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700">Save</button>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="tbl-wrap"><table className="data min-w-[860px]">
          <thead><tr className="bg-slate-50 text-left"><th className="th px-4">Ticket</th><th className="th">Product</th><th className="th">QA</th><th className="th px-4">Bug found by hand</th><th className="th">Date</th><th className="th">E2E could catch?</th><th className="th">E2E running?</th><th className="th">Note</th><th className="th th-c">Actions</th></tr></thead>
          <tbody>
            {bugs.map((b) => {
              const emp = db.employees.find((e) => e.id === b.employeeId);
              return <tr key={b.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                <td className="td font-mono font-bold text-[12px] text-slate-800">{b.ticketId}</td>
                <td className="td text-[12px] text-slate-600">{b.product}</td>
                <td className="td text-[12px] font-medium text-slate-700">{emp?.name.split(" ")[0]}</td>
                <td className="td text-[13px] font-semibold text-slate-900 max-w-[280px]">{b.bugDescription}</td>
                <td className="td font-mono text-[12px] text-slate-500">{b.dateFound}</td>
                <td className="px-3 py-3"><span className={`text-[11px] font-bold px-2 py-1 rounded-full ${b.e2eCatchability === "Yes" ? "bg-amber-100 text-amber-700" : b.e2eCatchability === "Partly" ? "bg-sky-100 text-sky-700" : "bg-red-100 text-red-700"}`}>{b.e2eCatchability}</span></td>
                <td className="td text-[12px] text-slate-500">{b.e2eRunningThen}</td>
                <td className="td text-[12px] text-slate-400 max-w-[180px]">{b.note || "—"}</td>
                <td className="px-2 py-3"><button onClick={() => removeGap(b)} className="w-8 h-8 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 flex items-center justify-center" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button></td>
              </tr>;
            })}
            {bugs.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-slate-400 text-sm">No E2E gaps recorded.</td></tr>}
          </tbody>
        </table></div>
      </div>

      <ConfirmDialog request={confirmReq} onClose={() => setConfirmReq(null)} />
    </div>
  );
}
