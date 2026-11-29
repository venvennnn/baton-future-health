-- Patients, cases, events, readiness, handovers, and drafts.
-- Profile fields match the app: age band, sex, language, coverage, preferences. No name is required.
-- TODO(team): confirm onshore hosting (ADHICS) before any real pilot.

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  display_alias text not null check (char_length(display_alias) between 1 and 80),
  age_band text,
  sex text check (sex in ('F', 'M')),
  language text check (language in ('ar', 'en')),
  coverage_tier text,
  female_team boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.cases (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  patient_id uuid not null references public.patients (id) on delete cascade,
  external_id text not null,
  pathway_id text not null default 'colorectal',
  stage text not null check (stage in ('result_issued', 'teach_back', 'referral', 'booking', 'pathology', 'closed')),
  owner_user_id uuid,
  due_at timestamptz,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  closure_reason text,
  fit_ug_g numeric,
  priority text not null default 'routine' check (priority in ('routine', 'urgent', 'tier3')),
  origin_facility_id text,
  endoscopy_facility_id text,
  handover_status text not null default 'not_sent',
  next_action text not null default '',
  female_team_requested boolean not null default false,
  eligible_facility_ids text[] not null default '{}',
  procedure_attended boolean not null default false,
  report_received boolean not null default false,
  disposition_recorded boolean not null default false,
  closed boolean not null default false,
  physician text not null default '',
  owner_team text not null default '',
  owner_name text not null default '',
  navigator text,
  result_on date,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, external_id)
);

create table public.case_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  case_id uuid not null references public.cases (id) on delete cascade,
  kind text not null,
  label text not null,
  detail text not null default '',
  actor text not null,
  facility_id text,
  at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.readiness_checks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  case_id uuid not null references public.cases (id) on delete cascade,
  check_key text not null,
  status text not null default 'pending' check (status in ('pending', 'met', 'waived')),
  evidence_note text not null default '',
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (case_id, check_key)
);

create table public.handovers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  case_id uuid not null references public.cases (id) on delete cascade,
  to_facility_id text not null,
  sbar_json jsonb not null default '{}'::jsonb,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.drafts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  case_id uuid not null references public.cases (id) on delete cascade,
  kind text not null check (kind in ('teach_back', 'sbar')),
  language text not null check (language in ('ar', 'en')),
  body text not null,
  source text not null check (source in ('model', 'template')),
  model_name text,
  guardrail_result_json jsonb not null default '{}'::jsonb,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index patients_org_idx on public.patients (org_id);
create index cases_org_idx on public.cases (org_id);
create index case_events_org_idx on public.case_events (org_id);
create index case_events_case_idx on public.case_events (case_id);
create index readiness_org_idx on public.readiness_checks (org_id);
create index handovers_org_idx on public.handovers (org_id);
create index drafts_org_idx on public.drafts (org_id, created_at);
