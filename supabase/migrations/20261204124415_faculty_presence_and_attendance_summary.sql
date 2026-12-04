alter table public.officials
  add column source_key text unique,
  add column source_url text,
  add column qualification text,
  add column experience text,
  add column photo_url text,
  add column profile_url text,
  add column research_url text,
  add column website_url text,
  add column linkedin_url text;

alter table public.user_roles drop constraint user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check
  check (role in ('student','faculty','assistant','admin','official'));

create table public.official_accounts (
  official_id bigint primary key references public.officials(id) on delete cascade,
  user_id uuid not null unique references public.profiles(user_id) on delete cascade
);
alter table public.official_accounts enable row level security;
revoke all on public.official_accounts from anon, authenticated;
grant select, insert, update, delete on public.official_accounts to authenticated;
create policy own_official_account on public.official_accounts for select to authenticated
  using(user_id=(select auth.uid()));
create policy manage_official_accounts on public.official_accounts for all to authenticated
  using((select campus_private.has_role('admin')))
  with check((select campus_private.has_role('admin')));

alter table public.cabin_status_updates drop constraint cabin_status_updates_status_check;
alter table public.cabin_status_updates add constraint cabin_status_updates_status_check
  check(status in ('available','meeting','lunch','unavailable','unconfirmed'));

drop policy cabin_write on public.cabin_status_updates;
create policy cabin_write on public.cabin_status_updates for insert to authenticated with check (
  actor = (select auth.uid()) and (
    ((select campus_private.has_role('assistant')) and exists (
      select 1 from public.assistant_assignments a
      where a.official_id = cabin_status_updates.official_id and a.user_id = (select auth.uid())
    )) or
    ((select campus_private.has_role('official') or campus_private.has_role('faculty')) and exists (
      select 1 from public.official_accounts a
      where a.official_id = cabin_status_updates.official_id and a.user_id = (select auth.uid())
    ))
  )
);

create function public.placement_attendance_summary() returns table (
  program_id bigint, title text, session_id bigint, day date, label text,
  total bigint, present bigint, absent bigint, unmarked bigint
)
language sql stable security invoker set search_path='' as $$
  select p.id,p.title,s.id,s.day,s.label,count(r.id),
    count(*) filter(where a.status='present'),
    count(*) filter(where a.status='absent'),
    count(r.id) filter(where a.status is null or a.status='unmarked')
  from public.placement_sessions s
  join public.placement_programs p on p.id=s.program_id
  left join public.session_roster r on r.session_id=s.id
  left join public.attendance_records a on a.seat_id=r.id
  group by p.id,p.title,s.id,s.day,s.label
  order by s.day desc,s.id desc
$$;
revoke execute on function public.placement_attendance_summary() from public, anon;
grant execute on function public.placement_attendance_summary() to authenticated;
