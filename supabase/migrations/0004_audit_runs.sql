-- Append-only audit log and stored model runs.

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text,
  before_json jsonb,
  after_json jsonb,
  at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.model_runs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  kind text not null check (kind in ('risk', 'simulation')),
  params_json jsonb not null default '{}'::jsonb,
  results_json jsonb not null default '{}'::jsonb,
  seed integer,
  at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index audit_log_org_idx on public.audit_log (org_id, at);
create index model_runs_org_idx on public.model_runs (org_id, kind, at);
