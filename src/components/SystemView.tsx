
import { Database, Server, ShieldCheck, Rocket, LockKeyhole, Cloud } from "lucide-react";

const TABLES = [
  ["employees", "8 Legion team members"],
  ["daily_ticket_logs", "Daily ticket verification records"],
  ["daily_capacity", "Daily employee capacity records"],
  ["e2e_bug_findings", "E2E findings"],
  ["e2e_missed_bugs", "Manually identified QA bugs"],
];

export default function SystemView() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="page-title">System & Database</h2>
        <p className="page-sub">Legion LMS overview</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Database className="w-4 h-4 text-violet-600" />
            <h3 className="font-bold text-sm text-slate-900">
              Database Tables
            </h3>
          </div>

          <div className="space-y-2">
            {TABLES.map(([table, description]) => (
              <div
                key={table}
                className="flex flex-col sm:flex-row sm:justify-between gap-1 py-2 border-b border-slate-100 last:border-0"
              >
                <span className="font-mono font-semibold text-slate-800 text-xs">
                  {table}
                </span>
                <span className="text-slate-500 text-xs sm:text-right sm:max-w-[65%]">
                  {description}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-sm text-slate-900">
              Access & Security
            </h3>
          </div>

          <div className="space-y-3 text-sm text-slate-600">
            <div className="flex gap-3">
              <LockKeyhole className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p>
                <b className="text-slate-800">Public Access.</b>{" "}
                Dashboard information is available to visitors.
              </p>
            </div>

            <div className="flex gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p>
                <b className="text-slate-800">Protected Editing.</b>{" "}
                Only authorized editors can modify records.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div className="card p-5">
          <Cloud className="w-5 h-5 text-violet-600" />
          <h3 className="font-bold text-slate-900 text-sm mt-2">
            Supabase
          </h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Centralized application database.
          </p>
        </div>

        <div className="card p-5">
          <Server className="w-5 h-5 text-violet-600" />
          <h3 className="font-bold text-slate-900 text-sm mt-2">
            Vercel
          </h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Application hosting and API services.
          </p>
        </div>

        <div className="card p-5">
          <Rocket className="w-5 h-5 text-violet-600" />
          <h3 className="font-bold text-slate-900 text-sm mt-2">
            Deployment
          </h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Legion LMS application deployment.
          </p>
        </div>
      </div>
    </div>
  );
}
