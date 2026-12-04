create schema if not exists campus_private;
create table public.profiles(user_id uuid primary key references auth.users on delete cascade, name text not null);
create table public.user_roles(user_id uuid references profiles on delete cascade, role text check(role in ('student','faculty','assistant','admin')), primary key(user_id,role));
create table public.departments(id bigint generated always as identity primary key,name text unique not null);
create table public.officials(id bigint generated always as identity primary key,name text not null,designation text not null,department_id bigint not null references departments,cabin text);
create table public.assistant_assignments(user_id uuid references profiles on delete cascade,official_id bigint references officials on delete cascade,primary key(user_id,official_id));
create table public.cabin_status_updates(id bigint generated always as identity primary key,official_id bigint not null references officials on delete cascade,actor uuid default auth.uid() references profiles on delete set null,status text not null check(status in ('available','meeting','unavailable','unconfirmed')),confirmed_at timestamptz not null default now(),expires_at timestamptz not null check(expires_at>confirmed_at),note text check(length(note)<=240),expected_return timestamptz);
create index cabin_latest on cabin_status_updates(official_id,id desc);
create table public.placement_programs(id bigint generated always as identity primary key, owner uuid not null default auth.uid() references profiles,title text not null check(length(trim(title))>0),company text not null check(length(trim(company))>0),description text,start_date date,end_date date,check(end_date>=start_date));
create table public.program_staff(program_id bigint references placement_programs on delete cascade,user_id uuid references profiles on delete cascade,primary key(program_id,user_id));
create table public.program_roster_entries(id bigint generated always as identity primary key,program_id bigint not null references placement_programs on delete cascade,roll text not null check(length(roll) between 1 and 80 and roll=upper(trim(roll))),name text not null check(length(trim(name)) between 1 and 160),department text,section text,phone text check(phone ~ '^\+?[0-9][0-9 ()-]{5,23}$'),email text check(email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),proctor text,proctor_phone text check(proctor_phone ~ '^\+?[0-9][0-9 ()-]{5,23}$'),active boolean not null default true,unique(program_id,roll));
create table public.placement_sessions(id bigint generated always as identity primary key,program_id bigint not null references placement_programs on delete cascade,day date not null,label text not null check(length(trim(label)) between 1 and 80));
create unique index session_label_day on placement_sessions(program_id,day,lower(trim(label)));
create table public.session_roster(id bigint generated always as identity primary key,session_id bigint not null references placement_sessions on delete cascade,entry_id bigint not null references program_roster_entries,roll text not null,name text not null,department text,unique(session_id,entry_id));
create table public.attendance_records(seat_id bigint primary key references session_roster on delete cascade,status text not null check(status in ('present','absent','unmarked')),editor uuid references profiles on delete set null,edited_at timestamptz not null default now());
create table public.cabin_feed(official_id bigint primary key references officials on delete cascade);
create function campus_private.has_role(wanted text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.user_roles where user_id=auth.uid() and role=wanted)
$$;
create function campus_private.member() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.user_roles where user_id=auth.uid())
$$;
create function campus_private.program_access(target bigint) returns boolean language sql stable security definer set search_path='' as $$
 select campus_private.has_role('admin') or (campus_private.has_role('faculty') and (
 exists(select 1 from public.placement_programs where id=target and owner=auth.uid())
 or exists(select 1 from public.program_staff where program_id=target and user_id=auth.uid())))
