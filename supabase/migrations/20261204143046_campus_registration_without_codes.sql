create table campus_private.registration_slots (
  login_email text primary key,
  kind text not null check(kind in ('student','operator','official')),
  campus_id text not null,
  reservation uuid not null unique,
  expires_at timestamptz not null
);
alter table campus_private.registration_slots enable row level security;

create table public.campus_registration_requests (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  kind text not null check(kind in ('student','operator','official')),
  campus_id text not null,
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references public.profiles(user_id) on delete set null
);
alter table public.campus_registration_requests enable row level security;
revoke all on public.campus_registration_requests from anon,authenticated;
grant select on public.campus_registration_requests to authenticated;
create policy registration_request_read on public.campus_registration_requests for select to authenticated
  using(user_id=(select auth.uid()) or (select campus_private.has_role('admin')));

create function public.reserve_campus_registration(kind text, identifier text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  normalized text:=lower(trim(identifier));
  alias text;
  booking uuid:=gen_random_uuid();
begin
  if kind is null or kind not in ('student','operator','official') or normalized is null
     or normalized !~ '^[a-z0-9][a-z0-9_-]{2,47}$' then return null; end if;
  alias:=(case when kind='student' then 'student-' else 'employee-' end)||normalized||'@campus-id.example.com';
  if exists(select 1 from auth.users where lower(email)=alias) then return null; end if;
  insert into campus_private.registration_slots as slots values(alias,kind,upper(normalized),booking,now()+interval '90 seconds')
  on conflict(login_email) do update
    set kind=excluded.kind,campus_id=excluded.campus_id,reservation=excluded.reservation,expires_at=excluded.expires_at
  where slots.expires_at<=now();
  if not found then return null; end if;
  return booking;
end $$;
create function public.release_campus_registration(booking uuid)
returns void language sql security definer set search_path='' as $$
 delete from campus_private.registration_slots where reservation=booking
$$;
revoke execute on function public.reserve_campus_registration(text,text),public.release_campus_registration(uuid) from public,anon,authenticated;
grant execute on function public.reserve_campus_registration(text,text),public.release_campus_registration(uuid) to service_role;

create or replace function campus_private.activate_enrollment()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  request_slot campus_private.registration_slots%rowtype;
  metadata jsonb;
begin
  if lower(coalesce(new.email,'')) not like '%@campus-id.example.com' then return new; end if;
  select raw_app_meta_data into metadata from auth.users where id=new.id;
  delete from campus_private.registration_slots
  where login_email=lower(new.email) and reservation::text=(metadata->>'campus_booking')
    and kind=(metadata->>'campus_kind') and expires_at>now()
  returning * into request_slot;
  if not found then raise exception 'Register using the Campus Presence portal'; end if;
  insert into public.campus_registration_requests(user_id,kind,campus_id)
    values(new.id,request_slot.kind,request_slot.campus_id);
  return new;
end $$;

create function campus_private.approve_registration(request_user uuid,target_official bigint,placement_access boolean)
returns void language plpgsql security definer set search_path='' as $$
declare request_data public.campus_registration_requests%rowtype;
begin
  if not campus_private.has_role('admin') then raise exception 'Administrator access required' using errcode='42501'; end if;
  select * into request_data from public.campus_registration_requests
    where user_id=request_user and approved_at is null for update;
  if not found then raise exception 'This request is no longer pending'; end if;
  if (request_data.kind='student') is distinct from (target_official is null)
     or (coalesce(placement_access,false) and request_data.kind<>'official') then
    raise exception 'Choose the appropriate faculty profile and placement permissions';
  end if;
  insert into public.user_roles(user_id,role) values(request_user,case request_data.kind
    when 'operator' then 'assistant' when 'official' then 'official' else 'student' end)
    on conflict do nothing;
  if request_data.kind='operator' then
    insert into public.assistant_assignments(user_id,official_id) values(request_user,target_official) on conflict do nothing;
  elsif request_data.kind='official' then
    insert into public.official_accounts(official_id,user_id) values(target_official,request_user);
    if placement_access then insert into public.user_roles values(request_user,'faculty') on conflict do nothing; end if;
  end if;
  update public.campus_registration_requests set approved_at=now(),approved_by=auth.uid()
    where user_id=request_user;
end $$;
create function public.approve_campus_registration(request_user uuid,target_official bigint,placement_access boolean)
returns void language sql security invoker set search_path='' as $$
 select campus_private.approve_registration(request_user,target_official,placement_access)
$$;
revoke execute on function public.approve_campus_registration(uuid,bigint,boolean),
  campus_private.approve_registration(uuid,bigint,boolean) from public,anon;
grant execute on function public.approve_campus_registration(uuid,bigint,boolean),
  campus_private.approve_registration(uuid,bigint,boolean) to authenticated;
revoke execute on function public.issue_campus_enrollment(text,text,text,bigint,boolean),
  campus_private.issue_enrollment(text,text,text,bigint,boolean) from authenticated;
revoke execute on function public.reserve_campus_enrollment(text,text,text),
  public.release_campus_enrollment(uuid) from service_role;
