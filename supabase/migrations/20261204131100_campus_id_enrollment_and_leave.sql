alter table public.cabin_status_updates drop constraint cabin_status_updates_status_check;
alter table public.cabin_status_updates add constraint cabin_status_updates_status_check
  check(status in ('available','meeting','lunch','leave','unavailable','unconfirmed'));

create table campus_private.enrollments (
  login_email text primary key,
  account_kind text not null check (account_kind in ('student','operator','official')),
  campus_id text not null,
  account_name text not null,
  official_id bigint references public.officials(id) on delete cascade,
  placement_access boolean not null default false,
  code_hash bytea not null,
  issued_by uuid references public.profiles(user_id) on delete set null,
  expires_at timestamptz not null,
  reservation uuid unique,
  reserved_until timestamptz,
  claimed_at timestamptz,
  claimed_user uuid references public.profiles(user_id) on delete set null
);
alter table campus_private.enrollments enable row level security;

create function campus_private.issue_enrollment(kind text, campus_identifier text, display_name text, target_official bigint, placement_access boolean)
returns text language plpgsql security definer set search_path='' as $$
declare
  normalized text:=lower(trim(campus_identifier));
  email_alias text;
  activation text;
begin
  if not campus_private.has_role('admin') then raise exception 'Administrator access required' using errcode='42501'; end if;
  if kind is null or kind not in ('student','operator','official') or normalized is null
     or normalized !~ '^[a-z0-9][a-z0-9_-]{2,47}$'
     or display_name is null or length(trim(display_name)) not between 2 and 120
     or (kind='student') is distinct from (target_official is null)
     or (coalesce(placement_access,false) and kind<>'official') then
    raise exception 'Check the role, identifier, display name, and profile assignment';
  end if;
  if kind='official' and exists(select 1 from public.official_accounts where official_id=target_official) then
    raise exception 'That faculty profile already has a linked login';
  end if;
  email_alias := (case when kind='student' then 'student-' else 'employee-' end)||normalized||'@campus-id.example.com';
  activation := encode(extensions.gen_random_bytes(18),'hex');
  insert into campus_private.enrollments as e(login_email,account_kind,campus_id,account_name,official_id,placement_access,code_hash,issued_by,expires_at)
  values(email_alias,kind,upper(normalized),trim(display_name),target_official,coalesce(placement_access,false),extensions.digest(activation,'sha256'),auth.uid(),now()+interval '7 days')
  on conflict(login_email) do update set account_kind=excluded.account_kind,account_name=excluded.account_name,
    official_id=excluded.official_id,placement_access=excluded.placement_access,code_hash=excluded.code_hash,
    issued_by=excluded.issued_by,expires_at=excluded.expires_at,reservation=null,reserved_until=null
  where e.claimed_at is null and (e.reserved_until is null or e.reserved_until<now());
  if not found then raise exception 'This campus ID is already registered or registration is in progress'; end if;
  return activation;
end $$;

create function public.issue_campus_enrollment(kind text, campus_identifier text, display_name text, target_official bigint, placement_access boolean)
returns text language sql security invoker set search_path='' as $$
 select campus_private.issue_enrollment(kind,campus_identifier,display_name,target_official,placement_access)
$$;
revoke execute on function public.issue_campus_enrollment(text,text,text,bigint,boolean),
  campus_private.issue_enrollment(text,text,text,bigint,boolean) from public,anon;
grant execute on function public.issue_campus_enrollment(text,text,text,bigint,boolean),
  campus_private.issue_enrollment(text,text,text,bigint,boolean) to authenticated;

create function public.reserve_campus_enrollment(email_alias text, kind text, activation text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare booking uuid:=gen_random_uuid(); approved_name text;
begin
  if activation is null or activation !~ '^[a-f0-9]{36}$' then return null; end if;
  update campus_private.enrollments e
  set reservation=booking,reserved_until=now()+interval '90 seconds'
  where e.login_email=email_alias and e.account_kind=kind and e.claimed_at is null
    and e.expires_at>now() and (e.reserved_until is null or e.reserved_until<now())
    and e.code_hash=extensions.digest(activation,'sha256')
  returning e.account_name into approved_name;
  if not found then return null; end if;
  return jsonb_build_object('booking',booking,'name',approved_name);
end $$;

create function public.release_campus_enrollment(booking uuid)
returns void language sql security definer set search_path='' as $$
 update campus_private.enrollments
 set reservation=null,reserved_until=null
 where reservation=booking and claimed_at is null
$$;
revoke execute on function public.reserve_campus_enrollment(text,text,text),
 public.release_campus_enrollment(uuid) from public,anon,authenticated;
grant execute on function public.reserve_campus_enrollment(text,text,text),
 public.release_campus_enrollment(uuid) to service_role;

create function campus_private.activate_enrollment()
returns trigger language plpgsql security definer set search_path='' as $$
declare record_data campus_private.enrollments%rowtype;
begin
  if lower(coalesce(new.email,'')) not like '%@campus-id.example.com' then return new; end if;
  select * into record_data from campus_private.enrollments
  where login_email=lower(new.email)
    and reservation::text=new.raw_app_meta_data->>'campus_booking'
    and claimed_at is null and reserved_until>now() and expires_at>now()
  for update;
  if not found then raise exception 'An approved campus enrollment is required'; end if;

  insert into public.user_roles (user_id,role) values(new.id,case record_data.account_kind
    when 'operator' then 'assistant' when 'official' then 'official' else 'student' end);
  if record_data.account_kind='official' then
    insert into public.official_accounts(official_id,user_id) values(record_data.official_id,new.id);
    if record_data.placement_access then insert into public.user_roles values(new.id,'faculty'); end if;
  elsif record_data.account_kind='operator' then
    insert into public.assistant_assignments(user_id,official_id) values(new.id,record_data.official_id);
  end if;
  update campus_private.enrollments set claimed_at=now(),claimed_user=new.id,reservation=null,reserved_until=null
    where login_email=record_data.login_email;
  return new;
end $$;
revoke execute on function campus_private.activate_enrollment() from public,anon,authenticated;
-- This AFTER trigger runs after campus_auth_profile, which creates the referenced profile.
create trigger campus_enrollment_activate after insert on auth.users
  for each row execute function campus_private.activate_enrollment();

create function campus_private.protect_enrollment_alias()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.email is distinct from old.email and (
    lower(coalesce(new.email,'')) like '%@campus-id.example.com'
    or lower(coalesce(old.email,'')) like '%@campus-id.example.com'
  ) then raise exception 'Campus login IDs are managed by the campus administrator'; end if;
  return new;
end $$;
revoke execute on function campus_private.protect_enrollment_alias() from public,anon,authenticated;
create trigger campus_enrollment_alias before update of email on auth.users
  for each row execute function campus_private.protect_enrollment_alias();
