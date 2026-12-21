
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Search,
  Ticket,
  Clock3,
  CalendarDays,
  UserRound,
  Filter,
} from "lucide-react";
import { prettyDate, type DB, type TicketLog } from "../lib/db";

interface Props {
  db: DB;
  go: (view: string) => void;
}

type PipelineColumn = {
  id: string;
  title: string;
  description: string;
  accent: string;
  badge: string;
  matches: (ticket: TicketLog) => boolean;
};

const COLUMNS: PipelineColumn[] = [
  {
    id: "ready",
    title: "Ready for Dev",
    description: "QA issues ready for developer action",
    accent: "border-sky-300",
    badge: "bg-sky-100 text-sky-700",
    matches: (ticket) => ticket.finalQaStatus === "Ready for Dev",
  },
  {
    id: "progress",
    title: "In Progress",
    description: "Failed, blocked, or still being validated",
    accent: "border-amber-300",
    badge: "bg-amber-100 text-amber-700",
    matches: (ticket) =>
      ticket.finalQaStatus === "Fail" ||
      ticket.finalQaStatus === "Blocked" ||
      ticket.e2eResult === "In Progress" ||
      ticket.e2eResult === "Pending",
  },
  {
    id: "pass",
    title: "Pass",
    description: "QA verification completed successfully",
    accent: "border-emerald-300",
    badge: "bg-emerald-100 text-emerald-700",
    matches: (ticket) => ticket.finalQaStatus === "Pass",
  },
  {
    id: "unspecified",
    title: "Unspecified",
    description: "Records without a mapped pipeline status",
    accent: "border-slate-300",
    badge: "bg-slate-100 text-slate-700",
    matches: (ticket) =>
      !["Ready for Dev", "Pass", "Fail", "Blocked"].includes(ticket.finalQaStatus) &&
      !["In Progress", "Pending"].includes(ticket.e2eResult),
  },
];

function formatEffort(ticket: TicketLog) {
  return `${ticket.totalQaEffortHours.toFixed(2)}h`;
}