$$;
grant usage on schema campus_private to authenticated;
do $$ declare t text; begin
 foreach t in array array['profiles','user_roles','departments','officials','assistant_assignments','cabin_status_updates','cabin_feed','placement_programs','program_staff','program_roster_entries','placement_sessions','session_roster','attendance_records'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
grant insert,update,delete on departments,officials,assistant_assignments,user_roles,program_staff to authenticated;
grant insert on placement_programs,placement_sessions,cabin_status_updates to authenticated;
grant update(title,company,description,start_date,end_date) on placement_programs to authenticated;
grant update(active) on program_roster_entries to authenticated;
grant insert,update on attendance_records to authenticated;

create policy profile_read on profiles for select to authenticated using(user_id=(select auth.uid()) or (select campus_private.has_role('admin')));
create policy roles_read on user_roles for select to authenticated using(user_id=(select auth.uid()) or (select campus_private.has_role('admin')));
create policy roles_write on user_roles for all to authenticated using((select campus_private.has_role('admin'))) with check((select campus_private.has_role('admin')) and user_id<>auth.uid());
create policy departments_read on departments for select to authenticated using((select campus_private.member()));
create policy departments_admin on departments for all to authenticated using((select campus_private.has_role('admin'))) with check((select campus_private.has_role('admin')));
create policy officials_read on officials for select to authenticated using((select campus_private.member()));
create policy officials_admin on officials for all to authenticated using((select campus_private.has_role('admin'))) with check((select campus_private.has_role('admin')));
create policy assignments_read on assistant_assignments for select to authenticated using(user_id=(select auth.uid()) or (select campus_private.has_role('admin')));
create policy assignments_admin on assistant_assignments for all to authenticated using((select campus_private.has_role('admin'))) with check((select campus_private.has_role('admin')));
create policy cabin_history on cabin_status_updates for select to authenticated using(actor=(select auth.uid()) or (select campus_private.has_role('admin')));
create policy cabin_write on cabin_status_updates for insert to authenticated with check((select campus_private.has_role('assistant')) and actor=(select auth.uid()) and exists(select 1 from assistant_assignments a where a.official_id=cabin_status_updates.official_id and a.user_id=auth.uid()));
create policy feed_read on cabin_feed for select to authenticated using((select campus_private.member()));
create policy program_read on placement_programs for select to authenticated using(campus_private.program_access(id));
create policy program_create on placement_programs for insert to authenticated with check(owner=auth.uid() and ((select campus_private.has_role('faculty')) or (select campus_private.has_role('admin'))));
create policy program_edit on placement_programs for update to authenticated using(campus_private.program_access(id)) with check(campus_private.program_access(id));
create policy program_staff_read on program_staff for select to authenticated using(campus_private.program_access(program_id));
create policy program_staff_admin on program_staff for all to authenticated using((select campus_private.has_role('admin'))) with check((select campus_private.has_role('admin')));
create policy roster_read on program_roster_entries for select to authenticated using(campus_private.program_access(program_id));
create policy roster_edit on program_roster_entries for update to authenticated using(campus_private.program_access(program_id)) with check(campus_private.program_access(program_id));
create policy sessions_read on placement_sessions for select to authenticated using(campus_private.program_access(program_id));
create policy sessions_create on placement_sessions for insert to authenticated with check(campus_private.program_access(program_id));
create policy seats_read on session_roster for select to authenticated using(exists(select 1 from placement_sessions s where s.id=session_id));
create policy marks_access on attendance_records for all to authenticated using(exists(select 1 from session_roster r where r.id=seat_id)) with check(exists(select 1 from session_roster r where r.id=seat_id));

create function campus_private.new_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.profiles values(new.id,coalesce(nullif(new.raw_user_meta_data->>'name',''),split_part(coalesce(new.email,new.id::text),'@',1))); return new; end
$$;
create trigger campus_auth_profile after insert on auth.users for each row execute function campus_private.new_profile();
insert into profiles select id,split_part(coalesce(email,id::text),'@',1) from auth.users on conflict do nothing;
create function campus_private.snapshot() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(new.program_id);
 insert into public.session_roster(session_id,entry_id,roll,name,department)
 select new.id,id,roll,name,department from public.program_roster_entries where program_id=new.program_id and active;
 return new;
end $$;
create trigger snapshot_roster after insert on placement_sessions for each row execute function campus_private.snapshot();
create function campus_private.stamp_mark() returns trigger language plpgsql set search_path='' as $$
begin new.editor:=auth.uid(); new.edited_at:=now(); return new; end
$$;
create trigger mark_audit before insert or update on attendance_records for each row execute function campus_private.stamp_mark();
create function campus_private.stamp_cabin() returns trigger language plpgsql set search_path='' as $$
begin new.confirmed_at:=now(); if new.expires_at>now()+interval '24 hours' then raise exception 'Expiry must be within 24 hours'; end if; return new; end
$$;
create trigger cabin_audit before insert on cabin_status_updates for each row execute function campus_private.stamp_cabin();
create function campus_private.touch_feed() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.cabin_feed values(new.official_id) on conflict(official_id) do update set official_id=excluded.official_id; return new; end
$$;
create trigger cabin_refresh after insert on cabin_status_updates for each row execute function campus_private.touch_feed();
alter publication supabase_realtime add table public.cabin_feed,public.officials,public.departments;

create function campus_private.directory() returns table(id bigint,name text,designation text,department text,cabin text,status text,confirmed_at timestamptz,expires_at timestamptz,expected_return timestamptz,note text)
language sql stable security definer set search_path='' as $$
 select o.id,o.name,o.designation,d.name,o.cabin,
 case when u.expires_at>now() then u.status else 'unconfirmed' end,u.confirmed_at,u.expires_at,
 case when u.expires_at>now() then u.expected_return end,case when u.expires_at>now() then u.note end
 from public.officials o join public.departments d on d.id=o.department_id
 left join lateral(select * from public.cabin_status_updates c where c.official_id=o.id order by c.id desc limit 1) u on true
 where campus_private.member() order by o.name
$$;
create function public.campus_directory() returns table(id bigint,name text,designation text,department text,cabin text,status text,confirmed_at timestamptz,expires_at timestamptz,expected_return timestamptz,note text)
language sql stable security invoker set search_path='' as $$ select * from campus_private.directory() $$;

create function campus_private.import_roster(target bigint,rows jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare added integer; updated integer;
begin
 if auth.uid() is null or not campus_private.program_access(target) then raise exception 'Program access denied' using errcode='42501'; end if;
 if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) not between 1 and 5000 then raise exception 'Import requires 1 to 5000 rows'; end if;
 perform pg_advisory_xact_lock(target);
 if exists(select 1 from jsonb_array_elements(rows) r where jsonb_typeof(r->'roll') is distinct from 'string' or jsonb_typeof(r->'name') is distinct from 'string') then raise exception 'Roll number and name must be text'; end if;
 if exists(select 1 from jsonb_to_recordset(rows) as r(roll text) group by upper(trim(roll)) having count(*)>1) then raise exception 'Duplicate roll numbers'; end if;
 select count(*) into updated from jsonb_to_recordset(rows) as r(roll text)
 join public.program_roster_entries e on e.program_id=target and e.roll=upper(trim(r.roll));
 insert into public.program_roster_entries(program_id,roll,name,department,section,phone,email,proctor,proctor_phone)
 select target,upper(trim(r.roll)),trim(r.name),nullif(trim(r.department),''),nullif(trim(r.section),''),nullif(trim(r.phone),''),nullif(trim(r.email),''),nullif(trim(r.proctor),''),nullif(trim(r.proctor_phone),'')
 from jsonb_to_recordset(rows) as r(roll text,name text,department text,section text,phone text,email text,proctor text,proctor_phone text)
 on conflict(program_id,roll) do update set name=excluded.name,department=excluded.department,section=excluded.section,phone=excluded.phone,email=excluded.email,proctor=excluded.proctor,proctor_phone=excluded.proctor_phone,active=true;
 added:=jsonb_array_length(rows)-updated;
 return jsonb_build_object('added',added,'updated',updated);
end $$;
create function public.import_roster(target bigint,rows jsonb) returns jsonb language sql security invoker set search_path='' as $$ select campus_private.import_roster(target,rows) $$;
revoke execute on all functions in schema campus_private from public;
grant execute on function campus_private.has_role(text),campus_private.member(),campus_private.program_access(bigint),campus_private.directory(),campus_private.import_roster(bigint,jsonb) to authenticated;
revoke execute on function public.campus_directory(),public.import_roster(bigint,jsonb) from public,anon;
grant execute on function public.campus_directory(),public.import_roster(bigint,jsonb) to authenticated;
