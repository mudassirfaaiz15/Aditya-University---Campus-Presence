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

  insert into public.user_roles(user_id,role)
  values(new.id,case request_slot.kind when 'operator' then 'assistant' else request_slot.kind end);
  if request_slot.kind <> 'student' then
    insert into public.campus_registration_requests(user_id,kind,campus_id)
    values(new.id,request_slot.kind,request_slot.campus_id);
  end if;
  return new;
end $$;

-- Give accounts created under the previous flow the same immediate portal access.
insert into public.user_roles(user_id,role)
select r.user_id,case r.kind when 'operator' then 'assistant' else r.kind end
from public.campus_registration_requests r
where r.approved_at is null
on conflict do nothing;

update public.campus_registration_requests
set approved_at=now()
where kind='student' and approved_at is null;
