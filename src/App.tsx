
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  LayoutDashboard,
  ClipboardList,
  CalendarDays,
  Bug,
  EyeOff,
  Database,
  Shield,
  Menu,
  X,
  Workflow,
  LockKeyhole,
  UnlockKeyhole,
  LogOut,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import {
  seedDB,
  todayStr,
  isFuture,
  type DB,
  type CapacityRow,
} from "./lib/db";

import Dashboard from "./components/Dashboard";
import TicketLogView from "./components/TicketLogView";
import TicketPipeline from "./components/TicketPipeline";
import CapacitySheet from "./components/CapacitySheet";
import { FindingsView, MissedView } from "./components/BugsView";
import SystemView from "./components/SystemView";

type View =
  | "dashboard"
  | "tickets"
  | "pipeline"
  | "capacity"
  | "findings"
  | "missed"
  | "system";

type Collection = "ticketLogs" | "bugFindings" | "missedBugs";

const NAV: {
  id: View;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  {
    id: "tickets",
    label: "Daily Ticket Log",
    icon: ClipboardList,
    badge: "MAIN",
  },
  {
    id: "pipeline",
    label: "Ticket Pipeline",
    icon: Workflow,
    badge: "NEW",
  },
  {
    id: "capacity",
    label: "Daily QA Capacity",
    icon: CalendarDays,
    badge: "Core",
  },
  { id: "findings", label: "E2E Bug Findings", icon: Bug },
  { id: "missed", label: "E2E Missed Bugs", icon: EyeOff },
  { id: "system", label: "System & DB", icon: Database },
];

/**
 * Creates only the changed records to send to the Vercel API.
 * The API remains responsible for writing to Supabase.
 */
function makeChanges(previous: DB, next: DB) {
  const changes: Record<string, unknown> = {};

  const collections: Collection[] = [
    "ticketLogs",
    "bugFindings",
    "missedBugs",
  ];

  for (const key of collections) {
    const oldRows = previous[key] as Array<{ id: string }>;
    const newRows = next[key] as Array<{ id: string }>;

    const oldMap = new Map(oldRows.map((row) => [row.id, row]));
    const newMap = new Map(newRows.map((row) => [row.id, row]));

    const upsert = newRows.filter(
      (row) =>
        JSON.stringify(oldMap.get(row.id)) !== JSON.stringify(row),
    );

    const deleteIds = oldRows
      .filter((row) => !newMap.has(row.id))
      .map((row) => row.id);

    if (upsert.length || deleteIds.length) {
      changes[key] = { upsert, deleteIds };
    }
  }

  const capacityKey = (row: CapacityRow) =>
    `${row.employeeId}|${row.workDate}`;

  const oldCapacity = new Map(
    previous.capacity.map((row) => [capacityKey(row), row]),
  );

  const newCapacity = new Map(
    next.capacity.map((row) => [capacityKey(row), row]),
  );

  const capacityUpsert = next.capacity.filter(
    (row) =>
      JSON.stringify(oldCapacity.get(capacityKey(row))) !==
      JSON.stringify(row),
  );

  const capacityDeleteKeys = previous.capacity
    .filter((row) => !newCapacity.has(capacityKey(row)))
    .map((row) => ({
      employeeId: row.employeeId,
      workDate: row.workDate,
    }));

  if (capacityUpsert.length || capacityDeleteKeys.length) {
    changes.capacity = {
      upsert: capacityUpsert,
      deleteKeys: capacityDeleteKeys,
    };
  }

  return changes;
}

