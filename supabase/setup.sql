-- LEGION QA Management — Supabase database setup
-- Run this entire script in Supabase Dashboard -> SQL Editor -> New query.
-- Browser access is intentionally blocked by RLS. Use a server-side Vercel
-- API with SUPABASE_SECRET_KEY (or legacy service_role key) for data access.
-- NEVER put the secret/service_role key in VITE_ environment variables.

begin;

-- Team members
create table if not exists public.employees (
  id uuid primary key,
  name text not null,
  job_title text not null default 'SE',
  team_name text not null default 'Legion',
  employment_status text not null default 'active',
  color text not null,
  initials text not null,
  created_at timestamptz not null default now()
);

insert into public.employees
  (id, name, job_title, team_name, employment_status, color, initials)
values
  ('10000000-0000-4000-8000-000000000001', 'Ali Ahmed Awan', 'SE', 'Legion', 'active', '#6366f1', 'AA'),
  ('10000000-0000-4000-8000-000000000002', 'Zeeshan Zahoor', 'SE', 'Legion', 'active', '#0ea5e9', 'ZZ'),
  ('10000000-0000-4000-8000-000000000003', 'Abdullah Khan', 'SE', 'Legion', 'active', '#ec4899', 'AK'),
  ('10000000-0000-4000-8000-000000000004', 'Zarish', 'SE', 'Legion', 'active', '#f59e0b', 'Z'),
  ('10000000-0000-4000-8000-000000000005', 'Areej', 'SE', 'Legion', 'active', '#10b981', 'A'),
  ('10000000-0000-4000-8000-000000000006', 'Uzair', 'SE', 'Legion', 'active', '#8b5cf6', 'U'),
  ('10000000-0000-4000-8000-000000000007', 'Zeeshan Ali', 'SE', 'Legion', 'active', '#ef4444', 'ZA'),
  ('10000000-0000-4000-8000-000000000008', 'Naveed', 'SE', 'Legion', 'active', '#14b8a6', 'N')
on conflict (id) do update set
  name = excluded.name,
  job_title = excluded.job_title,
  team_name = excluded.team_name,
  employment_status = excluded.employment_status,
  color = excluded.color,
  initials = excluded.initials;

