import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { AlertTriangle, Bell, BookMarked, Building2, CheckCheck, Mail, Trash2, UserCog } from 'lucide-react';
import { Button, Card, EmptyState, Field, Modal, PageHeader, Spinner, StatusBadge } from '@/components/ui';
import { Avatar, FacultyCard, FacultyDialog } from '@/components/faculty/FacultyParts';
import { useMyOperators, useReleaseProfile, useRemoveOperator } from '@/features/identity/api';
import { useBookmarks, useDirectory, useFacultyMap, useSubscriptions, type Faculty } from '@/features/faculty/api';
import { useAuth } from '@/contexts/AuthContext';
import { errorMessage, supabase } from '@/lib/supabase';
import { formatDateTime } from '@/lib/time';
import { ChatPanel } from '@/components/ai/AskCampus';
import { useCanEdit } from './Directory';
import { Link, useNavigate } from 'react-router';

export function Bookmarks() {
  const { data, isPending } = useDirectory();
  const { ids } = useBookmarks();
  const { ids: subs } = useSubscriptions();
  const canEdit = useCanEdit();
  const [open, setOpen] = useState<Faculty | null>(null);
  const list = (data ?? []).filter((f) => ids.has(f.id));
  const live = open ? data?.find((f) => f.id === open.id) ?? open : null;
  return (
    <div>
      <PageHeader title="My Bookmarks" description={`Live availability of faculty you've saved · ${subs.size} availability alert${subs.size === 1 ? '' : 's'} active`} />
      {isPending ? <Spinner /> : list.length === 0 ? (
        <EmptyState icon={<BookMarked className="h-6 w-6" />} title="No bookmarks yet" description="Tap the bookmark icon on any faculty card to keep them here." action={<Link to="/directory"><Button>Browse directory</Button></Link>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.map((f, i) => <FacultyCard key={f.id} f={f} onOpen={setOpen} index={i} />)}</div>
      )}
      <FacultyDialog f={live} open={!!open} onOpenChange={(o) => !o && setOpen(null)} canEdit={live ? canEdit(live.id) : false} />
    </div>
  );
}