export default function TicketPipeline({ db, go }: Props) {
  const [search, setSearch] = useState("");
  const [owner, setOwner] = useState("");
  const [e2eFilter, setE2eFilter] = useState("");

  const filteredTickets = useMemo(() => {
    return db.ticketLogs.filter((ticket) => {
      const searchText = `${ticket.ticketId} ${ticket.ticketTitle}`.toLowerCase();

      if (search && !searchText.includes(search.toLowerCase())) return false;
      if (owner && ticket.employeeId !== owner) return false;
      if (e2eFilter && ticket.e2eUsed !== e2eFilter) return false;

      return true;
    });
  }, [db.ticketLogs, search, owner, e2eFilter]);

  const grouped = useMemo(() => {
    return COLUMNS.map((column) => ({
      ...column,
      tickets: filteredTickets
        .filter(column.matches)
        .sort((a, b) => b.workDate.localeCompare(a.workDate)),
    }));
  }, [filteredTickets]);

  const employeeName = (employeeId: string) =>
    db.employees.find((employee) => employee.id === employeeId)?.name ?? "Unassigned";

  const employeeColor = (employeeId: string) =>
    db.employees.find((employee) => employee.id === employeeId)?.color ?? "#94a3b8";

  const totalEffort = filteredTickets.reduce(
    (sum, ticket) => sum + ticket.totalQaEffortHours,
    0,
  );

  const totalSaved = filteredTickets.reduce(
    (sum, ticket) => sum + ticket.netTimeSavedMinutes,
    0,
  );

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="page-title">Ticket Pipeline</h2>
            <span className="text-[10px] font-extrabold tracking-wider px-2 py-1 rounded-full bg-violet-100 text-violet-700">
              LIVE FROM TICKET LOG
            </span>
          </div>
          <p className="page-sub">
            Track QA verification records by their current final QA status.
          </p>
        </div>

        <button
          onClick={() => go("tickets")}
          className="h-10 px-4 rounded-lg bg-violet-600 text-white text-sm font-bold hover:bg-violet-700 flex items-center gap-2"
        >
          <Ticket className="w-4 h-4" />
          Open Daily Ticket Log
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Tickets shown
          </p>
          <p className="text-2xl font-extrabold mt-1">{filteredTickets.length}</p>
          <p className="text-xs text-slate-500">Based on selected filters</p>
        </div>

        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total QA effort
          </p>
          <p className="text-2xl font-extrabold mt-1">{totalEffort.toFixed(1)}h</p>
          <p className="text-xs text-slate-500">Review + manual + regression</p>
        </div>

        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Net time saved
          </p>
          <p className={`text-2xl font-extrabold mt-1 ${totalSaved < 0 ? "text-red-600" : "text-emerald-600"}`}>
            {totalSaved > 0 ? "+" : ""}
            {(totalSaved / 60).toFixed(1)}h
          </p>
          <p className="text-xs text-slate-500">Compared with manual baseline</p>
        </div>

        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Ready for Dev
          </p>
          <p className="text-2xl font-extrabold mt-1">
            {filteredTickets.filter((ticket) => ticket.finalQaStatus === "Ready for Dev").length}
          </p>
          <p className="text-xs text-slate-500">Awaiting developer action</p>
        </div>
      </div>

      <div className="card p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[190px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search ticket ID or title..."
            className="h-10 w-full pl-9 pr-3 rounded-lg border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-violet-500/20"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
          >
            <option value="">All QA owners</option>
            {db.employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name}
              </option>
            ))}
          </select>
        </div>

        <select
          value={e2eFilter}
          onChange={(event) => setE2eFilter(event.target.value)}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
        >
          <option value="">All E2E values</option>
          <option value="Yes">E2E used</option>
          <option value="No">E2E not used</option>
          <option value="Not Required">Not required</option>
          <option value="E2E not Implemented Yet">Not implemented</option>
        </select>

        {(search || owner || e2eFilter) && (
          <button
            onClick={() => {
              setSearch("");
              setOwner("");
              setE2eFilter("");
            }}
            className="h-10 px-3 rounded-lg text-sm font-semibold text-slate-500 hover:bg-slate-100"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-3 items-start">
        {grouped.map((column) => (
          <section
            key={column.id}
            className={`card overflow-hidden border-t-4 ${column.accent}`}
          >
            <div className="p-4 border-b border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">
                    {column.title}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {column.description}
                  </p>
                </div>
                <span className={`min-w-8 h-8 px-2 rounded-lg flex items-center justify-center text-sm font-extrabold ${column.badge}`}>
                  {column.tickets.length}
                </span>
              </div>
            </div>

            <div className="p-3 space-y-3 min-h-[180px] bg-slate-50/50">
              {column.tickets.map((ticket) => (
                <article
                  key={ticket.id}
                  className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm hover:shadow-md transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs font-extrabold text-violet-700">
                      {ticket.ticketId || "No ticket ID"}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${column.badge}`}>
                      {ticket.finalQaStatus || "Unspecified"}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-800 mt-2 break-words">
                    {ticket.ticketTitle || "Untitled ticket"}
                  </h4>

                  <div className="mt-3 space-y-2 text-[11px] text-slate-500">
                    <div className="flex items-center gap-2">
                      <UserRound className="w-3.5 h-3.5 shrink-0" />
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white"
                        style={{ background: employeeColor(ticket.employeeId) }}
                      >
                        {employeeName(ticket.employeeId).slice(0, 1)}
                      </span>
                      <span className="font-semibold text-slate-700">
                        {employeeName(ticket.employeeId)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {prettyDate(ticket.workDate)}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-1 rounded-md bg-violet-50 text-violet-700 font-semibold">
                        E2E: {ticket.e2eUsed || "—"}
                      </span>
                      <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-700 font-semibold">
                        Effort: {formatEffort(ticket)}
                      </span>
                      <span className={`px-2 py-1 rounded-md font-semibold ${ticket.netTimeSavedMinutes < 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
                        Saved: {ticket.netTimeSavedMinutes > 0 ? "+" : ""}
                        {ticket.netTimeSavedMinutes.toFixed(0)}m
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1 text-slate-400">
                      <Clock3 className="w-3.5 h-3.5" />
                      {ticket.e2eReviewMinutes}m review ·{" "}
                      {ticket.manualValidationMinutes}m manual ·{" "}
                      {ticket.regressionMinutes}m regression
                    </div>
                  </div>
                </article>
              ))}

              {column.tickets.length === 0 && (
                <div className="py-10 text-center">
                  <Ticket className="w-6 h-6 mx-auto text-slate-300" />
                  <p className="text-xs font-semibold text-slate-400 mt-2">
                    No tickets in this stage
                  </p>
                </div>
              )}
            </div>
          </section>
        ))}
      </div>

      <p className="text-[11px] text-slate-400">
        Pipeline is a read-only view of Daily Ticket Log records. Edit ticket details
        and final QA status from the Daily Ticket Log.
      </p>
    </div>
  );
}
