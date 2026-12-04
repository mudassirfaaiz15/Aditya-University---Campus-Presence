-- Verified titles: https://www.adityauniversity.in/about-us/leadership
-- Keep existing teaching departments, profile links, cabin assignments and status history.
do $$
declare
  person record;
  existing_id bigint;
begin
  for person in
    select * from (values
      ('ee2031593e68e2714fa4f5b7', 'Dr. M.V. Rajesh', 'Associate Dean (School of Computing)', 'Information Technology',
       'https://www.adityauniversity.in/department/department-of-information-technology', null),
      ('au-leadership-a-ramesh', 'Dr. A. Ramesh', 'Pro Vice-Chancellor (Engineering & Sciences)', 'Electrical and Electronics Engineering',
       'https://www.adityauniversity.in/department/department-of-electrical-and-electronics-engineering',
       'https://www.adityauniversity.in/public/leadership/Ramesh_sir.png'),
      ('df11dfc73be460c01ba25696', 'Dr. S. Rama Sree', 'Pro Vice-Chancellor (Academics)', 'Computer Science and Engineering',
       'https://www.adityauniversity.in/department/department-of-computer-science-engineering', null),
      ('8832c35f2f98484197913872', 'Dr. G. Suresh', 'Registrar', 'Electronics and Communication Engineering',
       'https://www.adityauniversity.in/department/department-of-electronics-and-communication-engineering', null),
      ('au-leadership-mb-srinivas', 'Dr. M. B. Srinivas', 'Vice-Chancellor', 'Electronics and Communication Engineering',
       'https://www.adityauniversity.in/department/department-of-electronics-and-communication-engineering',
       'https://www.adityauniversity.in/public/leadership/Prof__M_B__Srinivas.webp'),
      ('a0cfb968d3c4bbe5307fa740', 'Dr. M. Sreenivasa Reddy', 'Deputy Pro-Chancellor', 'Mechanical Engineering',
       'https://aec.edu.in/departments/mech', null)
    ) as updates(source_key,name,designation,department,source_url,photo_url)
  loop
    select o.id into existing_id from public.officials o
    where o.source_key=person.source_key
      or regexp_replace(lower(o.name), '[^a-z0-9]', '', 'g')
         = regexp_replace(lower(person.name), '[^a-z0-9]', '', 'g')
    order by (o.source_key is not distinct from person.source_key) desc, o.id
    limit 1;

    if existing_id is not null then
      update public.officials o
      set name=person.name,designation=person.designation,
          source_key=coalesce(o.source_key,person.source_key),
          source_url=coalesce(o.source_url,person.source_url),
          photo_url=coalesce(o.photo_url,person.photo_url)
      where o.id=existing_id;
    else
      insert into public.officials(name,designation,department_id,source_key,source_url,photo_url)
      values(person.name,person.designation,
        (select id from public.departments where name=person.department),
        person.source_key,person.source_url,person.photo_url);
    end if;
  end loop;
end $$;
