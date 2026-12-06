import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Tabs } from 'radix-ui';
import { toast } from 'sonner';
import { KeyRound, Link2, Plus, Search, Trash2, UserCog } from 'lucide-react';
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Spinner, StatCard } from '@/components/ui';
import { useDirectory, type Faculty } from '@/features/faculty/api';
import { useAuth } from '@/contexts/AuthContext';
import { errorMessage, supabase } from '@/lib/supabase';
import { formatDateTime } from '@/lib/time';
import { cn } from '@/lib/utils';

type Role = 'student' | 'operator' | 'official' | 'admin';
interface AdminUser { id: string; account_type: 'student' | 'operator' | 'official'; identifier: string; full_name: string; roles: Role[]; linked_faculty_id: string | null; linked_faculty_name: string | null; assignment_count: number; can_manage_placements: boolean; created_at: string }

function FacultyPicker({ value, onChange, label = 'Faculty profile' }: { value: string; onChange: (id: string) => void; label?: string }) {
  const { data } = useDirectory();
  const [q, setQ] = useState('');
  const matches = useMemo(() => (data ?? []).filter((f) => `${f.display_name} ${f.department_name ?? ''} ${f.designation}`.toLowerCase().includes(q.toLowerCase())).slice(0, 30), [data, q]);
  const selected = data?.find((f) => f.id === value);
  return (
    <Field label={label} htmlFor="fp">
      <input id="fp" className="input" placeholder="Search faculty…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-line">
        {matches.map((f) => (
          <button type="button" key={f.id} onClick={() => onChange(f.id)} className={cn('block w-full px-3 py-1.5 text-left text-[13px] hover:bg-subtle', value === f.id && 'bg-sky font-semibold')}>
            {f.display_name} <span className="text-muted">· {f.designation}{f.department_name ? ` · ${f.department_name}` : ''}</span>
          </button>
        ))}
      </div>
      {selected && <p className="mt-1 text-[12.5px] text-brand">Selected: {selected.display_name}</p>}
    </Field>
  );
}

