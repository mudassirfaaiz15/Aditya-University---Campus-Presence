drop trigger campus_enrollment_activate on auth.users;

create or replace function campus_private.activate_enrollment()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  record_data campus_private.enrollments%rowtype;
  metadata jsonb;
begin
  if lower(coalesce(new.email,'')) not like '%@campus-id.example.com' then return new; end if;
  select raw_app_meta_data into metadata from auth.users where id=new.id;
  select * into record_data from campus_private.enrollments
  where login_email=lower(new.email)
    and reservation::text=metadata->>'campus_booking'
    and account_kind=metadata->>'campus_kind'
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

-- Auth writes admin app metadata during creation, after the initial row insert.
create constraint trigger campus_enrollment_activate after insert on auth.users
  deferrable initially deferred for each row execute function campus_private.activate_enrollment();
