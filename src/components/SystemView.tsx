import { Database, Server, ShieldCheck, Rocket, LockKeyhole, Cloud } from "lucide-react";

const TABLES = [
  ["employees", "8 Legion team members"],
  ["daily_ticket_logs", "One row per ticket verification cycle; calculated effort fields are database-generated"],
  ["daily_capacity", "One record per employee per day; capacity calculations are database-generated"],
  ["e2e_bug_findings", "Findings raised during E2E"],
  ["e2e_missed_bugs", "Bugs found manually by QA"],
];

export default function SystemView() {
  return (
    <div className="space-y-5">
      <div><h2 className="page-title">System & database</h2><p className="page-sub">Live Supabase database • Public dashboard • Password-protected editing</p></div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4"><Database className="w-4 h-4 text-violet-600" /><h3 className="font-bold text-sm text-slate-900">Database tables</h3></div>
          <div className="space-y-2">{TABLES.map(([table, description]) => <div key={table} className="flex flex-col sm:flex-row sm:justify-between gap-1 py-2 border-b border-slate-100 last:border-0"><span className="font-mono font-semibold text-slate-800 text-xs">{table}</span><span className="text-slate-500 text-xs sm:text-right sm:max-w-[65%]">{description}</span></div>)}</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4"><ShieldCheck className="w-4 h-4 text-emerald-600" /><h3 className="font-bold text-sm text-slate-900">Access and security</h3></div>
          <div className="space-y-3 text-sm text-slate-600">
            <div className="flex gap-3"><LockKeyhole className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /><p><b className="text-slate-800">Public read-only access.</b> Visitors can view dashboard data without signing in.</p></div>
            <div className="flex gap-3"><ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /><p><b className="text-slate-800">Protected writes.</b> Every create, update and delete request is checked by the Vercel API for a valid editor session.</p></div>
            <div className="flex gap-3"><Server className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /><p><b className="text-slate-800">Server-only database secret.</b> Supabase secret/service-role key is never sent to the browser. Row Level Security remains enabled.</p></div>
          </div>
        </div>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="card p-5"><Cloud className="w-5 h-5 text-violet-600" /><h3 className="font-bold text-slate-900 text-sm mt-2">Supabase</h3><p className="text-xs text-slate-500 mt-1 leading-relaxed">Postgres stores all five application tables. Public browser access is blocked by RLS; server APIs use the private key.</p></div>
        <div className="card p-5"><Server className="w-5 h-5 text-violet-600" /><h3 className="font-bold text-slate-900 text-sm mt-2">Vercel API</h3><p className="text-xs text-slate-500 mt-1 leading-relaxed">Reads are public. Writes require the shared editor password and a signed, HttpOnly session cookie.</p></div>
        <div className="card p-5"><Rocket className="w-5 h-5 text-violet-600" /><h3 className="font-bold text-slate-900 text-sm mt-2">Deployment</h3><p className="text-xs text-slate-500 mt-1 leading-relaxed">Build with npm run build and deploy the project root to Vercel. Configure the four server environment variables before publishing.</p></div>
      </div>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed"><b>Admin reminder:</b> Keep SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY), EDITOR_PASSWORD and EDITOR_SESSION_SECRET in Vercel Environment Variables only. Never add them to VITE_ variables or commit them to source control.</div>
    </div>
  );
}