function UsersTab() {
  const qc = useQueryClient();
  const { session } = useAuth();
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<AdminUser | null>(null);
  const [linkTo, setLinkTo] = useState('');
  const [pw, setPw] = useState('');
  const [assign, setAssign] = useState('');
  const users = useQuery({ queryKey: ['admin-users', q], queryFn: async () => { const { data, error } = await supabase.rpc('admin_list_users', { p_search: q || null, p_limit: 200 }); if (error) throw error; return data as AdminUser[]; } });
  const assignments = useQuery({ queryKey: ['admin-assignments', edit?.id], enabled: !!edit, queryFn: async () => (await supabase.from('operator_assignments').select('faculty_id, faculty_profiles(display_name)').eq('operator_id', edit!.id)).data ?? [] });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); qc.invalidateQueries({ queryKey: ['admin-assignments'] }); };
  const run = async (p: PromiseLike<{ error: unknown }>, ok: string) => { const { error } = await p; if (error) toast.error(errorMessage(error)); else { toast.success(ok); refresh(); } };
  const setRole = (u: AdminUser, role: Role, grant: boolean) => run(supabase.rpc('admin_set_role', { p_user_id: u.id, p_role: role, p_grant: grant }), `${role} ${grant ? 'granted' : 'revoked'}`);
  const live = edit ? users.data?.find((u) => u.id === edit.id) ?? edit : null;

  return (
    <div>
      <div className="relative mb-3"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input className="input !pl-9" placeholder="Search by name or ID…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" /></div>
      {users.error ? <ErrorState error={users.error} /> : users.isPending ? <Spinner /> : !users.data.length ? <EmptyState title="No users found" /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13.5px]">
            <thead className="bg-subtle text-left text-[12.5px] text-ink-2"><tr><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">ID</th><th className="px-4 py-2.5">Category</th><th className="px-4 py-2.5">Roles</th><th className="px-4 py-2.5">Linked profile</th><th className="px-4 py-2.5">Joined</th><th /></tr></thead>
            <tbody className="divide-y divide-line">
              {users.data.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2 font-medium">{u.full_name}</td><td className="px-4 py-2 font-mono text-[12.5px]">{u.identifier}</td><td className="px-4 py-2 capitalize">{u.account_type}</td>
                  <td className="px-4 py-2"><div className="flex flex-wrap gap-1">{u.roles.map((r) => <span key={r} className="rounded-full bg-sky px-2 py-0.5 text-[11.5px] font-semibold capitalize text-brand">{r}</span>)}{u.can_manage_placements && <span className="rounded-full bg-orange/10 px-2 py-0.5 text-[11.5px] font-semibold text-orange">placements</span>}</div></td>
                  <td className="px-4 py-2">{u.linked_faculty_name ?? (u.account_type === 'operator' ? `${u.assignment_count} assigned` : '—')}</td>
                  <td className="px-4 py-2 text-muted">{formatDateTime(u.created_at)}</td>
                  <td className="px-4 py-2 text-right"><Button size="sm" variant="secondary" onClick={() => { setEdit(u); setLinkTo(''); setPw(''); setAssign(''); }}><UserCog className="h-4 w-4" /> Manage</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!live} onOpenChange={(o) => !o && setEdit(null)} title={live?.full_name ?? ''} description={`${live?.identifier} · ${live?.account_type}`} wide>
        {live && (
          <div className="space-y-6 text-[14px]">
            <section>
              <h3 className="mb-2 font-semibold">Roles</h3>
              <div className="flex flex-wrap gap-2">
                {(['operator', 'official', 'admin'] as Role[]).map((r) => {
                  const has = live.roles.includes(r);
                  return <Button key={r} size="sm" variant={has ? 'primary' : 'secondary'} disabled={r === 'admin' && live.id === session?.user.id} onClick={() => setRole(live, r, !has)}>{has ? '✓ ' : '+ '}{r}</Button>;
                })}
                <Button size="sm" variant={live.can_manage_placements ? 'primary' : 'secondary'} onClick={() => run(live.can_manage_placements
                  ? supabase.from('placement_staff_permissions').delete().eq('user_id', live.id)
                  : supabase.from('placement_staff_permissions').insert({ user_id: live.id, granted_by: session!.user.id }), 'Placement permission updated')}>
                  {live.can_manage_placements ? '✓ ' : '+ '}placement management
                </Button>
              </div>
            </section>
            {live.account_type !== 'student' && (
              <section>
                <h3 className="mb-1 font-semibold"><Link2 className="mr-1 inline h-4 w-4" />Link to faculty profile (identity verified)</h3>
                <p className="mb-2 text-[12.5px] text-muted">Currently: {live.linked_faculty_name ?? 'not linked'}. Only link after verifying the person's institutional identity.</p>
                <FacultyPicker value={linkTo} onChange={setLinkTo} />
                <Button className="mt-2" size="sm" disabled={!linkTo} onClick={() => run(supabase.rpc('admin_link_official', { p_user_id: live.id, p_faculty_id: linkTo }), 'Profile linked')}>Link profile</Button>
              </section>
            )}
            {live.roles.includes('operator') && (
              <section>
                <h3 className="mb-2 font-semibold">Operator assignments</h3>
                <ul className="mb-2 space-y-1">{(assignments.data ?? []).map((a) => (
                  <li key={a.faculty_id} className="flex items-center justify-between rounded-lg bg-subtle px-3 py-1.5 text-[13px]">{(a.faculty_profiles as unknown as { display_name: string })?.display_name}
                    <button aria-label="Remove assignment" className="text-muted hover:text-st-unavailable" onClick={() => run(supabase.from('operator_assignments').delete().eq('operator_id', live.id).eq('faculty_id', a.faculty_id), 'Assignment removed')}><Trash2 className="h-4 w-4" /></button></li>
                ))}{!assignments.data?.length && <li className="text-[13px] text-muted">No assignments.</li>}</ul>
                <FacultyPicker value={assign} onChange={setAssign} label="Assign an official" />
                <Button className="mt-2" size="sm" disabled={!assign} onClick={() => run(supabase.from('operator_assignments').insert({ operator_id: live.id, faculty_id: assign, assigned_by: session!.user.id }), 'Official assigned')}><Plus className="h-4 w-4" /> Assign</Button>
              </section>
            )}
            <section>
              <h3 className="mb-2 font-semibold"><KeyRound className="mr-1 inline h-4 w-4" />Reset password</h3>
              <div className="flex gap-2"><input type="password" autoComplete="new-password" className="input" placeholder="New temporary password (8+ chars, letters & numbers)" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="New password" />
                <Button size="sm" disabled={pw.length < 8} onClick={async () => { await run(supabase.rpc('admin_reset_password', { p_user_id: live.id, p_new_password: pw }), 'Password reset — share it with the user privately'); setPw(''); }}>Reset</Button></div>
            </section>
          </div>
        )}
      </Modal>
    </div>
  );
}

