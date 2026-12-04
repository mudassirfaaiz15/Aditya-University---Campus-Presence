alter table public.campus_registration_requests
  add column requested_official_id bigint references public.officials(id) on delete set null;

create function campus_private.request_official_profile(target_official bigint)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not campus_private.has_role('official') then
    raise exception 'Official access required' using errcode='42501';
  end if;
  if exists (select 1 from public.official_accounts where user_id=auth.uid()) then
    raise exception 'Your account already has a faculty profile';
  end if;
  update public.campus_registration_requests
  set requested_official_id=target_official
  where user_id=auth.uid() and kind='official' and approved_at is null;
  if not found then
    raise exception 'Ask an administrator to link this account';
  end if;
end $$;
create function public.request_official_profile(target_official bigint)
returns void language sql security invoker set search_path='' as $$
  select campus_private.request_official_profile(target_official)
$$;
revoke execute on function public.request_official_profile(bigint),
  campus_private.request_official_profile(bigint) from public,anon;
grant execute on function public.request_official_profile(bigint),
  campus_private.request_official_profile(bigint) to authenticated;

create function campus_private.next_cabin_reset(confirmed timestamptz)
returns timestamptz language plpgsql immutable strict set search_path='' as $$
declare
  campus_time timestamp:=confirmed at time zone 'Asia/Kolkata';
  cutoff timestamp:=campus_time::date + time '17:00';
begin
  if campus_time>=cutoff then cutoff:=cutoff+interval '1 day'; end if;
  if extract(isodow from cutoff)=7 then cutoff:=cutoff+interval '1 day'; end if;
  return cutoff at time zone 'Asia/Kolkata';
end $$;
revoke execute on function campus_private.next_cabin_reset(timestamptz) from public,anon,authenticated;

create index cabin_updates_latest_confirmation
  on public.cabin_status_updates(official_id,confirmed_at desc,id desc);

create or replace function campus_private.stamp_cabin()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  current_status text;
  current_expiry timestamptz;
begin
  if not (
    (campus_private.has_role('assistant') and exists (
      select 1 from public.assistant_assignments where official_id=new.official_id and user_id=auth.uid()
    )) or
    ((campus_private.has_role('official') or campus_private.has_role('faculty')) and exists (
      select 1 from public.official_accounts where official_id=new.official_id and user_id=auth.uid()
    ))
  ) then raise exception 'This faculty profile is not assigned to your account' using errcode='42501'; end if;

  perform pg_advisory_xact_lock(-new.official_id);
  new.actor:=auth.uid();
  new.confirmed_at:=clock_timestamp();
  new.expires_at:=campus_private.next_cabin_reset(new.confirmed_at);
  select status, expires_at into current_status,current_expiry
  from public.cabin_status_updates where official_id=new.official_id
  order by confirmed_at desc,id desc limit 1;
  if new.status<>'unconfirmed' and current_status<>'unconfirmed' and current_expiry>new.confirmed_at then
    raise exception 'Clear the current status before choosing a new one' using errcode='23514';
  end if;
  if new.status='unconfirmed' then new.note:=null; new.expected_return:=null; end if;
  return new;
end $$;
revoke execute on function campus_private.stamp_cabin() from public,anon,authenticated;

update public.cabin_status_updates
set expires_at=least(expires_at,campus_private.next_cabin_reset(confirmed_at))
where expires_at>now() and expires_at>campus_private.next_cabin_reset(confirmed_at);

create or replace function campus_private.directory()
returns table(id bigint,name text,designation text,department text,cabin text,status text,confirmed_at timestamptz,expires_at timestamptz,expected_return timestamptz,note text)
language sql stable security definer set search_path='' as $$
  select o.id,o.name,o.designation,d.name,o.cabin,
    case when u.expires_at>now() then u.status else 'unconfirmed' end,
    u.confirmed_at,u.expires_at,
    case when u.expires_at>now() and u.status<>'unconfirmed' then u.expected_return end,
    case when u.expires_at>now() and u.status<>'unconfirmed' then u.note end
  from public.officials o join public.departments d on d.id=o.department_id
  left join lateral (
    select * from public.cabin_status_updates c where c.official_id=o.id
    order by c.confirmed_at desc,c.id desc limit 1
  ) u on true
  where campus_private.member() order by o.name
$$;