export function Notifications() {
  const qc = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data as { id: string; title: string; body: string | null; read_at: string | null; created_at: string }[];
    },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['notifications-unread'] }); };
  const markAll = useMutation({ mutationFn: async () => { const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null); if (error) throw error; }, onSuccess: refresh });
  const clear = useMutation({ mutationFn: async () => { const { error } = await supabase.from('notifications').delete().not('id', 'is', null); if (error) throw error; }, onSuccess: () => { refresh(); toast.success('Notifications cleared'); } });
  const markOne = async (id: string) => { await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id); refresh(); };
  return (
    <div className="max-w-3xl">
      <PageHeader title="Notifications" description="Alerts when faculty you follow become available." actions={<><Button variant="secondary" size="sm" onClick={() => markAll.mutate()} loading={markAll.isPending}><CheckCheck className="h-4 w-4" /> Mark all read</Button><Button variant="secondary" size="sm" onClick={() => clear.mutate()} loading={clear.isPending}><Trash2 className="h-4 w-4" /> Clear</Button></>} />
      {isPending ? <Spinner /> : !data?.length ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title="You're all caught up" description="Open a faculty profile and choose “Notify when available” to get alerts here." />
      ) : (
        <ul className="card divide-y divide-line">
          {data.map((n) => (
            <li key={n.id} className={`flex items-start gap-3 px-4 py-3 ${n.read_at ? '' : 'bg-sky/50'}`}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-orange'}`} />
              <div className="flex-1"><p className="text-[14px] font-semibold">{n.title}</p>{n.body && <p className="text-[13px] text-ink-2">{n.body}</p>}<p className="mt-0.5 text-[12px] text-muted">{formatDateTime(n.created_at)}</p></div>
              {!n.read_at && <button className="text-[12px] font-semibold text-brand" onClick={() => markOne(n.id)}>Mark read</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AskCampusPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="AI assistant" title="Ask Campus" description="Ask about live faculty availability, senior officials, or — if you're placement faculty — attendance in your sessions." />
      <ChatPanel />
    </div>
  );
}

function LinkedProfileCard() {
  const { ctx, isOfficial, isOperator } = useAuth();
  const byId = useFacultyMap();
  const release = useReleaseProfile();
  const ops = useMyOperators(isOfficial && !!ctx?.linked_faculty_id);
  const removeOp = useRemoveOperator();
  const f = ctx?.linked_faculty_id ? byId.get(ctx.linked_faculty_id) : undefined;
  if (isOperator) {
    const managed = (ctx?.assigned_faculty_ids ?? []).map((id) => byId.get(id)).filter(Boolean) as Faculty[];
    return (
      <Card className="mb-6 p-6">
        <div className="flex items-center justify-between"><h2 className="text-[16px] font-semibold">Officials I manage</h2><Link to="/operator" className="text-[13px] font-semibold text-brand">Manage →</Link></div>
        {managed.length === 0 ? <p className="mt-2 text-[14px] text-muted">None yet. <Link to="/operator" className="font-semibold text-brand">Add the officials you assist</Link>.</p> : (
          <ul className="mt-3 divide-y divide-line">{managed.map((m) => <li key={m.id} className="flex items-center gap-3 py-2.5"><Avatar name={m.display_name} src={m.photo_url} size={36} status={m.effective_status} /><span className="min-w-0 flex-1 truncate text-[14px] font-medium">{m.display_name}</span><StatusBadge status={m.effective_status} /></li>)}</ul>
        )}
      </Card>
    );
  }
  if (!isOfficial) return null;
  if (!f) return (
    <Card className="mb-6 flex flex-col gap-3 bg-gold-soft p-6 sm:flex-row sm:items-center">
      <p className="flex-1 text-[14px] text-ink-2"><strong className="text-ink">No directory profile linked.</strong> Find your name in the Cabin Directory to use your photo and details here.</p>
      <Link to="/claim-profile"><Button>Find my profile</Button></Link>
    </Card>
  );
  return (
    <Card className="mb-6 overflow-hidden">
      <div className="flex flex-col items-center gap-5 bg-navy p-6 text-white sm:flex-row">
        <Avatar name={f.display_name} src={f.photo_url} size={112} status={f.effective_status} />
        <div className="min-w-0 text-center sm:text-left">
          <p className="eyebrow">Linked directory profile</p>
          <h2 className="mt-1 font-display text-[26px] font-semibold text-white">{f.display_name}</h2>
          <p className="text-[14px] text-white/80">{f.designation}</p>
          <p className="text-[13px] text-white/60">{f.department_name}</p>
          <div className="mt-2"><StatusBadge status={f.effective_status} className="!bg-white" /></div>
        </div>
      </div>
      <dl className="grid gap-4 p-6 text-[14px] sm:grid-cols-2">
        <div><dt className="text-muted">Employee ID</dt><dd className="font-semibold">{ctx?.profile?.identifier}</dd></div>
        <div><dt className="text-muted">Cabin</dt><dd className="font-semibold">{[f.cabin, f.building].filter(Boolean).join(', ') || <span className="inline-flex items-center gap-1 font-normal text-muted"><Building2 className="h-4 w-4" />Not listed</span>}</dd></div>
        {f.public_email && <div><dt className="text-muted">Public email</dt><dd className="inline-flex items-center gap-1.5 font-semibold"><Mail className="h-4 w-4 text-muted" />{f.public_email}</dd></div>}
        {f.qualifications && <div><dt className="text-muted">Qualifications</dt><dd className="font-semibold">{f.qualifications}</dd></div>}
      </dl>
      <div className="border-t border-line p-6">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold"><UserCog className="h-4 w-4 text-muted" /> Operators who can update my status</h3>
        {ops.data?.length ? (
          <ul className="mt-2 divide-y divide-line">{ops.data.map((o) => (
            <li key={o.operator_id} className="flex items-center gap-3 py-2 text-[14px]"><span className="flex-1">{o.full_name} <span className="text-muted">· {o.identifier}</span></span>
              <Button size="sm" variant="ghost" loading={removeOp.isPending && removeOp.variables === o.operator_id} onClick={() => removeOp.mutate(o.operator_id)}>Remove</Button></li>
          ))}</ul>
        ) : <p className="mt-1 text-[13px] text-muted">No operators manage your status.</p>}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line p-6">
        <Link to="/availability"><Button size="sm">Update availability</Button></Link>
        <Link to="/claim-profile"><Button size="sm" variant="secondary">Change linked profile</Button></Link>
        <Button size="sm" variant="ghost" className="!text-st-unavailable" loading={release.isPending} onClick={() => release.mutate()}>Unlink</Button>
      </div>
    </Card>
  );
}

function DeleteAccountCard() {
  const { ctx } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw error;
    },
    onSuccess: async () => {
      await supabase.auth.signOut({ scope: 'local' });
      qc.clear();
      setOpen(false);
      navigate('/', { replace: true });
      toast.success('Your account has been deleted', { description: 'Thanks for using Campus Presence.' });
    },
    onError: (e) => toast.error('Could not delete your account', { description: errorMessage(e) }),
  });
  const p = ctx?.profile;
  const linked = !!ctx?.linked_faculty_id;
  return (
    <Card className="mt-6 border-st-unavailable/30 p-6">
      <h2 className="text-[16px] font-semibold text-st-unavailable">Delete account</h2>
      <p className="mt-1 text-[13.5px] text-ink-2">Permanently delete your Campus Presence account and everything that belongs to it. This cannot be undone.</p>
      <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}><Trash2 className="h-4 w-4" /> Delete my account</Button>
      <Modal open={open} onOpenChange={(o) => !del.isPending && setOpen(o)} title="Are you sure you want to delete your account?">
        <div className="flex gap-3 rounded-xl bg-red-50 p-4 text-[13.5px] text-ink-2">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-st-unavailable" />
          <div>
            <p>The account <strong>{p?.identifier}</strong>{p?.full_name ? <> ({p.full_name})</> : null} will be deleted permanently. You will be signed out and will not be able to sign in with it again.</p>
            <ul className="mt-2 list-disc space-y-0.5 pl-5">
              <li>Your bookmarks, alerts, notifications and settings are removed.</li>
              {linked && <li>Your Cabin Directory profile is unlinked (the public profile itself stays) and your calendar events are deleted.</li>}
              {ctx?.assigned_faculty_ids?.length ? <li>You stop managing the officials on your list.</li> : null}
            </ul>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" disabled={del.isPending} onClick={() => setOpen(false)}>No, keep my account</Button>
          <Button variant="danger" loading={del.isPending} onClick={() => del.mutate()}><Trash2 className="h-4 w-4" /> Yes, delete my account</Button>
        </div>
      </Modal>
    </Card>
  );
}

