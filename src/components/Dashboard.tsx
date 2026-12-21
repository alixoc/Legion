import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  Gauge,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
  Workflow,
  Zap,
} from "lucide-react";
import {
  getIdlePeople,
  todayStr,
  shiftDate,
  type DB,
  type TicketLog,
} from "../lib/db";

interface Props {
  db: DB;
  go: (view: string) => void;
}

const fmtHours = (n: number) => `${n.toFixed(1)}h`;
const fmtNumber = (n: number) => new Intl.NumberFormat("en-US").format(n);
const fmtPct = (n: number | null) => n === null ? "—" : `${n.toFixed(1)}%`;
const initials = (name: string) => name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
const statusStyle: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700",
  "missing-today": "bg-amber-100 text-amber-700",
  "idle-3d": "bg-orange-100 text-orange-700",
  "idle-7d": "bg-red-100 text-red-700",
};
const statusColors: Record<string, string> = {
  Pass: "bg-emerald-500",
  Fail: "bg-red-500",
  "Ready for Dev": "bg-sky-500",
  Blocked: "bg-amber-500",
};

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}
function Heading({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
        {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const width = max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 0;
  return <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} /></div>;
}
function Metric({ label, value, detail, icon: Icon, tint }: {
  label: string; value: string; detail: string; icon: typeof Activity; tint: string;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
        </div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tint}`}><Icon className="h-5 w-5" /></span>
      </div>
      <p className="mt-3 text-[11px] text-slate-500">{detail}</p>
    </Card>
  );
}

export default function Dashboard({ db, go }: Props) {
  const today = todayStr();
  const [start, setStart] = useState(shiftDate(today, -6));
  const [end, setEnd] = useState(today);
  const [owner, setOwner] = useState("all");
  const [e2eFilter, setE2eFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [ticketSearch, setTicketSearch] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState("all");

  const normalizedStart = start <= end ? start : end;
  const normalizedEnd = end >= start ? end : start;

  const filteredLogs = useMemo(() => db.ticketLogs.filter((t) => {
    if (t.workDate < normalizedStart || t.workDate > normalizedEnd) return false;
    if (owner !== "all" && t.employeeId !== owner) return false;
    if (e2eFilter !== "all" && t.e2eUsed !== e2eFilter) return false;
    if (statusFilter !== "all" && t.finalQaStatus !== statusFilter) return false;
    if (ticketSearch && !`${t.ticketId} ${t.ticketTitle}`.toLowerCase().includes(ticketSearch.toLowerCase())) return false;
    return true;
  }), [db.ticketLogs, normalizedStart, normalizedEnd, owner, e2eFilter, statusFilter, ticketSearch]);

  const selectedLogs = useMemo(() => selectedEmployee === "all"
    ? filteredLogs
    : filteredLogs.filter((t) => t.employeeId === selectedEmployee),
  [filteredLogs, selectedEmployee]);

  const employees = useMemo(() => {
    const people = owner === "all" ? db.employees : db.employees.filter((e) => e.id === owner);
    return people.map((employee) => {
      const logs = selectedLogs.filter((t) => t.employeeId === employee.id);
      const caps = db.capacity.filter((c) =>
        c.employeeId === employee.id && c.saved &&
        c.workDate >= normalizedStart && c.workDate <= normalizedEnd
      );
      const effort = logs.reduce((s, t) => s + (t.totalQaEffortHours || 0), 0);
      const savedMin = logs.reduce((s, t) => s + (t.netTimeSavedMinutes || 0), 0);
      const baselineMin = logs.reduce((s, t) => s + (t.manualBaselineMinutes || 0), 0);
      const capacity = caps.reduce((s, c) => s + c.netQaCapacityHours, 0);
      const qaWork = caps.reduce((s, c) => s + c.totalQaWorkHours, 0);
      const freeMin = caps.reduce((s, c) => s + c.freeCapacityMinutes, 0);
      return {
        employee, logs, tickets: logs.length, effort, savedMin, baselineMin,
        capacity, qaWork, freeHrs: freeMin / 60,
        utilization: capacity > 0 ? qaWork / capacity * 100 : null,
        pass: logs.filter((t) => t.finalQaStatus === "Pass").length,
        fail: logs.filter((t) => t.finalQaStatus === "Fail").length,
        blocked: logs.filter((t) => t.finalQaStatus === "Blocked").length,
      };
    }).sort((a, b) => b.effort - a.effort);
  }, [db.employees, db.capacity, selectedLogs, normalizedStart, normalizedEnd, owner]);

  const total = useMemo(() => {
    const sum = (fn: (t: TicketLog) => number) => selectedLogs.reduce((s, t) => s + (fn(t) || 0), 0);
    const caps = db.capacity.filter((c) => c.saved && c.workDate >= normalizedStart && c.workDate <= normalizedEnd &&
      (owner === "all" || c.employeeId === owner) &&
      (selectedEmployee === "all" || c.employeeId === selectedEmployee));
    const capacity = caps.reduce((s, c) => s + c.netQaCapacityHours, 0);
    const qaWork = caps.reduce((s, c) => s + c.totalQaWorkHours, 0);
    const saved = sum((t) => t.netTimeSavedMinutes);
    const baseline = sum((t) => t.manualBaselineMinutes);
    return {
      tickets: selectedLogs.length,
      effort: sum((t) => t.totalQaEffortHours),
      saved,
      baseline,
      capacity,
      qaWork,
      free: caps.reduce((s, c) => s + c.freeCapacityMinutes, 0) / 60,
      utilization: capacity > 0 ? qaWork / capacity * 100 : null,
      e2e: selectedLogs.filter((t) => t.e2eUsed === "Yes").length,
      iterations: sum((t) => t.e2eIterations),
      botRuntime: sum((t) => t.e2eRuntimeMinutes) / 60,
      pass: selectedLogs.filter((t) => t.finalQaStatus === "Pass").length,
      fail: selectedLogs.filter((t) => t.finalQaStatus === "Fail").length,
    };
  }, [db.capacity, selectedLogs, normalizedStart, normalizedEnd, owner, selectedEmployee]);

  const maxEffort = Math.max(0.1, ...employees.map((e) => e.effort));
  const maxSaved = Math.max(0.1, ...employees.map((e) => Math.max(0, e.savedMin / 60)));
  const idlePeople = useMemo(() => getIdlePeople(db, today), [db, today]);
  const visibleIdle = owner === "all" ? idlePeople : idlePeople.filter((p) => p.employee.id === owner);
  const reminderPeople = selectedEmployee === "all" ? visibleIdle : visibleIdle.filter((p) => p.employee.id === selectedEmployee);
  const noTicketToday = reminderPeople.filter((p) =>
    !db.ticketLogs.some((t) => t.employeeId === p.employee.id && t.workDate === today)
  );
  const totalFindings = db.bugFindings.filter((b) => b.findingDate >= normalizedStart && b.findingDate <= normalizedEnd &&
    (owner === "all" || b.employeeId === owner) &&
    (selectedEmployee === "all" || b.employeeId === selectedEmployee)).length;
  const totalMissed = db.missedBugs.filter((b) => b.dateFound >= normalizedStart && b.dateFound <= normalizedEnd &&
    (owner === "all" || b.employeeId === owner) &&
    (selectedEmployee === "all" || b.employeeId === selectedEmployee)).length;

  const trend = useMemo(() => {
    const result: { date: string; effort: number; tickets: number }[] = [];
    for (let d = normalizedStart; d <= normalizedEnd; d = shiftDate(d, 1)) {
      const logs = selectedLogs.filter((t) => t.workDate === d);
      result.push({
        date: d,
        effort: logs.reduce((s, t) => s + t.totalQaEffortHours, 0),
        tickets: logs.length,
      });
      if (result.length >= 45) break;
    }
    return result;
  }, [selectedLogs, normalizedStart, normalizedEnd]);
  const maxTrendEffort = Math.max(0.1, ...trend.map((d) => d.effort));
  const maxTrendTickets = Math.max(1, ...trend.map((d) => d.tickets));
  const passRate = total.tickets ? total.pass / total.tickets * 100 : 0;
  const adoption = total.tickets ? total.e2e / total.tickets * 100 : 0;
  const overCapacity = employees.filter((e) => e.freeHrs < 0).length;

  const resetFilters = () => {
    setStart(shiftDate(today, -6));
    setEnd(today);
    setOwner("all");
    setE2eFilter("all");
    setStatusFilter("all");
    setTicketSearch("");
    setSelectedEmployee("all");
  };

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="page-title">Dashboard</h2>
            <span className="rounded-full bg-violet-100 px-2 py-1 text-[10px] font-extrabold tracking-wider text-violet-700">TEAM OVERVIEW</span>
          </div>
          <p className="page-sub">Team performance, ticket delivery, QA effort and daily capacity.</p>
        </div>
        <button onClick={() => go("tickets")} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-bold text-white hover:bg-violet-700">
          <ClipboardList className="mr-1 inline h-4 w-4" /> Open ticket log
        </button>
      </div>

      {/* Global dashboard filters */}
      <Card className="px-3 py-2.5">
        <div className="flex items-center gap-2">
          <div className="hidden shrink-0 lg:flex items-center gap-1.5 pr-2 border-r border-slate-100">
            <span className="text-[11px] font-extrabold text-slate-700">Filters</span>
          </div>
          <div className="flex-1 min-w-0 flex flex-wrap lg:flex-nowrap items-center gap-1.5">
            <input
              type="date"
              value={start}
              max={today}
              title="From date"
              aria-label="From date"
              onChange={(e) => setStart(e.target.value)}
              className="h-8 min-w-0 flex-1 basis-[128px] rounded-lg border border-slate-200 bg-white px-2 text-[11px]"
            />
            <span className="hidden lg:inline text-[10px] text-slate-300">→</span>
            <input
              type="date"
              value={end}
              max={today}
              title="To date"
              aria-label="To date"
              onChange={(e) => setEnd(e.target.value)}
              className="h-8 min-w-0 flex-1 basis-[128px] rounded-lg border border-slate-200 bg-white px-2 text-[11px]"
            />
            <select
              value={owner}
              aria-label="QA owner"
              title="QA owner"
              onChange={(e) => { setOwner(e.target.value); setSelectedEmployee("all"); }}
              className="h-8 min-w-0 flex-1 basis-[112px] rounded-lg border border-slate-200 bg-white px-1.5 text-[11px]"
            >
              <option value="all">All owners</option>{db.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <select
              value={e2eFilter}
              aria-label="E2E usage"
              title="E2E usage"
              onChange={(e) => setE2eFilter(e.target.value)}
              className="h-8 min-w-0 flex-1 basis-[112px] rounded-lg border border-slate-200 bg-white px-1.5 text-[11px]"
            >
              <option value="all">All E2E states</option><option>Yes</option><option>No</option><option>Not Required</option><option>E2E not Implemented Yet</option>
            </select>
            <select
              value={statusFilter}
              aria-label="Final QA status"
              title="Final QA status"
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 min-w-0 flex-1 basis-[112px] rounded-lg border border-slate-200 bg-white px-1.5 text-[11px]"
            >
              <option value="all">All statuses</option><option>Pass</option><option>Fail</option><option>Ready for Dev</option><option>Blocked</option>
            </select>
            <input
              value={ticketSearch}
              onChange={(e) => setTicketSearch(e.target.value)}
              placeholder="Ticket ID or title"
              aria-label="Ticket search"
              title="Ticket search"
              className="h-8 min-w-0 flex-1 basis-[140px] rounded-lg border border-slate-200 bg-white px-2 text-[11px]"
            />
            <div className="flex shrink-0 items-center gap-1">
              {[7, 14, 30].map((days) => <button key={days} title={`Last ${days} days`} onClick={() => { setStart(shiftDate(today, -(days - 1))); setEnd(today); }} className={`h-8 rounded-lg border px-2 text-[10px] font-bold ${Math.round((new Date(normalizedEnd + "T12:00:00").getTime() - new Date(normalizedStart + "T12:00:00").getTime()) / 86400000) + 1 === days ? "border-violet-300 bg-violet-50 text-violet-700" : "border-slate-200 text-slate-500 hover:bg-slate-50"}`}>{days}d</button>)}
            </div>
            <button onClick={resetFilters} className="h-8 shrink-0 rounded-lg px-2 text-[11px] font-bold text-violet-600 hover:bg-violet-50">Reset</button>
          </div>
        </div>
        <p className="lg:hidden mt-1.5 text-[10px] text-slate-400">{normalizedStart} → {normalizedEnd} · {selectedLogs.length} matching tickets</p>
      </Card>

      {/* Reminder / logging visibility */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Ticket addition reminder check</h3>
            <p className="mt-1 text-xs text-slate-500">Employees with no ticket logged for today. This is a logging check, not proof that a notification was delivered.</p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${noTicketToday.length ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
            {noTicketToday.length} without today's ticket
          </span>
        </div>
        {noTicketToday.length ? <div className="flex flex-wrap items-center gap-1.5 p-3">
          {noTicketToday.map((p) => <div key={p.employee.id} className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-100 bg-amber-50/70 py-1 pl-1 pr-2.5" title={`${p.employee.name} — no ticket added today`}>
            <span className="flex h-5 w-5 items-center justify-center rounded-full text-[8px] font-extrabold text-white" style={{ background: p.employee.color }}>{p.employee.initials || initials(p.employee.name)}</span>
            <span className="text-[10px] font-bold text-slate-700">{p.employee.name.split(" ")[0]}</span>
          </div>)}
        </div> : <div className="flex items-center gap-2 p-3 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> All selected employees have at least one ticket logged today.</div>}
      </Card>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Tickets logged" value={fmtNumber(total.tickets)} detail="Matching ticket records" icon={ClipboardList} tint="bg-violet-50 text-violet-600" />
        <Metric label="QA effort" value={fmtHours(total.effort)} detail="Hands-on E2E + manual + regression" icon={Clock3} tint="bg-sky-50 text-sky-600" />
        <Metric label="Net time saved" value={fmtHours(total.saved / 60)} detail={`Baseline ${fmtHours(total.baseline / 60)}`} icon={TrendingUp} tint="bg-emerald-50 text-emerald-600" />
        <Metric label="Effort reduction" value={total.baseline ? fmtPct(total.saved / total.baseline * 100) : "—"} detail="Net saved minutes ÷ baseline minutes" icon={Target} tint="bg-amber-50 text-amber-600" />
      </div>

      {/* Capacity KPI */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Net QA capacity" value={fmtHours(total.capacity)} detail="Saved capacity rows in selected period" icon={CalendarDays} tint="bg-violet-50 text-violet-600" />
        <Metric label="Recorded QA work" value={fmtHours(total.qaWork)} detail="Capacity-sheet workload totals" icon={Activity} tint="bg-sky-50 text-sky-600" />
        <Metric label="Free capacity" value={fmtHours(total.free)} detail={total.free < 0 ? "Work exceeds available capacity" : "Remaining team capacity"} icon={Gauge} tint={total.free < 0 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"} />
        <Metric label="Utilization" value={fmtPct(total.utilization)} detail={`${overCapacity} owner(s) over capacity`} icon={Zap} tint="bg-amber-50 text-amber-600" />
      </div>

      {/* QA Effort & Time Saved by Owner */}
      <Card className="p-5">
        <Heading title="QA Effort & Time Saved by Owner" subtitle="Click an owner to focus the employee dashboard. Bars are scaled independently for effort and saved time." action={<span className="text-[10px] text-slate-400">Selected period</span>} />
        <div className="mb-3 flex flex-wrap gap-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-sky-500" /> Effort (hrs)</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-500" /> Saved (hrs)</span>
        </div>
        <div className="space-y-4">
          {employees.map((item) => <button key={item.employee.id} onClick={() => setSelectedEmployee(selectedEmployee === item.employee.id ? "all" : item.employee.id)} className={`block w-full rounded-lg p-1 text-left transition ${selectedEmployee === item.employee.id ? "bg-violet-50 ring-1 ring-violet-200" : "hover:bg-slate-50"}`}>
            <div className="mb-1 flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2 text-[11px] font-bold text-slate-700"><i className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.employee.color }} /><span className="truncate">{item.employee.name}</span><span className="font-normal text-slate-400">({item.tickets} tickets)</span></span>
              <span className="shrink-0 font-mono text-[10px] text-slate-500">{fmtHours(item.effort)} effort · {fmtHours(item.savedMin / 60)} saved</span>
            </div>
            <div className="space-y-1.5"><Bar value={item.effort} max={maxEffort} color="bg-sky-500" /><Bar value={Math.max(0, item.savedMin / 60)} max={maxSaved} color="bg-emerald-500" /></div>
          </button>)}
        </div>
        <p className="mt-3 text-[10px] text-slate-400">Saved time may be negative when recorded QA effort exceeds the manual baseline. Negative values are retained in KPI totals and shown as zero-width bars for readability.</p>
      </Card>

      {/* Daily QA capacity and utilization */}
      <Card className="p-5">
        <Heading title="Daily QA Capacity & Utilization" subtitle="Per-owner saved capacity, recorded QA work, free capacity and utilization." action={<button onClick={() => go("capacity")} className="text-xs font-bold text-violet-600 hover:text-violet-800">Open capacity sheet →</button>} />
        <div className="mb-3 flex flex-wrap gap-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-violet-500" /> QA work</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-slate-200" /> Remaining capacity</span>
        </div>
        <div className="space-y-4">
          {employees.map((item) => <div key={item.employee.id} className="rounded-lg p-1">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700">{item.employee.name} <span className="font-normal text-slate-400">({item.tickets} tickets)</span></span>
              <span className="font-mono text-[10px] text-slate-500">{fmtHours(item.qaWork)} / {fmtHours(item.capacity)} · {fmtPct(item.utilization)}</span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full ${item.utilization !== null && item.utilization > 100 ? "bg-red-500" : "bg-violet-500"}`} style={{ width: `${item.capacity > 0 ? Math.min(100, item.qaWork / item.capacity * 100) : 0}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-slate-400"><span>Free: <b className={item.freeHrs < 0 ? "text-red-600" : "text-emerald-600"}>{fmtHours(item.freeHrs)}</b></span><span>Capacity: {fmtHours(item.capacity)}</span></div>
          </div>)}
        </div>
        <p className="mt-3 text-[10px] text-slate-400">Utilization is calculated from saved Daily QA Capacity records. Unsaved/default 8-hour capacity is not counted in historical totals.</p>
      </Card>

      {/* Employee dashboard */}
      <Card className="p-5">
        <Heading title="Employee dashboard" subtitle="Select an owner to isolate their KPIs, ticket trends and delivery metrics." />
        <label className="mb-4 block max-w-sm"><span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">Employee view</span>
          <select value={selectedEmployee} onChange={(e) => setSelectedEmployee(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs">
            <option value="all">All employees</option>{db.employees.filter((e) => owner === "all" || e.id === owner).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </label>
        {selectedEmployee !== "all" ? employees.filter((e) => e.employee.id === selectedEmployee).map((item) => <div key={item.employee.id} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-400">Tickets</p><p className="mt-1 text-xl font-extrabold">{item.tickets}</p></div>
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-400">QA effort</p><p className="mt-1 text-xl font-extrabold">{fmtHours(item.effort)}</p></div>
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-400">Time saved</p><p className="mt-1 text-xl font-extrabold text-emerald-600">{fmtHours(item.savedMin / 60)}</p></div>
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-400">Utilization</p><p className="mt-1 text-xl font-extrabold">{fmtPct(item.utilization)}</p></div>
        </div>) : <p className="text-xs text-slate-500">Showing combined team performance. Click an owner in the effort chart or choose a name above for an individual view.</p>}
      </Card>

      {/* Existing operational insights */}
      <div className="grid gap-3 xl:grid-cols-2">
        <Card className="p-5">
          <Heading title="Automation performance" subtitle="E2E usage, bot runtime and ticket quality" />
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-sky-50 p-3"><Bot className="mb-2 h-5 w-5 text-sky-600" /><p className="text-xl font-extrabold">{fmtNumber(total.e2e)}</p><p className="text-[10px] text-slate-500">Tickets using E2E</p></div>
            <div className="rounded-xl bg-violet-50 p-3"><Zap className="mb-2 h-5 w-5 text-violet-600" /><p className="text-xl font-extrabold">{fmtNumber(total.iterations)}</p><p className="text-[10px] text-slate-500">E2E iterations</p></div>
            <div className="rounded-xl bg-emerald-50 p-3"><Clock3 className="mb-2 h-5 w-5 text-emerald-600" /><p className="text-xl font-extrabold">{fmtHours(total.botRuntime)}</p><p className="text-[10px] text-slate-500">Bot runtime (not QA effort)</p></div>
            <div className="rounded-xl bg-amber-50 p-3"><ShieldCheck className="mb-2 h-5 w-5 text-amber-600" /><p className="text-xl font-extrabold">{passRate.toFixed(1)}%</p><p className="text-[10px] text-slate-500">Ticket pass rate</p></div>
          </div>
          <div className="mt-4 flex justify-between text-xs"><span className="font-semibold text-slate-600">E2E adoption</span><b className="text-sky-600">{adoption.toFixed(1)}%</b></div>
          <Bar value={adoption} max={100} color="bg-sky-500" />
        </Card>
        <Card className="p-5">
          <Heading title="Ticket pipeline" subtitle="Current final QA status for filtered tickets" action={<button onClick={() => go("pipeline")} className="text-xs font-bold text-violet-600">Open pipeline →</button>} />
          <div className="space-y-3">{["Ready for Dev", "Fail", "Blocked", "Pass"].map((status) => {
            const count = selectedLogs.filter((t) => t.finalQaStatus === status).length;
            return <div key={status}><div className="mb-1 flex justify-between text-xs"><span className="font-semibold text-slate-600">{status}</span><b>{count}</b></div><Bar value={count} max={Math.max(1, total.tickets)} color={statusColors[status]} /></div>;
          })}</div>
        </Card>
      </div>

      <Card className="p-5">
        <Heading title="Daily performance trend" subtitle="QA effort and ticket count by work date." />
        {trend.length ? <div className="space-y-3">{trend.map((d) => <div key={d.date} className="grid grid-cols-[78px_1fr_76px] items-center gap-3">
          <span className="text-[10px] font-semibold text-slate-500">{new Date(`${d.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
          <div className="space-y-1"><Bar value={d.effort} max={maxTrendEffort} color="bg-violet-500" /><Bar value={d.tickets} max={maxTrendTickets} color="bg-sky-400" /></div>
          <span className="text-right text-[10px] font-bold text-slate-600">{d.effort.toFixed(1)}h · {d.tickets} tkts</span>
        </div>)}</div> : <p className="text-xs text-slate-400">No ticket activity in this date range.</p>}
      </Card>

      <Card className="overflow-hidden">
        <div className="p-5 pb-3"><Heading title="Employee performance" subtitle="Tickets, effort, capacity, utilization, saved time and delivery status." /></div>
        <div className="overflow-x-auto"><table className="data min-w-[900px]"><thead><tr><th className="th">Employee</th><th className="th th-c">Tickets</th><th className="th th-c">QA effort</th><th className="th th-c">Saved</th><th className="th th-c">Capacity</th><th className="th th-c">Free time</th><th className="th th-c">Utilization</th><th className="th th-c">Pass / Fail</th></tr></thead>
          <tbody>{employees.map((item) => <tr key={item.employee.id}><td className="td"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: item.employee.color }}>{item.employee.initials || initials(item.employee.name)}</span><span className="text-xs font-bold">{item.employee.name}</span></div></td>
            <td className="td text-center font-bold">{item.tickets}</td><td className="td text-center font-mono">{fmtHours(item.effort)}</td><td className="td text-center font-mono font-bold text-emerald-600">{fmtHours(item.savedMin / 60)}</td><td className="td text-center font-mono">{fmtHours(item.capacity)}</td><td className={`td text-center font-mono ${item.freeHrs < 0 ? "text-red-600" : "text-emerald-600"}`}>{fmtHours(item.freeHrs)}</td><td className="td text-center">{fmtPct(item.utilization)}</td><td className="td text-center"><b className="text-emerald-600">{item.pass}</b><span className="mx-1 text-slate-300">/</span><b className="text-red-600">{item.fail}</b></td></tr>)}</tbody>
        </table></div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="p-4"><div className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">E2E bug findings</p><p className="mt-2 text-2xl font-extrabold">{fmtNumber(totalFindings)}</p><p className="mt-1 text-xs text-slate-500">Findings in selected period</p></div><Eye className="h-6 w-6 text-amber-600" /></div><button onClick={() => go("findings")} className="mt-4 text-xs font-bold text-violet-600">View findings →</button></Card>
        <Card className="p-4"><div className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">E2E missed bugs</p><p className="mt-2 text-2xl font-extrabold">{fmtNumber(totalMissed)}</p><p className="mt-1 text-xs text-slate-500">Missed bugs in selected period</p></div><AlertTriangle className="h-6 w-6 text-red-600" /></div><button onClick={() => go("missed")} className="mt-4 text-xs font-bold text-violet-600">View missed bugs →</button></Card>
      </div>

      <Card className="p-5">
        <Heading title="Team activity monitoring" subtitle="Activity based on ticket records and saved capacity logs." action={<span className="text-xs text-slate-400">{today}</span>} />
        <div className="mb-4 grid grid-cols-3 gap-2"><div className="rounded-xl bg-emerald-50 p-3"><p className="text-[10px] font-bold uppercase text-emerald-600">Active today</p><p className="mt-1 text-xl font-extrabold text-emerald-700">{visibleIdle.filter((p) => p.activeToday).length}</p></div><div className="rounded-xl bg-amber-50 p-3"><p className="text-[10px] font-bold uppercase text-amber-600">Missing today</p><p className="mt-1 text-xl font-extrabold text-amber-700">{visibleIdle.filter((p) => p.status === "missing-today").length}</p></div><div className="rounded-xl bg-red-50 p-3"><p className="text-[10px] font-bold uppercase text-red-600">Idle 3+ days</p><p className="mt-1 text-xl font-extrabold text-red-700">{visibleIdle.filter((p) => p.status === "idle-3d" || p.status === "idle-7d").length}</p></div></div>
        <div className="space-y-2">{visibleIdle.map((p) => <div key={p.employee.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"><span className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: p.employee.color }}>{p.employee.initials || initials(p.employee.name)}</span><div className="min-w-0 flex-1"><p className="text-xs font-bold">{p.employee.name}</p><p className="text-[10px] text-slate-400">{p.lastActivity ? `Last activity: ${p.lastActivity}` : "No activity recorded"}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${statusStyle[p.status]}`}>{p.label}</span></div>)}</div>
      </Card>

      <Card className="p-5">
        <Heading title="Quick access" subtitle="Open the existing management modules." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
          { title: "Daily Ticket Log", desc: "Manage ticket QA records", icon: ClipboardList, view: "tickets" },
          { title: "Ticket Pipeline", desc: "Track QA workflow stages", icon: Workflow, view: "pipeline" },
          { title: "Daily QA Capacity", desc: "Manage employee capacity", icon: CalendarDays, view: "capacity" },
          { title: "System & DB", desc: "Review system status", icon: Users, view: "system" },
        ].map((item) => <button key={item.view} onClick={() => go(item.view)} className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-violet-300 hover:bg-violet-50/30"><item.icon className="h-5 w-5 text-violet-600" /><p className="mt-3 text-xs font-extrabold">{item.title}</p><p className="mt-1 text-[10px] text-slate-400">{item.desc}</p><p className="mt-3 text-[10px] font-bold text-violet-600">Open module →</p></button>)}</div>
      </Card>
    </div>
  );
}