interface RegistryRow { employee_id: string; full_name: string; eligible_role: 'operator' | 'official'; faculty_id: string | null; can_manage_placements: boolean; auto_link: boolean; is_demo: boolean; notes: string | null }
function RegistryTab() {
  const qc = useQueryClient();
  const { data: dir } = useDirectory();
  const reg = useQuery({ queryKey: ['registry'], queryFn: async () => { const { data, error } = await supabase.from('employee_registry').select('*').order('employee_id'); if (error) throw error; return data as RegistryRow[]; } });
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState<RegistryRow | null>(null);
  const [form, setForm] = useState({ employee_id: '', full_name: '', eligible_role: 'official' as 'official' | 'operator', faculty_id: '', can_manage_placements: false, auto_link: true, notes: '' });
  const save = useMutation({
    mutationFn: async () => { const { error } = await supabase.from('employee_registry').upsert({ ...form, employee_id: form.employee_id.trim().toUpperCase(), faculty_id: form.faculty_id || null, notes: form.notes || null }); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['registry'] }); setOpen(false); toast.success('Registry entry saved'); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: async (r: RegistryRow) => { const { error } = await supabase.from('employee_registry').delete().eq('employee_id', r.employee_id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['registry'] }); setDel(null); toast.success('Entry removed'); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const name = (id: string | null) => (id ? dir?.find((f) => f.id === id)?.display_name ?? '—' : '—');
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[13px] text-muted">Verified employee IDs. Entries with auto-link connect automatically when that employee registers — no approval queue.</p>
        <Button size="sm" onClick={() => { setForm({ employee_id: '', full_name: '', eligible_role: 'official', faculty_id: '', can_manage_placements: false, auto_link: true, notes: '' }); setOpen(true); }}><Plus className="h-4 w-4" /> Add entry</Button>
      </div>
      {reg.isPending ? <Spinner /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13.5px]">
            <thead className="bg-subtle text-left text-[12.5px] text-ink-2"><tr><th className="px-4 py-2.5">Employee ID</th><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">Role</th><th className="px-4 py-2.5">Faculty profile</th><th className="px-4 py-2.5">Flags</th><th /></tr></thead>
            <tbody className="divide-y divide-line">{reg.data?.map((r) => (
              <tr key={r.employee_id}>
                <td className="px-4 py-2 font-mono text-[12.5px]">{r.employee_id}</td><td className="px-4 py-2">{r.full_name}</td><td className="px-4 py-2 capitalize">{r.eligible_role}</td><td className="px-4 py-2">{name(r.faculty_id)}</td>
                <td className="px-4 py-2 text-[12px] text-muted">{[r.auto_link && 'auto-link', r.can_manage_placements && 'placements', r.is_demo && 'demo'].filter(Boolean).join(' · ')}</td>
                <td className="px-4 py-2 text-right">
                  <button className="mr-2 text-[12.5px] font-semibold text-brand" onClick={() => { setForm({ employee_id: r.employee_id, full_name: r.full_name, eligible_role: r.eligible_role, faculty_id: r.faculty_id ?? '', can_manage_placements: r.can_manage_placements, auto_link: r.auto_link, notes: r.notes ?? '' }); setOpen(true); }}>Edit</button>
                  <button className="text-muted hover:text-st-unavailable" aria-label={`Delete ${r.employee_id}`} onClick={() => setDel(r)}><Trash2 className="inline h-4 w-4" /></button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <Modal open={open} onOpenChange={setOpen} title="Employee registry entry" wide>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Field label="Employee ID *" htmlFor="re"><input id="re" required className="input" value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} /></Field>
          <Field label="Full name *" htmlFor="rn"><input id="rn" required className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
          <Field label="Eligible category" htmlFor="rr"><select id="rr" className="input" value={form.eligible_role} onChange={(e) => setForm({ ...form, eligible_role: e.target.value as never })}><option value="official">Official</option><option value="operator">Operator</option></select></Field>
          <div className="flex flex-col justify-end gap-2 text-[13.5px]">
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-[#0F766E]" checked={form.auto_link} onChange={(e) => setForm({ ...form, auto_link: e.target.checked })} /> Auto-link on registration</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-[#0F766E]" checked={form.can_manage_placements} onChange={(e) => setForm({ ...form, can_manage_placements: e.target.checked })} /> Placement management</label>
          </div>
          {form.eligible_role === 'official' && <div className="sm:col-span-2"><FacultyPicker value={form.faculty_id} onChange={(id) => setForm({ ...form, faculty_id: id })} /></div>}
          <div className="sm:col-span-2"><Field label="Verification notes" htmlFor="rno"><input id="rno" className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field></div>
          <div className="sm:col-span-2"><Button type="submit" loading={save.isPending}>Save entry</Button></div>
        </form>
      </Modal>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} danger title="Delete registry entry?" description={`${del?.employee_id} will no longer auto-link. Existing linked accounts are not affected.`} confirmLabel="Delete" onConfirm={() => del && remove.mutate(del)} loading={remove.isPending} />
    </div>
  );
}

function FacultyTab() {
  const qc = useQueryClient();
  const { data, isPending } = useDirectory();
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Faculty | null>(null);
  const [form, setForm] = useState({ display_name: '', designation: '', email: '', cabin: '', is_active: true });
  const list = (data ?? []).filter((f) => `${f.display_name} ${f.designation} ${f.department_name ?? ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 100);
  const save = useMutation({
    mutationFn: async () => { const { error } = await supabase.from('faculty_profiles').update({ display_name: form.display_name.trim(), designation: form.designation.trim(), public_email: form.email || null, cabin: form.cabin || null, is_active: form.is_active }).eq('id', edit!.id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries(); setEdit(null); toast.success('Faculty profile saved'); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div>
      <input className="input mb-3" placeholder="Search faculty…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search faculty" />
      {isPending ? <Spinner /> : (
        <ul className="card divide-y divide-line">{list.map((f) => (
          <li key={f.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13.5px]">
            <div className="min-w-0"><p className="truncate font-medium">{f.display_name} {f.is_senior_official && <span className="text-gold">★</span>}</p><p className="truncate text-[12px] text-muted">{f.designation}{f.department_name ? ` · ${f.department_name}` : ''}</p></div>
            <Button size="sm" variant="secondary" onClick={() => { setEdit(f); setForm({ display_name: f.display_name, designation: f.designation, email: f.public_email ?? '', cabin: f.cabin ?? '', is_active: true }); }}>Edit</Button>
          </li>
        ))}</ul>
      )}
      <Modal open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title="Edit faculty profile" description="Imported from official public sources — record a reason in your notes when correcting.">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Field label="Display name" htmlFor="fn"><input id="fn" className="input" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></Field>
          <Field label="Designation" htmlFor="fd"><input id="fd" className="input" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></Field>
          <Field label="Public email" htmlFor="fe"><input id="fe" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Cabin / location" htmlFor="fc"><input id="fc" className="input" value={form.cabin} onChange={(e) => setForm({ ...form, cabin: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="accent-[#0F766E]" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Active (shown in directory)</label>
          <Button type="submit" loading={save.isPending}>Save</Button>
        </form>
      </Modal>
    </div>
  );
}

function AuditTab() {
  const { data, isPending, error } = useQuery({ queryKey: ['audit'], queryFn: async () => { const { data, error } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200); if (error) throw error; return data as { id: number; action: string; entity: string; entity_id: string | null; details: Record<string, unknown>; created_at: string }[]; } });
  if (error) return <ErrorState error={error} />;
  if (isPending) return <Spinner />;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-[13px]">
        <thead className="bg-subtle text-left text-[12.5px] text-ink-2"><tr><th className="px-4 py-2.5">When</th><th className="px-4 py-2.5">Action</th><th className="px-4 py-2.5">Entity</th><th className="px-4 py-2.5">Details</th></tr></thead>
        <tbody className="divide-y divide-line">{data.map((a) => (
          <tr key={a.id}><td className="whitespace-nowrap px-4 py-2 text-muted">{formatDateTime(a.created_at)}</td><td className="px-4 py-2 font-mono text-[12px]">{a.action}</td><td className="px-4 py-2">{a.entity}</td><td className="max-w-[360px] truncate px-4 py-2 font-mono text-[11.5px] text-muted">{JSON.stringify(a.details)}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export default function Admin() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const tab = pathname.split('/')[2] || 'users';
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: async () => {
    const [u, f, p] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('faculty_profiles').select('id', { count: 'exact', head: true }),
      supabase.from('placement_programs').select('id', { count: 'exact', head: true }),
    ]);
    return { users: u.count ?? 0, faculty: f.count ?? 0, programs: p.count ?? 0 };
  } });
  return (
    <div>
      <PageHeader eyebrow="Administration" title="Admin Console" description="Users, roles, verified employee registry, faculty data and audit trail." />
      <div className="mb-5 grid grid-cols-3 gap-3">
        <StatCard label="Accounts" value={stats.data?.users ?? '…'} />
        <StatCard label="Faculty profiles" value={stats.data?.faculty ?? '…'} accent="#0C2A2E" />
        <StatCard label="Placement programs" value={stats.data?.programs ?? '…'} accent="#D9773C" />
      </div>
      <Tabs.Root value={tab} onValueChange={(t) => navigate(`/admin/${t}`, { replace: true })}>
        <Tabs.List className="mb-5 flex gap-1 overflow-x-auto border-b border-line" aria-label="Admin sections">
          {[['users', 'Users & roles'], ['registry', 'Employee registry'], ['faculty', 'Faculty data'], ['audit', 'Audit log']].map(([v, l]) => (
            <Tabs.Trigger key={v} value={v} className="-mb-px shrink-0 border-b-2 border-transparent px-4 py-2.5 text-[14px] font-medium text-muted data-[state=active]:border-brand data-[state=active]:text-brand hover:text-ink">{l}</Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value="users"><UsersTab /></Tabs.Content>
        <Tabs.Content value="registry"><RegistryTab /></Tabs.Content>
        <Tabs.Content value="faculty"><FacultyTab /></Tabs.Content>
        <Tabs.Content value="audit"><AuditTab /></Tabs.Content>
      </Tabs.Root>
      <Card className="mt-6 p-4 text-[12.5px] text-muted">Every role, link, assignment and password change is written to the audit log. Privileged credentials never reach the browser — all admin actions run through row-level security and audited database functions.</Card>
    </div>
  );
}
