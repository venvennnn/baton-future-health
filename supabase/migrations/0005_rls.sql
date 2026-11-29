-- Row-Level Security. Members read their organisation. Clinicians and navigators write
-- case work. Only admins change facilities, pathways, memberships, and limits.
-- audit_log and case_events are append-only.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated;
  end if;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.has_role(uuid, text) to authenticated;
grant execute on function public.org_has_member(uuid) to authenticated;

alter table public.organisations enable row level security;
alter table public.memberships enable row level security;
alter table public.invites enable row level security;
alter table public.org_limits enable row level security;
alter table public.patients enable row level security;
alter table public.cases enable row level security;
alter table public.case_events enable row level security;
alter table public.readiness_checks enable row level security;
alter table public.handovers enable row level security;
alter table public.drafts enable row level security;
alter table public.facilities enable row level security;
alter table public.pathways enable row level security;
alter table public.audit_log enable row level security;
alter table public.model_runs enable row level security;

alter table public.organisations force row level security;
alter table public.memberships force row level security;
alter table public.invites force row level security;
alter table public.org_limits force row level security;
alter table public.patients force row level security;
alter table public.cases force row level security;
alter table public.case_events force row level security;
alter table public.readiness_checks force row level security;
alter table public.handovers force row level security;
alter table public.drafts force row level security;
alter table public.facilities force row level security;
alter table public.pathways force row level security;
alter table public.audit_log force row level security;
alter table public.model_runs force row level security;

create policy organisations_select on public.organisations for select to authenticated
  using (deleted_at is null and (created_by = auth.uid() or public.is_member(id)));
create policy organisations_insert on public.organisations for insert to authenticated
  with check (created_by = auth.uid());
create policy organisations_update on public.organisations for update to authenticated
  using (public.has_role(id, 'admin')) with check (public.has_role(id, 'admin'));

create policy memberships_select on public.memberships for select to authenticated
  using (deleted_at is null and (user_id = auth.uid() or public.is_member(org_id)));
create policy memberships_insert on public.memberships for insert to authenticated
  with check (
    deleted_at is null and (
      (user_id = auth.uid() and role = 'admin' and not public.org_has_member(org_id))
      or public.has_role(org_id, 'admin')
    )
  );
create policy memberships_update on public.memberships for update to authenticated
  using (public.has_role(org_id, 'admin')) with check (public.has_role(org_id, 'admin'));

create policy invites_select on public.invites for select to authenticated
  using (deleted_at is null and public.is_member(org_id));
create policy invites_insert on public.invites for insert to authenticated
  with check (public.has_role(org_id, 'admin'));
create policy invites_update on public.invites for update to authenticated
  using (public.has_role(org_id, 'admin') or public.is_member(org_id))
  with check (public.has_role(org_id, 'admin') or public.is_member(org_id));

create policy limits_select on public.org_limits for select to authenticated
  using (public.is_member(org_id));
create policy limits_insert on public.org_limits for insert to authenticated
  with check (public.has_role(org_id, 'admin') or (not public.org_has_member(org_id)));
create policy limits_update on public.org_limits for update to authenticated
  using (public.has_role(org_id, 'admin')) with check (public.has_role(org_id, 'admin'));

create policy patients_select on public.patients for select to authenticated
  using (deleted_at is null and public.is_member(org_id));
create policy patients_write on public.patients for insert to authenticated
  with check (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')));
create policy patients_update on public.patients for update to authenticated
  using (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')))
  with check (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')));

create policy cases_select on public.cases for select to authenticated
  using (deleted_at is null and public.is_member(org_id));
create policy cases_insert on public.cases for insert to authenticated
  with check (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')));
create policy cases_update on public.cases for update to authenticated
  using (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')))
  with check (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')));

create policy events_select on public.case_events for select to authenticated
  using (public.is_member(org_id));
create policy events_insert on public.case_events for insert to authenticated
  with check (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')));

create policy checks_select on public.readiness_checks for select to authenticated
  using (deleted_at is null and public.is_member(org_id));
create policy checks_write on public.readiness_checks for all to authenticated
  using (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')))
  with check (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')));

create policy handovers_select on public.handovers for select to authenticated
  using (deleted_at is null and public.is_member(org_id));
create policy handovers_write on public.handovers for all to authenticated
  using (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')))
  with check (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')));

create policy drafts_select on public.drafts for select to authenticated
  using (deleted_at is null and public.is_member(org_id));
create policy drafts_write on public.drafts for all to authenticated
  using (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')))
  with check (public.is_member(org_id) and (public.has_role(org_id, 'clinician') or public.has_role(org_id, 'navigator') or public.has_role(org_id, 'admin')));

create policy facilities_select on public.facilities for select to authenticated
  using (deleted_at is null and public.is_member(org_id));
create policy facilities_write on public.facilities for all to authenticated
  using (public.has_role(org_id, 'admin')) with check (public.has_role(org_id, 'admin'));

create policy pathways_select on public.pathways for select to authenticated
  using (deleted_at is null and public.is_member(org_id));
create policy pathways_write on public.pathways for all to authenticated
  using (public.has_role(org_id, 'admin')) with check (public.has_role(org_id, 'admin'));

create policy audit_select on public.audit_log for select to authenticated
  using (public.is_member(org_id));
create policy audit_insert on public.audit_log for insert to authenticated
  with check (public.is_member(org_id) and actor = auth.uid());

create policy runs_select on public.model_runs for select to authenticated
  using (deleted_at is null and public.is_member(org_id));
create policy runs_insert on public.model_runs for insert to authenticated
  with check (public.is_member(org_id));

create or replace function public.accept_invite(invite_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  row public.invites;
  current_email text;
begin
  current_email := lower(coalesce(auth.jwt() ->> 'email', ''));
  select * into row from public.invites
  where token = invite_token and deleted_at is null and accepted_at is null and expires_at > now();
  if row.id is null then
    raise exception 'invite not found';
  end if;
  if lower(row.email) <> current_email then
    raise exception 'invite email does not match';
  end if;
  insert into public.memberships (org_id, user_id, role)
  values (row.org_id, auth.uid(), row.role)
  on conflict (org_id, user_id) do update set role = excluded.role, deleted_at = null;
  update public.invites set accepted_at = now() where id = row.id;
  return row.org_id;
end;
$$;

revoke all on function public.accept_invite(text) from public;
grant execute on function public.accept_invite(text) to authenticated;