export default function App() {
  const [db, setDb] = useState<DB>(() => seedDB());

  const dbRef = useRef(db);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());

  const [view, setView] = useState<View>("tickets");
  const [date, setDate] = useState(todayStr());
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");

  const [editorUnlocked, setEditorUnlocked] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  // ------------------------------------------------------------
  // Initial database loading and editor-session restoration
  // ------------------------------------------------------------

  useEffect(() => {
    let active = true;

    Promise.all([
      fetch("/api/data", { cache: "no-store" }).then(async (response) => {
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(
            result.error || "Unable to load the database.",
          );
        }

        return response.json() as Promise<DB>;
      }),

      fetch("/api/editor-session", { cache: "no-store" })
        .then((response) => response.json())
        .catch(() => ({ authenticated: false })),
    ])
      .then(([data, session]) => {
        if (!active) return;

        const fallback = seedDB();

        const safeData: DB = {
          ...fallback,
          ...data,
          employees:
            data.employees?.length
              ? data.employees
              : fallback.employees,
        };

        dbRef.current = safeData;
        setDb(safeData);

        setEditorUnlocked(Boolean(session.authenticated));
        setLoadError("");
      })
      .catch((error: Error) => {
        if (active) {
          setLoadError(
            error.message || "Unable to connect to Supabase.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // ------------------------------------------------------------
  // Check editor session periodically
  // ------------------------------------------------------------

  useEffect(() => {
    if (!editorUnlocked) return;

    const checkSession = async () => {
      try {
        const response = await fetch("/api/editor-session", {
          cache: "no-store",
        });

        const session = await response.json();

        if (!session.authenticated) {
          setEditorUnlocked(false);

          const dataResponse = await fetch("/api/data", {
            cache: "no-store",
          });

          if (dataResponse.ok) {
            const publicData =
              (await dataResponse.json()) as DB;

            dbRef.current = publicData;
            setDb(publicData);
            setView("dashboard");
          }
        }
      } catch {
        // Server-side write authorization remains authoritative.
      }
    };

    const timer = window.setInterval(checkSession, 60_000);

    return () => window.clearInterval(timer);
  }, [editorUnlocked]);

  // ------------------------------------------------------------
  // Central database update and Supabase persistence
  // ------------------------------------------------------------

  const handleDbChange = useCallback(
    (next: DB) => {
      if (!editorUnlocked) return;

      const previous = dbRef.current;
      const changes = makeChanges(previous, next);

      dbRef.current = next;
      setDb(next);

      if (!Object.keys(changes).length) return;

      saveQueue.current = saveQueue.current
        .then(async () => {
          const response = await fetch("/api/data", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ changes }),
          });

          const result = await response.json().catch(() => ({}));

          if (!response.ok) {
            throw new Error(result.error || "Save failed.");
          }

          setSavedAt(
            new Date().toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          );

          setSaveError("");
        })
        .catch((error: Error) => {
          setSaveError(
            error.message || "Could not save changes.",
          );
        });
    },
    [editorUnlocked],
  );

  // ------------------------------------------------------------
  // Daily QA Capacity save
  // ------------------------------------------------------------

  const handleSaveCapacity = (rows: CapacityRow[]) => {
    if (isFuture(date) || !editorUnlocked) return;

    const rest = dbRef.current.capacity.filter(
      (row) => row.workDate !== date,
    );

    handleDbChange({
      ...dbRef.current,
      capacity: [...rest, ...rows],
    });
  };

  // ------------------------------------------------------------
  // Editor login
  // ------------------------------------------------------------

  const unlock = async (event: FormEvent) => {
    event.preventDefault();

    setLoginBusy(true);
    setLoginError("");

    try {
      const response = await fetch("/api/editor-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.error || "Unable to unlock editing.",
        );
      }

      const dataResponse = await fetch("/api/data", {
        cache: "no-store",
      });

      if (!dataResponse.ok) {
        throw new Error(
          "Password accepted, but full records could not be loaded. Please try again.",
        );
      }

      const fullData = (await dataResponse.json()) as DB;

      dbRef.current = fullData;
      setDb(fullData);

      setEditorUnlocked(true);
      setLoginOpen(false);
      setPassword("");
      setLoginError("");
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : "Login failed.",
      );
    } finally {
      setLoginBusy(false);
    }
  };

  // ------------------------------------------------------------
  // Lock editing and return to public dashboard
  // ------------------------------------------------------------

  const lock = async () => {
    setEditorUnlocked(false);

    const fallback = seedDB();

    dbRef.current = fallback;
    setDb(fallback);
    setView("dashboard");

    try {
      const logoutResponse = await fetch("/api/editor-logout", {
        method: "POST",
      });

      if (!logoutResponse.ok) return;

      const response = await fetch("/api/data", {
        cache: "no-store",
      });

      if (response.ok) {
        const publicData = (await response.json()) as DB;

        dbRef.current = publicData;
        setDb(publicData);
      }
    } catch {
      // The public dashboard will show its safe empty state.
    }
  };

  // ------------------------------------------------------------
  // Navigation
  // ------------------------------------------------------------

  const go = (nextView: string) => {
    if (!editorUnlocked && nextView !== "dashboard") {
      setLoginError(
        "Unlock editing to access the detailed QA registers and management screens.",
      );

      setLoginOpen(true);
      setSidebarOpen(false);
      return;
    }

    setView(nextView as View);
    setSidebarOpen(false);
  };

  // ------------------------------------------------------------
  // UI
  // ------------------------------------------------------------

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-slate-900 flex">
      {/* SIDEBAR */}

      <aside
        className={`fixed lg:static z-40 inset-y-0 left-0 w-[250px] shrink-0 bg-slate-950 text-white flex flex-col transition-transform lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-5 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-600 flex items-center justify-center font-display font-bold text-lg shadow-lg shadow-violet-600/30">
              L
            </div>

            <div className="leading-tight">
              <p className="font-display font-bold text-[17px] tracking-tight">
                LEGION
              </p>

              <p className="text-[11px] text-slate-400 font-medium tracking-wide">
                QA MANAGEMENT
              </p>
            </div>

            <button
              onClick={() => setSidebarOpen(false)}
              className="ml-auto lg:hidden w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-4 flex items-center gap-2 text-[11px] font-mono text-slate-400 bg-white/[0.04] border border-white/[0.06] rounded-lg px-2.5 py-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            hello.xlsx schema • Supabase • Vercel
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <p className="px-3 pt-2 pb-1.5 text-[10px] font-bold tracking-[0.14em] text-slate-500 uppercase">
            Workbook modules
          </p>

          {NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => go(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                view === item.id
                  ? "bg-violet-600 text-white shadow-lg shadow-violet-600/25"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <item.icon className="w-4.5 h-4.5 shrink-0" />

              <span className="flex-1 text-left">
                {item.label}
              </span>

              {item.badge && (
                <span
                  className={`text-[9px] font-extrabold tracking-wider px-1.5 py-0.5 rounded ${
                    view === item.id
                      ? "bg-white/20 text-white"
                      : "bg-violet-600/20 text-violet-300"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/[0.08]">
          <div className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-3">
            <div className="flex items-center gap-2 text-[11px] font-bold text-slate-300">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              Rules from Read Me
            </div>

            <ul className="text-[11px] text-slate-500 mt-1.5 leading-relaxed space-y-1">
              <li>• One row per ticket verification cycle</li>
              <li>• BOT runtime ≠ QA effort</li>
              <li>• Previous days OK — future days locked</li>
              <li>• Capacity derived from ticket log</li>
            </ul>
          </div>

          <p className="text-[10px] text-slate-600 mt-3 text-center font-mono">
            {db.employees.length} employees • N/P/Q & F/J/K/L auto
          </p>
        </div>
      </aside>

      {/* MOBILE SIDEBAR OVERLAY */}

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
        />
      )}

      {/* MAIN CONTENT */}

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* HEADER */}

        <header className="sticky top-0 z-20 min-h-14 bg-white/85 backdrop-blur border-b border-slate-200 flex flex-wrap items-center gap-3 px-4 lg:px-6 py-2">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center"
            aria-label="Open sidebar"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-400 font-medium hidden sm:inline">
              Legion
            </span>

            <span className="text-slate-300 hidden sm:inline">
              /
            </span>

            <span className="font-bold text-slate-900">
              {NAV.find((item) => item.id === view)?.label}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            {savedAt && (
              <span className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Saved {savedAt}
              </span>
            )}

            <div className="hidden md:flex -space-x-2">
              {db.employees.slice(0, 5).map((employee) => (
                <span
                  key={employee.id}
                  title={employee.name}
                  className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-[9px] font-bold text-white"
                  style={{ background: employee.color }}
                >
                  {employee.initials}
                </span>
              ))}

              {db.employees.length > 5 && (
                <span className="w-7 h-7 rounded-full border-2 border-white bg-slate-900 text-white flex items-center justify-center text-[9px] font-bold">
                  +{db.employees.length - 5}
                </span>
              )}
            </div>

            <span className="text-xs font-mono text-slate-400 hidden sm:inline">
              {date}
            </span>

            {editorUnlocked ? (
              <button
                onClick={lock}
                className="h-9 px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-2"
              >
                <UnlockKeyhole className="w-3.5 h-3.5" />
                Editing unlocked
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={() => {
                  setLoginOpen(true);
                  setLoginError("");
                }}
                className="h-9 px-3 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center gap-2 hover:bg-slate-700"
              >
                <LockKeyhole className="w-3.5 h-3.5" />
                Unlock editing
              </button>
            )}
          </div>
        </header>

        {/* DATABASE STATUS */}

        {loading && (
          <div className="mx-4 mt-4 lg:mx-6 rounded-xl bg-blue-50 border border-blue-100 px-4 py-3 text-sm text-blue-800 flex items-center gap-2">
            <LoaderCircle className="w-4 h-4 animate-spin" />
            Connecting to the LEGION database…
          </div>
        )}

        {loadError && (
          <div className="mx-4 mt-4 lg:mx-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              <b>Database connection failed.</b> {loadError}
              {" "}The dashboard is showing an empty fallback and is not saving data.
            </span>
          </div>
        )}

        {saveError && (
          <div className="mx-4 mt-4 lg:mx-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              <b>Save failed.</b> {saveError}
            </span>
          </div>
        )}

        {!editorUnlocked && !loading && !loadError && (
          <div className="mx-4 mt-4 lg:mx-6 rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2">
            <LockKeyhole className="w-4 h-4 shrink-0" />
            Public dashboard — detailed QA registers are private.
            Unlock to access management screens and make changes.
          </div>
        )}

        {savedAt && !saveError && (
          <div className="sr-only" role="status">
            <CheckCircle2 /> Changes saved
          </div>
        )}

        {/* MODULES */}

        <main className="flex-1 p-4 lg:p-6 max-w-[1400px] w-full mx-auto">
          {view === "dashboard" && (
            <Dashboard db={db} go={go} />
          )}

          {view === "tickets" && (
            <div
              className={!editorUnlocked ? "pointer-events-none" : ""}
              aria-readonly={!editorUnlocked}
            >
              <TicketLogView
                db={db}
                onChange={handleDbChange}
              />
            </div>
          )}

          {view === "pipeline" && (
            <TicketPipeline
              db={db}
              go={go}
            />
          )}

          {view === "capacity" && (
            <div
              className={!editorUnlocked ? "pointer-events-none" : ""}
              aria-readonly={!editorUnlocked}
            >
              <CapacitySheet
                db={db}
                date={date}
                setDate={setDate}
                onSave={handleSaveCapacity}
              />
            </div>
          )}

          {view === "findings" && (
            <div
              className={!editorUnlocked ? "pointer-events-none" : ""}
              aria-readonly={!editorUnlocked}
            >
              <FindingsView
                db={db}
                onChange={handleDbChange}
              />
            </div>
          )}

          {view === "missed" && (
            <div
              className={!editorUnlocked ? "pointer-events-none" : ""}
              aria-readonly={!editorUnlocked}
            >
              <MissedView
                db={db}
                onChange={handleDbChange}
              />
            </div>
          )}

          {view === "system" && (
            <SystemView />
          )}
        </main>

        {/* FOOTER */}

        <footer className="border-t border-slate-200 bg-white px-4 lg:px-6 py-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-mono text-slate-400">
          <span>legion-task-management</span>

          <span>
            Daily Ticket Log → Ticket Pipeline → Daily QA Capacity → Dashboard
          </span>

          <span className="ml-auto">
            HTML + CSS + JS • Node API • Supabase Postgres • Vercel
          </span>
        </footer>
      </div>

      {/* EDITOR LOGIN MODAL */}

      {loginOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setLoginOpen(false);
            }
          }}
        >
          <form
            onSubmit={unlock}
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 space-y-4"
          >
            <div className="w-11 h-11 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
              <LockKeyhole className="w-5 h-5" />
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Unlock editing
              </h2>

              <p className="text-sm text-slate-500 mt-1">
                Enter the shared LEGION editor password to add,
                update or delete records.
              </p>
            </div>

            <label className="block text-xs font-bold text-slate-600">
              Editor password

              <input
                autoFocus
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 w-full h-11 px-3 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                required
              />
            </label>

            {loginError && (
              <p className="text-sm text-red-600">
                {loginError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setLoginOpen(false);
                  setPassword("");
                }}
                className="flex-1 h-10 rounded-lg border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={loginBusy || !password}
                className="flex-1 h-10 rounded-lg bg-violet-600 text-white text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loginBusy && (
                  <LoaderCircle className="w-4 h-4 animate-spin" />
                )}
                Unlock
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
