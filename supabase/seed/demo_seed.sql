-- Campus Presence — academic demonstration data (fictional people only).
-- Safe to re-run: every statement is an upsert. Real university faculty are never linked here.

insert into public.schools (code, name) values
  ('SOC', 'School of Computing'),
  ('SOE', 'School of Engineering'),
  ('SOB', 'School of Business'),
  ('SOS', 'School of Sciences'),
  ('ADMIN', 'University Administration'),
  ('DEMO', 'Academic Demonstration')
on conflict (code) do update set name = excluded.name;

insert into public.departments (code, name, school_id, aliases, sort_order)
select v.code, v.name, (select id from public.schools s where s.code = v.school), v.aliases, v.sort_order
from (values
  ('ADMIN', 'University Administration', 'ADMIN', array['leadership','administration','university officials','senior officials'], 1),
  ('DEMO',  'Academic Demonstration',    'DEMO',  array['demo','demonstration','sample'], 999)
) as v(code, name, school, aliases, sort_order)
on conflict (code) do update set name = excluded.name, school_id = excluded.school_id, aliases = excluded.aliases, sort_order = excluded.sort_order;

insert into public.faculty_profiles (external_key, full_name, display_name, normalized_name, designation, department_id, school,
  qualifications, experience, specialization, cabin, building, seniority_rank, is_hod, is_dean, is_demo, search_text, source_url)
select v.key, v.full_name, v.display_name, public.normalize_person_name(v.full_name), v.designation,
       (select id from public.departments where code = 'DEMO'), 'Academic Demonstration',
       v.quals, v.exp, v.spec, v.cabin, v.building, v.rank, v.hod, v.dean, true,
       lower(v.full_name || ' ' || v.designation || ' demo academic demonstration ' || coalesce(v.spec, '') || ' ' || coalesce(v.cabin, '') || ' ' || coalesce(v.building, '')),
       'fictional://campus-presence/demo'
from (values
  ('demo:ananya-rao',   'Dr. Ananya Rao (Demo)',   'Dr. Ananya Rao',   'Professor & Head (Demo)',            'Ph.D. (Computer Science)', '14 Years', 'Distributed Systems',  'D-204', 'Demo Block',  20, true,  false),
  ('demo:kiran-varma',  'Dr. Kiran Varma (Demo)',  'Dr. Kiran Varma',  'Associate Professor (Demo)',         'Ph.D. (Data Science)',     '9 Years',  'Machine Learning',      'D-210', 'Demo Block',  60, false, false),
  ('demo:meera-iyer',   'Dr. Meera Iyer (Demo)',   'Dr. Meera Iyer',   'Dean - Training & Placements (Demo)', 'Ph.D. (Management)',       '18 Years', 'Career Development',    'D-101', 'Demo Block',  10, false, true),
  ('demo:farhan-ali',   'Dr. Farhan Ali (Demo)',   'Dr. Farhan Ali',   'Assistant Professor (Demo)',         'M.Tech., (Ph.D.)',         '6 Years',  'Cyber Security',        'D-215', 'Demo Block',  80, false, false),
  ('demo:lakshmi-devi', 'Dr. Lakshmi Devi (Demo)', 'Dr. Lakshmi Devi', 'Associate Dean (Demo)',              'Ph.D. (Electronics)',      '16 Years', 'VLSI Design',           'D-105', 'Demo Block',  15, false, true)
) as v(key, full_name, display_name, designation, quals, exp, spec, cabin, building, rank, hod, dean)
on conflict (external_key) do update set
  full_name = excluded.full_name, display_name = excluded.display_name, designation = excluded.designation,
  qualifications = excluded.qualifications, experience = excluded.experience, specialization = excluded.specialization,
  cabin = excluded.cabin, building = excluded.building, seniority_rank = excluded.seniority_rank,
  is_hod = excluded.is_hod, is_dean = excluded.is_dean, search_text = excluded.search_text;

-- Trusted registry (demo identities only). auto_link = registration links automatically.
insert into public.employee_registry (employee_id, full_name, eligible_role, faculty_id, can_manage_placements, auto_link, is_demo, notes)
select v.emp, v.name, v.role::public.account_type,
       (select id from public.faculty_profiles where external_key = v.fkey), v.placements, true, true, v.notes
from (values
  ('DEMO-OFF-01', 'Dr. Ananya Rao (Demo)',   'official', 'demo:ananya-rao',   false, 'Demo official'),
  ('DEMO-OFF-02', 'Dr. Kiran Varma (Demo)',  'official', 'demo:kiran-varma',  false, 'Second demo official (authorization boundary tests)'),
  ('DEMO-OFF-03', 'Dr. Farhan Ali (Demo)',   'official', 'demo:farhan-ali',   false, 'Unclaimed — register to see automatic linking'),
  ('DEMO-PLC-01', 'Dr. Meera Iyer (Demo)',   'official', 'demo:meera-iyer',   true,  'Demo placement faculty'),
  ('DEMO-ADM-01', 'Campus Presence Admin (Demo)', 'official', null,           true,  'Demo administrator'),
  ('DEMO-OPR-01', 'Ravi Teja (Demo Operator)',    'operator', null,           false, 'Assigned to Dr. Ananya Rao and Dr. Meera Iyer'),
  ('DEMO-OPR-02', 'Sana Begum (Demo Operator)',   'operator', null,           false, 'Unclaimed — assigned to Dr. Farhan Ali and Dr. Lakshmi Devi')
) as v(emp, name, role, fkey, placements, notes)
on conflict (employee_id) do update set full_name = excluded.full_name, eligible_role = excluded.eligible_role,
  faculty_id = excluded.faculty_id, can_manage_placements = excluded.can_manage_placements, auto_link = true, is_demo = true, notes = excluded.notes;

insert into public.registry_operator_assignments (employee_id, faculty_id)
select v.emp, (select id from public.faculty_profiles where external_key = v.fkey)
from (values ('DEMO-OPR-01', 'demo:ananya-rao'), ('DEMO-OPR-01', 'demo:meera-iyer'),
             ('DEMO-OPR-02', 'demo:farhan-ali'), ('DEMO-OPR-02', 'demo:lakshmi-devi')) as v(emp, fkey)
on conflict do nothing;
