do $$
declare computing bigint; office bigint; hod bigint; dean bigint;
faculty uuid; other_faculty uuid; assistant uuid; other_assistant uuid;
ibm bigint; sample bigint; morning bigint; evening bigint;
begin
 select id into strict faculty from auth.users where email='faculty@campus-demo.example.com';
 select id into strict other_faculty from auth.users where email='faculty-two@campus-demo.example.com';
 select id into strict assistant from auth.users where email='assistant@campus-demo.example.com';
 select id into strict other_assistant from auth.users where email='assistant-two@campus-demo.example.com';
 perform pg_advisory_xact_lock(-315);
 insert into public.departments(name) values('School of Computing (Demo)') on conflict(name) do update set name=excluded.name returning id into computing;
 insert into public.departments(name) values('Academic Office (Demo)') on conflict(name) do update set name=excluded.name returning id into office;
 select id into hod from public.officials where name='Dr. Meera Varma (Demo)' and department_id=computing limit 1;
 if hod is null then insert into public.officials(name,designation,department_id,cabin) values('Dr. Meera Varma (Demo)','HOD',computing,'Computing Block · C-201') returning id into hod; end if;
 select id into dean from public.officials where name='Dr. Arjun Sethi (Demo)' and department_id=office limit 1;
 if dean is null then insert into public.officials(name,designation,department_id,cabin) values('Dr. Arjun Sethi (Demo)','Dean',office,'Academic Block · A-102') returning id into dean; end if;
 insert into public.assistant_assignments values(assistant,hod),(other_assistant,dean) on conflict do nothing;
 select id into ibm from public.placement_programs where owner=faculty and title='IBM Placement Preparation' limit 1;
 if ibm is null then insert into public.placement_programs(owner,title,company,description) values(faculty,'IBM Placement Preparation','IBM','Fictional placement demo') returning id into ibm; end if;
 select id into sample from public.placement_programs where owner=other_faculty and title='Cloud Support Workshop' limit 1;
 if sample is null then insert into public.placement_programs(owner,title,company,description) values(other_faculty,'Cloud Support Workshop','Northstar Labs (Demo)','Fictional placement demo') returning id into sample; end if;
 insert into public.program_staff values(sample,faculty) on conflict do nothing;
 insert into public.program_roster_entries(program_id,roll,name,department,proctor) values
 (ibm,'001DEMO','Anika Rao','Computing','Vikram Demo'),(ibm,'002DEMO','Ravi Menon','Computing',null),(sample,'001DEMO','Anika Rao','Computing',null)
 on conflict(program_id,roll) do nothing;
 select id into morning from public.placement_sessions where program_id=ibm and lower(label)='morning' order by id limit 1;
 select id into evening from public.placement_sessions where program_id=ibm and lower(label)='evening' order by id limit 1;
 if morning is null then insert into public.placement_sessions(program_id,day,label) values(ibm,(now() at time zone 'Asia/Kolkata')::date,'Morning') returning id into morning; end if;
 if evening is null then insert into public.placement_sessions(program_id,day,label) values(ibm,(now() at time zone 'Asia/Kolkata')::date,'Evening') returning id into evening; end if;
 perform set_config('request.jwt.claim.sub',faculty::text,true);
 insert into public.attendance_records(seat_id,status) select id,case when session_id=morning then 'present' else 'absent' end from public.session_roster where session_id in(morning,evening) and roll='001DEMO' on conflict do nothing;
end $$;

-- Let the demo faculty account confirm a fictional official’s availability.
insert into public.official_accounts(official_id,user_id)
select o.id,u.id from public.officials o
join public.departments d on d.id=o.department_id and d.name='School of Computing (Demo)'
join auth.users u on u.email='faculty@campus-demo.example.com'
where o.name='Dr. Meera Varma (Demo)' and o.source_key is null
on conflict do nothing;