export function ProfilePage() {
  const { ctx, refreshContext } = useAuth();
  const p = ctx?.profile;
  const { register, handleSubmit, formState } = useForm({ values: { full_name: p?.full_name ?? '', department: p?.department ?? '', academic_year: p?.academic_year ?? '', section: p?.section ?? '', contact_email: p?.contact_email ?? '' } });
  if (!p) return <Spinner />;
  const save = handleSubmit(async (v) => {
    const { error } = await supabase.from('profiles').update({ full_name: v.full_name.trim(), department: v.department || null, academic_year: v.academic_year || null, section: v.section || null, contact_email: v.contact_email || null }).eq('id', p.id);
    if (error) return toast.error(errorMessage(error));
    toast.success('Profile saved');
    refreshContext();
  });
  return (
    <div className="max-w-2xl">
      <PageHeader title="My Profile" />
      <LinkedProfileCard />
      <Card className="p-6">
        <div className="mb-5 grid grid-cols-2 gap-3 text-[14px]">
          <div><p className="text-muted">{p.account_type === 'student' ? 'Roll number' : 'Employee ID'}</p><p className="font-semibold">{p.identifier}</p></div>
          <div><p className="text-muted">Roles</p><p className="font-semibold capitalize">{ctx?.roles.join(', ')}</p></div>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label="Full name" htmlFor="pf-name"><input id="pf-name" className="input" {...register('full_name', { required: true, minLength: 2 })} /></Field>
          {p.account_type === 'student' ? (
            <div className="grid grid-cols-3 gap-3">
              <Field label="Department" htmlFor="pf-d"><input id="pf-d" className="input" {...register('department')} /></Field>
              <Field label="Year" htmlFor="pf-y"><input id="pf-y" className="input" {...register('academic_year')} /></Field>
              <Field label="Section" htmlFor="pf-s"><input id="pf-s" className="input" {...register('section')} /></Field>
            </div>
          ) : <Field label="Department" htmlFor="pf-d"><input id="pf-d" className="input" {...register('department')} /></Field>}
          <Field label="Contact email (optional)" htmlFor="pf-e"><input id="pf-e" type="email" className="input" {...register('contact_email')} /></Field>
          <Button type="submit" loading={formState.isSubmitting}>Save changes</Button>
        </form>
      </Card>
      <DeleteAccountCard />
    </div>
  );
}

