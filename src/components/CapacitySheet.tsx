
import { useMemo, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Save,
  CheckCircle2,
  AlertTriangle,
  Download,
  RotateCcw,
  Lock,
  Link2,
  CalendarDays,
} from "lucide-react";
import {
  buildCapacityRows,
  todayStr,
  shiftDate,
  prettyDate,
  isFuture,
  calcNetCapacity,
  calcTotalQaWork,
  calcFreeCapacityMin,
  calcUtilization,
  deriveQaFromTickets,
  type DB,
  type CapacityRow,
} from "../lib/db";

interface Props {
  db: DB;
  date: string;
  setDate: (d: string) => void;
  onSave: (rows: CapacityRow[]) => void;
}

interface EditRow {
  employeeId: string;
  availableHours: number;
  leaveHolidayHours: number;
  meetingsOtherMinutes: number;
  notes: string;
}

export default function CapacitySheet({
  db,
  date,
  setDate,
  onSave,
}: Props) {
  const today = todayStr();
  const future = isFuture(date);

  const built = useMemo(() => buildCapacityRows(db, date), [db, date]);

  const [edits, setEdits] = useState<Record<string, EditRow>>({});
  const [savedFlash, setSavedFlash] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [futureWarn, setFutureWarn] = useState(false);

  const [lastDate, setLastDate] = useState(date);

  if (date !== lastDate) {
    setLastDate(date);
    setEdits({});
    setDirty(false);
    setFutureWarn(false);
  }

  const rows = useMemo(
    () =>
      built.map((b) => {
        const e = edits[b.employeeId];

        if (!e) return b;

        const net = calcNetCapacity(
          e.availableHours,
          e.leaveHolidayHours,
          e.meetingsOtherMinutes
        );

        const work = calcTotalQaWork(
          b.e2eReviewMinutes,
          b.manualQaHours,
          b.regressionMinutes
        );

        return {
          ...b,
          availableHours: e.availableHours,
          leaveHolidayHours: e.leaveHolidayHours,
          meetingsOtherMinutes: e.meetingsOtherMinutes,
          notes: e.notes,
          netQaCapacityHours: net,
          totalQaWorkHours: work,
          freeCapacityMinutes: calcFreeCapacityMin(net, work),
          utilizationPercent: calcUtilization(work, net),
        };
      }),
    [built, edits]
  );

  const totals = useMemo(() => {
    const net = rows.reduce((s, r) => s + r.netQaCapacityHours, 0);
    const work = rows.reduce((s, r) => s + r.totalQaWorkHours, 0);
    const freeMin = rows.reduce((s, r) => s + r.freeCapacityMinutes, 0);
    const over = rows.filter((r) => r.freeCapacityMinutes < 0).length;
    const savedCount = rows.filter((r) => r.saved).length;

    return {
      net,
      work,
      freeMin,
      freeHrs: freeMin / 60,
      over,
      savedCount,
      util: net > 0 ? (work / net) * 100 : null,
    };
  }, [rows]);

  const setDateGuarded = (d: string) => {
    if (isFuture(d)) {
      setFutureWarn(true);
      setTimeout(() => setFutureWarn(false), 2500);
      return;
    }

    setDate(d);
  };

  const update = (
    employeeId: string,
    k: keyof EditRow,
    val: string
  ) => {
    const MAX: Record<string, number> = {
      availableHours: 24,
      leaveHolidayHours: 24,
      meetingsOtherMinutes: 1440,
    };

    const num =
      val === ""
        ? 0
        : Math.min(
            MAX[k] ?? 1440,
            Math.max(0, parseFloat(val) || 0)
          );

    const base = rows.find((r) => r.employeeId === employeeId)!;

    setEdits((prev) => ({
      ...prev,
      [employeeId]: {
        ...base,
        ...prev[employeeId],
        [k]: k === "notes" ? val : num,
      },
    }));

    setDirty(true);
  };

  const handleSave = () => {
    if (isFuture(date)) {
      setFutureWarn(true);
      return;
    }

    onSave(rows.map((r) => ({ ...r, saved: true })));

    setEdits({});
    setDirty(false);
    setSavedFlash(true);

    setTimeout(() => setSavedFlash(false), 2200);
  };

  const exportCSV = () => {
    const header =
      "Employee,Work date,Available hrs,Leave/holiday hrs,Meetings/other min,Net QA capacity hrs,E2E review min,Manual QA hrs,Regression min,Total QA work hrs,Free capacity min,Utilization %,Notes\n";

    const body = rows
      .map((r) => {
        const e = db.employees.find((x) => x.id === r.employeeId);

        return [
          e?.name,
          r.workDate,
          r.availableHours,
          r.leaveHolidayHours,
          r.meetingsOtherMinutes,
          r.netQaCapacityHours.toFixed(2),
          r.e2eReviewMinutes,
          r.manualQaHours.toFixed(2),
          r.regressionMinutes,
          r.totalQaWorkHours.toFixed(2),
          r.freeCapacityMinutes.toFixed(0),
          r.utilizationPercent ?? "",
          r.notes,
        ].join(",");
      })
      .join("\n");

    const blob = new Blob([header + body], {
      type: "text/csv",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = `legion-daily-capacity-${date}.csv`;
    a.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Page header + date bar */}
      <div className="page-head">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="page-title">Daily QA Capacity</h2>
            <span className="text-[10px] font-extrabold tracking-wider px-2 py-1 rounded-full bg-slate-900 text-white">
              CORE
            </span>
          </div>

          <p className="page-sub">
            Daily team capacity and QA workload by employee.
          </p>
        </div>

        <div className="card p-2 flex items-center gap-1.5">
          <button
            onClick={() => setDateGuarded(shiftDate(date, -1))}
            className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center transition"
            title="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative">
            <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) =>
                e.target.value && setDateGuarded(e.target.value)
              }
              className="h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-sm font-medium outline-none focus:ring-2 focus:ring-violet-500/30"
            />
          </div>

          <button
            onClick={() => setDateGuarded(shiftDate(date, 1))}
            disabled={isFuture(shiftDate(date, 1))}
            className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center transition disabled:opacity-30 disabled:cursor-not-allowed"
            title="Next day (future locked)"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => setDateGuarded(today)}
            className="h-9 px-3 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition"
          >
            Today
          </button>
        </div>
      </div>

      {/* Date status line */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <p className="font-bold text-slate-900 flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-violet-600" />
          {prettyDate(date)}

          {date === today && (
            <span className="text-[10px] font-extrabold text-violet-600 bg-violet-50 px-1.5 py-0.5 rounded">
              TODAY
            </span>
          )}
        </p>

        <p className="text-xs text-slate-500">
          {totals.savedCount > 0
            ? `${totals.savedCount}/${rows.length} saved in database`
            : "Not saved yet — defaults applied (8h available)"}

          {dirty && (
            <span className="text-amber-600 font-semibold">
              {" "}• Unsaved changes
            </span>
          )}
        </p>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => {
              setEdits({});
              setDirty(false);
            }}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium hover:bg-slate-50 flex items-center gap-1.5 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          <button
            onClick={exportCSV}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium hover:bg-slate-50 flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>

          <button
            onClick={handleSave}
            disabled={future}
            className={`h-9 px-4 rounded-lg text-sm font-bold flex items-center gap-1.5 transition disabled:opacity-40 ${
              savedFlash
                ? "bg-emerald-600 text-white"
                : "bg-violet-600 text-white hover:bg-violet-700"
            }`}
          >
            {savedFlash ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}

            {savedFlash ? "Saved!" : "Save daily log"}
          </button>
        </div>
      </div>

      {futureWarn && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-700">
          <Lock className="w-4.5 h-4.5" />
          Upcoming days are locked — you can fill today or any previous day,
          but not future dates.
        </div>
      )}

      {future && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-700">
          <Lock className="w-4.5 h-4.5" />
          This date is in the future — read-only. Navigate back to today or
          earlier.
        </div>
      )}

      {/* Summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: "Net QA capacity",
            value: `${totals.net.toFixed(1)}h`,
            sub: "Team time available for QA",
            color: "text-violet-600",
          },
          {
            label: "Total QA work",
            value: `${totals.work.toFixed(1)}h`,
            sub: "Recorded ticket workload",
            color: "text-sky-600",
          },
          {
            label: "Free capacity",
            value: `${totals.freeHrs.toFixed(1)}h`,
            sub:
              totals.freeMin < 0
                ? "Team over capacity"
                : "Team capacity remaining",
            color:
              totals.freeMin < 0
                ? "text-red-600"
                : "text-emerald-600",
          },
          {
            label: "Utilization",
            value:
              totals.util === null
                ? "—"
                : `${totals.util.toFixed(0)}%`,
            sub: `${totals.over} over-capacity`,
            color: totals.over
              ? "text-red-600"
              : "text-emerald-600",
          },
        ].map((c) => (
          <div key={c.label} className="card p-4">
            <p className="text-[11px] font-bold tracking-wider uppercase text-slate-400">
              {c.label}
            </p>
            <p className={`text-2xl font-extrabold mt-1 ${c.color}`}>
              {c.value}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {c.sub}
            </p>
          </div>
        ))}
      </div>

      {totals.over > 0 && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-2xl p-4">
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />

          <div>
            <p className="text-sm font-bold text-red-800">
              {totals.over} employee{totals.over > 1 ? "s" : ""} beyond net
              capacity
            </p>

            <p className="text-xs text-red-600 mt-0.5">
              QA work from the ticket log exceeds net capacity for the day.
            </p>
          </div>
        </div>
      )}

      {/* Sheet table */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 text-sm">
            Daily QA Capacity — {prettyDate(date)}
          </h3>

          <span className="text-xs text-slate-400 flex items-center gap-1">
            <Link2 className="w-3.5 h-3.5" />
            QA workload from ticket records
          </span>
        </div>

        <div className="tbl-wrap">
          <table className="data min-w-[1150px]">
            <thead>
              <tr>
                <th className="th">Date · QA Owner</th>
                <th className="th th-c">
                  Available
                  <div className="text-[9px] font-medium normal-case text-slate-400">
                    hrs
                  </div>
                </th>
                <th className="th th-c">
                  Leave / holiday
                  <div className="text-[9px] font-medium normal-case text-slate-400">
                    hrs
                  </div>
                </th>
                <th className="th th-c">
                  Meetings / other
                  <div className="text-[9px] font-medium normal-case text-slate-400">
                    min
                  </div>
                </th>
                <th className="th th-c bg-violet-50/70">
                  Net capacity
                  <div className="text-[9px] font-medium normal-case text-violet-400">
                    hrs
                  </div>
                </th>
                <th className="th th-c bg-sky-50/70">
                  E2E review
                  <div className="text-[9px] font-medium normal-case text-sky-400">
                    min
                  </div>
                </th>
                <th className="th th-c bg-sky-50/70">
                  Manual QA
                  <div className="text-[9px] font-medium normal-case text-sky-400">
                    hrs
                  </div>
                </th>
                <th className="th th-c bg-sky-50/70">
                  Regression
                  <div className="text-[9px] font-medium normal-case text-sky-400">
                    min
                  </div>
                </th>
                <th className="th th-c bg-violet-50/70">
                  Total QA work
                  <div className="text-[9px] font-medium normal-case text-violet-400">
                    hrs
                  </div>
                </th>
                <th className="th th-c bg-emerald-50/70">
                  Free capacity
                  <div className="text-[9px] font-medium normal-case text-emerald-500">
                    min
                  </div>
                </th>
                <th className="th th-c bg-violet-50/70">
                  Utilization
                  <div className="text-[9px] font-medium normal-case text-violet-400">
                    %
                  </div>
                </th>
                <th className="th">Notes</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((r) => {
                const e = db.employees.find(
                  (x) => x.id === r.employeeId
                )!;

                const over = r.freeCapacityMinutes < 0;

                return (
                  <tr
                    key={r.employeeId}
                    className={over ? "bg-red-50/60" : ""}
                  >
                    <td className="td">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0 relative"
                          style={{ background: e.color }}
                        >
                          {e.initials}

                          {r.saved && (
                            <span
                              className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white"
                              title="Saved"
                            />
                          )}
                        </span>

                        <div className="leading-tight">
                          <p className="font-semibold text-slate-900 text-[13px] whitespace-nowrap">
                            {e.name}
                          </p>

                          <p className="text-[11px] text-slate-400">
                            {prettyDate(r.workDate)} • {e.job_title}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="td text-center">
                      <input
                        type="number"
                        min={0}
                        max={24}
                        step={0.5}
                        value={r.availableHours}
                        disabled={future}
                        onChange={(ev) =>
                          update(
                            r.employeeId,
                            "availableHours",
                            ev.target.value
                          )
                        }
                        className="num"
                      />
                    </td>

                    <td className="td text-center">
                      <input
                        type="number"
                        min={0}
                        max={24}
                        step={0.5}
                        value={r.leaveHolidayHours}
                        disabled={future}
                        onChange={(ev) =>
                          update(
                            r.employeeId,
                            "leaveHolidayHours",
                            ev.target.value
                          )
                        }
                        className="num"
                      />
                    </td>

                    <td className="td text-center">
                      <input
                        type="number"
                        min={0}
                        max={1440}
                        step={5}
                        value={r.meetingsOtherMinutes}
                        disabled={future}
                        onChange={(ev) =>
                          update(
                            r.employeeId,
                            "meetingsOtherMinutes",
                            ev.target.value
                          )
                        }
                        className="num"
                      />
                    </td>

                    <td className="td text-center">
                      <span className="badge bg-violet-50 text-violet-700">
                        {r.netQaCapacityHours.toFixed(2)}h
                      </span>
                    </td>

                    <td className="td text-center bg-sky-50/40">
                      <span className="badge bg-sky-50 text-sky-700">
                        {r.e2eReviewMinutes}m
                      </span>
                      <span className="block text-[9px] text-slate-400 mt-0.5">
                        {deriveQaFromTickets(db, r.employeeId, date).ticketCount}{" "}
                        tkts
                      </span>
                    </td>

                    <td className="td text-center bg-sky-50/40">
                      <span className="badge bg-sky-50 text-sky-700">
                        {r.manualQaHours.toFixed(2)}h
                      </span>
                    </td>

                    <td className="td text-center bg-sky-50/40">
                      <span className="badge bg-sky-50 text-sky-700">
                        {r.regressionMinutes}m
                      </span>
                    </td>

                    <td className="td text-center">
                      <span className="badge bg-violet-50 text-violet-700 font-bold">
                        {r.totalQaWorkHours.toFixed(2)}h
                      </span>
                    </td>

                    <td className="td text-center">
                      <span
                        className={`badge font-bold ${
                          over
                            ? "bg-red-600 text-white"
                            : r.freeCapacityMinutes === 0
                            ? "bg-amber-100 text-amber-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {r.freeCapacityMinutes > 0 ? "+" : ""}
                        {r.freeCapacityMinutes.toFixed(0)}m
                      </span>
                    </td>

                    <td className="td text-center">
                      <span
                        className={`badge font-mono ${
                          r.utilizationPercent !== null &&
                          r.utilizationPercent > 100
                            ? "bg-red-100 text-red-700"
                            : "bg-violet-50 text-violet-700"
                        }`}
                      >
                        {r.utilizationPercent === null
                          ? "—"
                          : `${r.utilizationPercent}%`}
                      </span>
                    </td>

                    <td className="td min-w-[160px]">
                      <input
                        type="text"
                        value={r.notes}
                        disabled={future}
                        onChange={(ev) =>
                          update(r.employeeId, "notes", ev.target.value)
                        }
                        placeholder="—"
                        className="w-full h-8 px-2 rounded-lg border border-transparent hover:border-slate-200 focus:border-violet-400 text-[12px] outline-none bg-transparent disabled:opacity-50"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>

            <tfoot>
              <tr>
                <td className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                  Team total
                </td>

                <td className="px-2 py-3 text-center font-mono text-[13px] font-bold">
                  {rows
                    .reduce((s, r) => s + r.availableHours, 0)
                    .toFixed(1)}
                  h
                </td>

                <td className="px-2 py-3 text-center font-mono text-[13px] font-bold">
                  {rows
                    .reduce((s, r) => s + r.leaveHolidayHours, 0)
                    .toFixed(1)}
                  h
                </td>

                <td className="px-2 py-3 text-center font-mono text-[13px] font-bold">
                  {rows.reduce(
                    (s, r) => s + r.meetingsOtherMinutes,
                    0
                  )}
                  m
                </td>

                <td className="px-2 py-3 text-center font-mono text-[13px] font-bold text-violet-300">
                  {totals.net.toFixed(2)}h
                </td>

                <td className="px-2 py-3 text-center font-mono text-[13px] font-bold text-sky-300">
                  {rows.reduce(
                    (s, r) => s + r.e2eReviewMinutes,
                    0
                  )}
                  m
                </td>

                <td className="px-2 py-3 text-center font-mono text-[13px] font-bold text-sky-300">
                  {rows
                    .reduce((s, r) => s + r.manualQaHours, 0)
                    .toFixed(2)}
                  h
                </td>

                <td className="px-2 py-3 text-center font-mono text-[13px] font-bold text-sky-300">
                  {rows.reduce(
                    (s, r) => s + r.regressionMinutes,
                    0
                  )}
                  m
                </td>

                <td className="px-2 py-3 text-center font-mono text-[13px] font-bold text-violet-300">
                  {totals.work.toFixed(2)}h
                </td>

                <td
                  className={`px-2 py-3 text-center font-mono text-[13px] font-bold ${
                    totals.freeMin < 0
                      ? "text-red-400"
                      : "text-emerald-300"
                  }`}
                >
                  {totals.freeMin.toFixed(0)}m
                </td>

                <td className="px-2 py-3 text-center font-mono text-[13px] font-bold text-violet-300">
                  {totals.util === null
                    ? "—"
                    : `${totals.util.toFixed(0)}%`}
                </td>

                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
