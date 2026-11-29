-- Facilities and per-organisation pathways (illness requirements).

create table public.facilities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  facility_key text not null,
  name text not null,
  daily_slots integer,
  queue integer,
  open_booking_age_days numeric,
  female_endoscopist boolean not null default false,
  kind text not null default 'endoscopy' check (kind in ('primary', 'endoscopy')),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, facility_key)
);

create table public.pathways (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  pathway_key text not null,
  name text not null,
  test text not null,
  rules_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, pathway_key)
);

create index facilities_org_idx on public.facilities (org_id);
create index pathways_org_idx on public.pathways (org_id);
