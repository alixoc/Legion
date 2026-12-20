import { useMemo, useState } from "react";
import { Users, Clock, Briefcase, Gauge, CheckCircle2, Bell, BarChart3, Ticket, TrendingUp, CalendarRange, ArrowRight, Zap } from "lucide-react";
import {
  todayStr, shiftDate, shortDate, teamKpis, employeeBreakdown, dailyTrend, getIdlePeople, buildCapacityRows,
  type DB,
} from "../lib/db";

interface Props { db: DB; go: (v: string) => void; }

export default function Dashboard({ db, go }: Props) {
  const today = todayStr();
  const [start, setStart] = useState(shiftDate(today, -13));
  const [end, setEnd] = useState(today);

  const kpis = useMemo(() => teamKpis(db, start, end), [db, start, end]);
  const breakdown = useMemo(() => employeeBreakdown(db, start, end), [db, start, end]);
  const trend = useMemo(() => dailyTrend(db, start, end), [db, start, end]);

  const todayRows = useMemo(() => buildCapacityRows(db, today), [db, today]);
  const todayNet = todayRows.reduce((s, r) => s + r.netQaCapacityHours, 0);
  const todayWork = todayRows.reduce((s, r) => s + r.totalQaWorkHours, 0);
  const todayFreeMin = todayRows.reduce((s, r) => s + r.freeCapacityMinutes, 0);
  const over = todayRows.filter((r) => r.freeCapacityMinutes < 0);

  const idle = getIdlePeople(db, today);
  const idleCritical = idle.filter((i) => i.status === "idle-3d" || i.status === "idle-7d");
  const missingToday = idle.filter((i) => i.status === "missing-today");
  const activeCount = idle.filter((i) => i.activeToday).length;

  const maxEffort = Math.max(...breakdown.map((e) => e.effortHrs), 1);
  const maxTrend = Math.max(...trend.map((d) => d.effortHrs), 1);
  const maxTickets = Math.max(...trend.map((d) => d.tickets), 1);

  return (
    <div className="space-y-5">
      {/* Header + date range */}
      <div className="page-head">
        <div>
          <h2 className="page-title">Dashboard</h2>
          <p className="page-sub">Read-only • calculated from Daily Ticket Log + Daily QA Capacity</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl p-2 shadow-sm">
          <CalendarRange className="w-4 h-4 text-slate-400 ml-1" />
          <input type="date" value={start} max={today} onChange={(e) => e.target.value && setStart(e.target.value)} className="h-8 px-2 rounded-lg border border-slate-200 text-[13px] font-medium" />
          <span className="text-slate-400 text-xs">→</span>
          <input type="date" value={end} max={today} onChange={(e) => e.target.value && setEnd(e.target.value)} className="h-8 px-2 rounded-lg border border-slate-200 text-[13px] font-medium" />
          <button onClick={() => { setStart(shiftDate(today, -6)); setEnd(today); }} className="h-8 px-3 rounded-lg text-[12px] font-bold bg-slate-100 hover:bg-slate-200">7d</button>
          <button onClick={() => { setStart(shiftDate(today, -13)); setEnd(today); }} className="h-8 px-3 rounded-lg text-[12px] font-bold bg-slate-100 hover:bg-slate-200">14d</button>
          <button onClick={() => { setStart(shiftDate(today, -29)); setEnd(today); }} className="h-8 px-3 rounded-lg text-[12px] font-bold bg-slate-900 text-white">30d</button>
        </div>
      </div>

      {/* Idle alert */}
      {(idleCritical.length > 0 || missingToday.length > 0) ? (
        <div className="card overflow-hidden border-amber-200">
          <div className="bg-amber-50 px-5 py-3.5 flex flex-wrap items-center gap-3 border-b border-amber-100">
            <span className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0"><Bell className="w-4.5 h-4.5" /></span>
            <div className="flex-1 min-w-[200px]">
              <p className="text-sm font-bold text-amber-900">Daily log missing</p>
              <p className="text-xs text-amber-700">{activeCount} of {db.employees.length} active today • {missingToday.length} missing today • {idleCritical.length} idle 3+ days</p>
            </div>
            <div className="flex gap-2 text-[11px] font-bold">
              <span className="px-2.5 py-1.5 rounded-full bg-red-100 text-red-700 border border-red-200">{idleCritical.length} idle 3d+</span>
              <span className="px-2.5 py-1.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200">{missingToday.length} missing today</span>
              <span className="px-2.5 py-1.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">{activeCount} active</span>
            </div>
          </div>
          <div className="px-4 py-3 flex flex-wrap gap-1.5">
            {idle.map((info) => (
              <span key={info.employee.id} title={`${info.employee.name} — ${info.label}`} className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-1 rounded-full border ${info.activeToday ? "bg-emerald-50 text-emerald-700 border-emerald-200" : info.status === "missing-today" ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${info.activeToday ? "bg-emerald-500" : info.status === "missing-today" ? "bg-amber-500" : "bg-red-500"}`} />
                {info.employee.name.split(" ")[0]} {info.activeToday ? "✓" : `✗ ${info.daysSince ?? "?"}d`}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <p className="text-sm font-semibold text-emerald-800">All {db.employees.length} employees active today.</p>
        </div>
      )}

      {/* Today strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: Users, label: "Employees", value: String(db.employees.length), sub: `${activeCount} active today`, bg: "bg-violet-50 text-violet-600" },
          { icon: Clock, label: "Net capacity today", value: `${todayNet.toFixed(1)}h`, sub: "F = max(0, C−D−E/60)", bg: "bg-violet-50 text-violet-600" },
          { icon: Briefcase, label: "QA work today", value: `${todayWork.toFixed(1)}h`, sub: "Derived from ticket log", bg: "bg-sky-50 text-sky-600" },
          { icon: Gauge, label: "Free today", value: `${(todayFreeMin / 60).toFixed(1)}h`, sub: over.length ? `${over.length} over capacity` : "Within capacity", bg: todayFreeMin < 0 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600" },
        ].map((c) => (
          <div key={c.label} className="card p-4">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${c.bg}`}><c.icon className="w-4.5 h-4.5" /></div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-3">{c.label}</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{c.value}</p>
            <p className="text-xs text-slate-500">{c.sub}</p>
          </div>
        ))}
      </div>

      {/* Range KPIs — ticket log side */}
      <div className="bg-slate-950 rounded-2xl p-5 sm:p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2"><Ticket className="w-5 h-5 text-violet-400" /><h3 className="font-extrabold text-lg">Ticket log KPIs</h3></div>
          <span className="text-xs text-slate-400 font-mono">{shortDate(start)} → {shortDate(end)}</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { l: "Tickets logged", v: String(kpis.ticketsLogged), s: `${kpis.ticketsWithE2E} with E2E` },
            { l: "BOT runtime", v: `${kpis.botRuntimeHrs.toFixed(1)}h`, s: `${kpis.totalIterations} iterations` },
            { l: "E2E review effort", v: `${kpis.e2eReviewHrs.toFixed(1)}h`, s: "review min ÷ 60" },
            { l: "Manual validation", v: `${kpis.manualHrs.toFixed(1)}h`, s: "manual min ÷ 60" },
            { l: "Retest / regression", v: `${kpis.regressionHrs.toFixed(1)}h`, s: "regression min ÷ 60" },
            { l: "Total QA effort", v: `${kpis.totalQaEffortHrs.toFixed(1)}h`, s: "(rev+man+reg) ÷ 60" },
            { l: "Manual baseline", v: `${kpis.baselineHrs.toFixed(1)}h`, s: "baseline min ÷ 60" },
            { l: "Net hours saved", v: `${kpis.netSavedHrs > 0 ? "+" : ""}${kpis.netSavedHrs.toFixed(1)}h`, s: kpis.reductionPct === null ? "—" : `${kpis.reductionPct}% reduction` },
          ].map((c) => (
            <div key={c.l} className="bg-white/[0.06] border border-white/[0.08] rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{c.l}</p>
              <p className={`text-xl font-extrabold mt-1 font-mono ${c.l.includes("saved") && kpis.netSavedHrs < 0 ? "text-red-400" : c.l.includes("saved") ? "text-emerald-400" : "text-white"}`}>{c.v}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{c.s}</p>
            </div>
          ))}
        </div>

        {/* Capacity KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
          {[
            { l: "Net QA capacity", v: `${kpis.netCapacityHrs.toFixed(1)}h`, s: "Σ net capacity" },
            { l: "QA hours recorded", v: `${kpis.qaWorkHrs.toFixed(1)}h`, s: "sum of daily QA work" },
            { l: "Free capacity", v: `${kpis.freeCapacityHrs.toFixed(1)}h`, s: "free min ÷ 60" },
            { l: "Team utilization", v: kpis.utilizationPct === null ? "—" : `${kpis.utilizationPct}%`, s: "work ÷ capacity × 100" },
          ].map((c) => (
            <div key={c.l} className="bg-white/[0.06] border border-white/[0.08] rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{c.l}</p>
              <p className={`text-xl font-extrabold mt-1 font-mono ${c.l.includes("Free") && kpis.freeCapacityHrs < 0 ? "text-red-400" : "text-white"}`}>{c.v}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{c.s}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Charts: effort + tickets per employee */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-1"><div className="flex items-center gap-2"><BarChart3 className="w-4.5 h-4.5 text-violet-600" /><h3 className="font-bold text-slate-900 text-sm">QA effort hours per employee</h3></div><span className="text-xs text-slate-400">{shortDate(start)} → {shortDate(end)}</span></div>
          <p className="text-xs text-slate-400 mb-5">Total QA hours per employee in range</p>
          <div className="flex items-end gap-2 sm:gap-3 h-[180px] border-b border-slate-200 px-1">
            {breakdown.map((e) => {
              const h = Math.max(4, (e.effortHrs / maxEffort) * 100);
              const isIdle = idle.find((i) => i.employee.id === e.employee.id)?.status !== "active" && !idle.find((i) => i.employee.id === e.employee.id)?.activeToday;
              return (
                <div key={e.employee.id} className="flex-1 flex flex-col items-center justify-end h-full group min-w-0">
                  <span className="text-[10px] font-mono font-bold text-slate-700 mb-1 opacity-0 group-hover:opacity-100 transition">{e.effortHrs.toFixed(1)}h</span>
                  <div className={`w-full max-w-[44px] rounded-t-lg ${isIdle ? "opacity-40" : ""}`} style={{ height: `${h}%`, background: e.employee.color }} title={`${e.employee.name}: ${e.effortHrs.toFixed(1)}h • ${e.tickets} tickets`} />
                  <span className="text-[10px] font-bold text-slate-500 mt-2 truncate w-full text-center">{e.employee.name.split(" ")[0]}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-1"><div className="flex items-center gap-2"><TrendingUp className="w-4.5 h-4.5 text-violet-600" /><h3 className="font-bold text-slate-900 text-sm">Daily effort + tickets trend</h3></div><span className="text-xs text-slate-400">{trend.length} days</span></div>
          <p className="text-xs text-slate-400 mb-5">Indigo = effort hrs • Dark = tickets per day</p>
          <div className="flex items-end gap-1 h-[180px] border-b border-slate-200 px-1">
            {trend.map((d) => {
              const hE = Math.max(2, (d.effortHrs / maxTrend) * 100);
              const hT = Math.max(2, (d.tickets / maxTickets) * 100);
              const isToday = d.date === today;
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full group min-w-0">
                  <span className="text-[9px] font-mono font-bold text-slate-600 mb-0.5 opacity-0 group-hover:opacity-100 transition whitespace-nowrap">{d.effortHrs.toFixed(1)}h•{d.tickets}t</span>
                  <div className="flex items-end gap-[2px] w-full justify-center" style={{ height: "100%" }}>
                    <div className={`w-[44%] max-w-[14px] rounded-t ${isToday ? "bg-violet-600" : "bg-violet-400"}`} style={{ height: `${hE}%` }} title={`${d.date}: ${d.effortHrs.toFixed(1)}h`} />
                    <div className={`w-[44%] max-w-[14px] rounded-t ${isToday ? "bg-slate-900" : "bg-slate-600"}`} style={{ height: `${hT}%` }} title={`${d.date}: ${d.tickets} tickets`} />
                  </div>
                  <span className={`text-[8.5px] font-bold mt-1.5 ${isToday ? "text-violet-600" : "text-slate-400"}`}>{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Employee breakdown table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2"><Users className="w-4.5 h-4.5 text-violet-600" /><h3 className="font-bold text-slate-900 text-sm">Employee breakdown — {shortDate(start)} → {shortDate(end)}</h3></div>
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span className="flex items-center gap-1"><Zap className="w-3.5 h-3.5" /> ticket effort is separate from capacity J — not double counted</span>
          </div>
        </div>
        <div className="tbl-wrap">
          <table className="data min-w-[760px]">
            <thead><tr className="bg-slate-50 text-left"><th className="th px-4">QA Owner</th><th className="th">Tickets handled</th><th className="th">QA effort</th><th className="th">Capacity</th><th className="th">Free</th><th className="th">Utilization</th><th className="th">Net saved</th><th className="th">Status mix</th></tr></thead>
            <tbody>
              {breakdown.map((e) => (
                <tr key={e.employee.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                  <td className="td"><div className="flex items-center gap-2.5"><span className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0" style={{ background: e.employee.color }}>{e.employee.initials}</span><span className="font-semibold text-slate-900 text-[13px]">{e.employee.name}</span></div></td>
                  <td className="td font-mono text-[13px] font-bold text-slate-800">{e.tickets}</td>
                  <td className="td font-mono text-[13px] font-bold text-slate-900">{e.effortHrs.toFixed(1)}h</td>
                  <td className="td font-mono text-[13px] text-violet-600 font-semibold">{e.capacityHrs.toFixed(1)}h</td>
                  <td className={`px-3 py-3 font-mono text-[13px] font-bold ${e.freeHrs < 0 ? "text-red-600" : "text-emerald-600"}`}>{e.freeHrs > 0 ? "+" : ""}{e.freeHrs.toFixed(1)}h</td>
                  <td className="td"><div className="flex items-center gap-2"><div className="w-20 h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${e.utilizationPct !== null && e.utilizationPct > 100 ? "bg-red-500" : "bg-violet-500"}`} style={{ width: `${Math.min(100, e.utilizationPct ?? 0)}%` }} /></div><span className="font-mono text-[12px] font-bold text-slate-600">{e.utilizationPct === null ? "—" : `${e.utilizationPct}%`}</span></div></td>
                  <td className={`px-3 py-3 font-mono text-[13px] font-bold ${e.savedMin < 0 ? "text-red-600" : "text-emerald-600"}`}>{e.savedMin > 0 ? "+" : ""}{(e.savedMin / 60).toFixed(1)}h</td>
                  <td className="td font-mono text-[11px]"><span className="text-emerald-600 font-bold">{e.passed}✓</span> <span className="text-red-500 font-bold">{e.failed}✗</span> <span className="text-amber-600 font-bold">{e.blocked}⊘</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => go("tickets")} className="h-9 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 flex items-center gap-1.5"><ArrowRight className="w-4 h-4" /> Open Daily Ticket Log</button>
        <button onClick={() => go("capacity")} className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-sm font-semibold hover:bg-slate-50 flex items-center gap-1.5"><ArrowRight className="w-4 h-4" /> Open Daily QA Capacity</button>
      </div>
    </div>
  );
}