export function SettingsPage() {
  const { session } = useAuth();
  const qc = useQueryClient();
  const { data: prefs } = useQuery({
    queryKey: ['prefs'],
    queryFn: async () => (await supabase.from('user_preferences').select('*').maybeSingle()).data as { notify_in_app: boolean; notify_browser: boolean } | null,
  });
  const setPref = async (patch: Record<string, boolean>) => {
    const { error } = await supabase.from('user_preferences').upsert({ user_id: session!.user.id, ...prefs, ...patch, updated_at: new Date().toISOString() });
    if (error) toast.error(errorMessage(error)); else { qc.invalidateQueries({ queryKey: ['prefs'] }); toast.success('Preferences saved'); }
  };
  const { register, handleSubmit, reset, formState } = useForm({ defaultValues: { password: '', confirm: '' } });
  const changePw = handleSubmit(async (v) => {
    if (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) return toast.error('Password must be 8+ characters with letters and numbers');
    if (v.password !== v.confirm) return toast.error('Passwords do not match');
    const { error } = await supabase.auth.updateUser({ password: v.password });
    if (error) return toast.error(errorMessage(error));
    toast.success('Password changed');
    reset();
  });
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Settings" />
      <Card className="p-6">
        <h2 className="text-[16px] font-semibold">Notifications</h2>
        <label className="mt-4 flex items-center justify-between gap-4 text-[14px]"><span>In-app alerts when followed faculty become available</span><input type="checkbox" className="h-5 w-5 accent-[#0F766E]" checked={prefs?.notify_in_app ?? true} onChange={(e) => setPref({ notify_in_app: e.target.checked })} /></label>
        <label className="mt-3 flex items-center justify-between gap-4 text-[14px]"><span>Browser notifications (optional, asks permission)</span><input type="checkbox" className="h-5 w-5 accent-[#0F766E]" checked={prefs?.notify_browser ?? false} onChange={async (e) => {
          if (e.target.checked && typeof Notification !== 'undefined') { const p = await Notification.requestPermission(); if (p !== 'granted') return toast.error('Browser notifications were not allowed'); }
          setPref({ notify_browser: e.target.checked });
        }} /></label>
      </Card>
      <Card className="p-6">
        <h2 className="text-[16px] font-semibold">Change password</h2>
        <form onSubmit={changePw} className="mt-4 space-y-3">
          <Field label="New password" htmlFor="np"><input id="np" type="password" autoComplete="new-password" className="input" {...register('password')} /></Field>
          <Field label="Confirm new password" htmlFor="npc"><input id="npc" type="password" autoComplete="new-password" className="input" {...register('confirm')} /></Field>
          <Button type="submit" loading={formState.isSubmitting}>Update password</Button>
        </form>
      </Card>
    </div>
  );
}