-- Daily Ticket Log: one row per ticket verification cycle.
create table if not exists public.daily_ticket_logs (
  id uuid primary key default gen_random_uuid(),
  work_date date not null,
  employee_id uuid not null references public.employees(id),
  ticket_id text not null,
  ticket_title text not null default '',
  e2e_run_link text not null default '',
  e2e_used text not null default 'Yes',
  e2e_iterations numeric not null default 0,
  e2e_result text not null default 'Completed',
  e2e_runtime_minutes numeric not null default 0,
  e2e_review_minutes numeric not null default 0,
  manual_validation_required text not null default 'Yes',
  manual_validation_minutes numeric not null default 0,
  regression_minutes numeric not null default 0,
  total_qa_effort_hours numeric generated always as (
    (coalesce(e2e_review_minutes, 0) +
     coalesce(manual_validation_minutes, 0) +
     coalesce(regression_minutes, 0)) / 60
  ) stored,
  manual_baseline_minutes numeric not null default 0,
  net_time_saved_minutes numeric generated always as (
    coalesce(manual_baseline_minutes, 0) -
    (coalesce(e2e_review_minutes, 0) +
     coalesce(manual_validation_minutes, 0) +
     coalesce(regression_minutes, 0))
  ) stored,
  effort_reduction_percent numeric generated always as (
    case
      when coalesce(manual_baseline_minutes, 0) = 0 then null
      else (
        (coalesce(manual_baseline_minutes, 0) -
         (coalesce(e2e_review_minutes, 0) +
          coalesce(manual_validation_minutes, 0) +
          coalesce(regression_minutes, 0)))
        / nullif(manual_baseline_minutes, 0)
      ) * 100
    end
  ) stored,
  coverage_notes text not null default '',
  gaps_outside_e2e text not null default '',
  defect_links text not null default '',
  final_qa_status text not null default 'Pass',
  smoke_bot_updated text not null default 'Yes',
  regression_bot_updated text not null default 'Yes',
  comments text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ticket_logs_date
  on public.daily_ticket_logs(work_date);
create index if not exists idx_ticket_logs_employee_date
  on public.daily_ticket_logs(employee_id, work_date);

-- Daily QA Capacity: one saved row per employee per date.
-- G/H/I are persisted snapshots derived by the app from the ticket log.
-- F/J/K/L are database-generated calculations.
create table if not exists public.daily_capacity (
  id uuid primary key default gen_random_uuid(),
  work_date date not null,
  employee_id uuid not null references public.employees(id),
  available_hours numeric not null default 8,
  leave_holiday_hours numeric not null default 0,
  meetings_other_minutes numeric not null default 0,
  net_qa_capacity_hours numeric generated always as (
    greatest(0, coalesce(available_hours, 8)
      - coalesce(leave_holiday_hours, 0)
      - coalesce(meetings_other_minutes, 0) / 60)
  ) stored,
  e2e_review_minutes numeric not null default 0,
  manual_qa_hours numeric not null default 0,
  regression_minutes numeric not null default 0,
  total_qa_work_hours numeric generated always as (
    coalesce(e2e_review_minutes, 0) / 60
      + coalesce(manual_qa_hours, 0)
      + coalesce(regression_minutes, 0) / 60
  ) stored,
  free_capacity_minutes numeric generated always as (
    (
      greatest(0, coalesce(available_hours, 8)
        - coalesce(leave_holiday_hours, 0)
        - coalesce(meetings_other_minutes, 0) / 60)
      - (coalesce(e2e_review_minutes, 0) / 60
        + coalesce(manual_qa_hours, 0)
        + coalesce(regression_minutes, 0) / 60)
    ) * 60
  ) stored,
  utilization_percent numeric generated always as (
    case
      when greatest(0, coalesce(available_hours, 8)
        - coalesce(leave_holiday_hours, 0)
        - coalesce(meetings_other_minutes, 0) / 60) = 0 then null
      else (
        (coalesce(e2e_review_minutes, 0) / 60
          + coalesce(manual_qa_hours, 0)
          + coalesce(regression_minutes, 0) / 60)
        / nullif(greatest(0, coalesce(available_hours, 8)
          - coalesce(leave_holiday_hours, 0)
          - coalesce(meetings_other_minutes, 0) / 60), 0)
      ) * 100
    end
  ) stored,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_capacity_employee_work_date_key unique (employee_id, work_date)
);

create index if not exists idx_capacity_date
  on public.daily_capacity(work_date);

-- E2E Bug Findings register
create table if not exists public.e2e_bug_findings (
  id uuid primary key default gen_random_uuid(),
  ticket_id text not null,
  product text not null default '',
  ticket_link text not null default '',
  employee_id uuid references public.employees(id),
  finding text not null default '',
  raised_as text not null default '',
  verdict text not null default '',
  is_real_issue text not null default 'Open',
  outcome text not null default '',
  finding_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bug_findings_date
  on public.e2e_bug_findings(finding_date);

-- E2E Missed Bugs register
create table if not exists public.e2e_missed_bugs (
  id uuid primary key default gen_random_uuid(),
  ticket_id text not null,
  product text not null default '',
  ticket_link text not null default '',
  employee_id uuid references public.employees(id),
  bug_description text not null default '',
  date_found date not null default current_date,
  e2e_catchability text not null default '',
  e2e_running_then text not null default '',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_missed_bugs_date
  on public.e2e_missed_bugs(date_found);

-- No anon/authenticated policies are created.
-- RLS is enabled so the public browser key cannot read or mutate QA records.
alter table public.employees enable row level security;
alter table public.daily_ticket_logs enable row level security;
alter table public.daily_capacity enable row level security;
alter table public.e2e_bug_findings enable row level security;
alter table public.e2e_missed_bugs enable row level security;

commit;

-- Verification: should return the five tables and eight employees.
select 'employees' as item, count(*)::text as total from public.employees
union all
select 'daily_ticket_logs', count(*)::text from public.daily_ticket_logs
union all
select 'daily_capacity', count(*)::text from public.daily_capacity
union all
select 'e2e_bug_findings', count(*)::text from public.e2e_bug_findings
union all
select 'e2e_missed_bugs', count(*)::text from public.e2e_missed_bugs;
