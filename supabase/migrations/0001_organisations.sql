-- Organisations, memberships, and invites.
-- TODO(team): confirm onshore hosting (ADHICS) before any real pilot. Do not store identifiable patient data here.

-- Core SQL only, so the RLS test can run without the pgcrypto extension.
create or replace function public.gen_random_uuid()
returns uuid
language sql
volatile
as $$
  select (
    substr(md5(random()::text || clock_timestamp()::text), 1, 8) || '-' ||
    substr(md5(random()::text || clock_timestamp()::text), 1, 4) || '-' ||
    '4' || substr(md5(random()::text), 1, 3) || '-' ||
    '8' || substr(md5(random()::text), 1, 3) || '-' ||
    substr(md5(clock_timestamp()::text || random()::text), 1, 12)
  )::uuid;
$$;

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.memberships (
  org_id uuid not null references public.organisations (id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('admin', 'clinician', 'navigator')),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (org_id, user_id)
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'clinician', 'navigator')),
  token text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.org_limits (
  org_id uuid primary key references public.organisations (id) on delete cascade,
  drafts_per_day integer not null default 50 check (drafts_per_day >= 0),
  created_at timestamptz not null default now()
);

create index memberships_user_idx on public.memberships (user_id);
create index invites_org_idx on public.invites (org_id);

create or replace function public.is_member(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships
    where org_id = target and user_id = auth.uid() and deleted_at is null
  );
$$;

create or replace function public.has_role(target uuid, needed text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships
    where org_id = target and user_id = auth.uid() and role = needed and deleted_at is null
  );
$$;

create or replace function public.org_has_member(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships where org_id = target and deleted_at is null
  );
$$;

revoke all on function public.is_member(uuid) from public;
revoke all on function public.has_role(uuid, text) from public;
revoke all on function public.org_has_member(uuid) from public;
