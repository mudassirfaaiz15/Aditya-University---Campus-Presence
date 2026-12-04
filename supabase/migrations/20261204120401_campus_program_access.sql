drop policy program_read on public.placement_programs;
create policy program_read on public.placement_programs for select to authenticated
using ((owner=(select auth.uid()) and (select campus_private.has_role('faculty'))) or campus_private.program_access(id));
drop policy roles_write on public.user_roles;
create policy roles_insert_admin on public.user_roles for insert to authenticated
with check ((select campus_private.has_role('admin')) and user_id<>(select auth.uid()));
create policy roles_update_admin on public.user_roles for update to authenticated
using ((select campus_private.has_role('admin')) and user_id<>(select auth.uid()))
with check ((select campus_private.has_role('admin')) and user_id<>(select auth.uid()));
create policy roles_delete_admin on public.user_roles for delete to authenticated
using ((select campus_private.has_role('admin')) and user_id<>(select auth.uid()));
