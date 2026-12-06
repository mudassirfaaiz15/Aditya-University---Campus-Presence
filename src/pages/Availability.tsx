import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { History, Search, Timer, UserPlus } from 'lucide-react';
import { Button, Card, EmptyState, ErrorState, Modal, PageHeader, Spinner, StatusBadge } from '@/components/ui';
import { Avatar, FacultyDialog, ReadOnlyNotice, StatusPickerPanel } from '@/components/faculty/FacultyParts';
import { useDirectory, usePublishStatus, type Faculty } from '@/features/faculty/api';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { STATUS_META, type AvailabilityStatus } from '@/lib/status';
import { durationLabel, formatDateTime, freshness, nextDailyReset } from '@/lib/time';
import { searchScore } from '@/lib/utils';
import { useCanEdit } from './Directory';
import { ClaimProfilePanel } from './ClaimProfile';
import { ProfileSearch } from '@/components/identity/ProfileSearch';
import { useOperatorAssignment } from '@/features/identity/api';

function ResetCountdown() {
  const ms = nextDailyReset().getTime() - Date.now();
  return <span className="inline-flex items-center gap-1.5 text-[13px] text-muted"><Timer className="h-4 w-4" /> Next automatic reset in {durationLabel(ms)} (5:00 PM IST)</span>;
}

/** Inline status control used by officials and operators — identical options for both. */
export function StatusControlCard({ f, compact = false }: { f: Faculty; compact?: boolean }) {
  const publish = usePublishStatus();
  return (
    <Card className="p-5">
      <div className="flex items-start gap-4">
        <Avatar name={f.display_name} src={f.photo_url} size={compact ? 56 : 72} status={f.effective_status} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[17px] font-semibold">{f.display_name}</h3>
          <p className="text-[13px] text-ink-2">{f.designation} · {f.department_name}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2"><StatusBadge status={f.effective_status} /><span className="text-[12px] text-muted">{freshness(f.confirmed_at, f.effective_status === 'unconfirmed')}</span></div>
          {f.effective_status !== 'unconfirmed' && (f.expected_return || f.status_note) && <p className="mt-1 text-[12.5px] text-ink-2">{f.expected_return && `Back by ${f.expected_return}. `}{f.status_note}</p>}
        </div>
      </div>
      <div className="mt-4 border-t border-line pt-3">
        <StatusPickerPanel
          current={f.effective_status}
          busy={publish.isPending}
          onSelect={(s: AvailabilityStatus, note, ret, until) => publish.mutate({ facultyId: f.id, status: s, note, expectedReturn: ret, until })}
          onClear={() => publish.mutate({ facultyId: f.id, status: null })}
          extras={!compact}
        />
      </div>
    </Card>
  );
}

export function UpdateAvailability() {
  const { ctx, isAdmin } = useAuth();
  const { data, isPending, error, refetch } = useDirectory();
  const canEdit = useCanEdit();
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Faculty | null>(null);
  const mine = data?.find((f) => f.id === ctx?.linked_faculty_id);
  const results = useMemo(() => (q.trim().length >= 2 && data ? data.map((f) => ({ f, s: searchScore(f.search_text, f.display_name + ' ' + f.full_name, q) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 8).map((r) => r.f) : []), [q, data]);
  const sel = selected ? data?.find((f) => f.id === selected.id) ?? selected : null;

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  return (
    <div className="max-w-4xl">
      <PageHeader title="Update Availability" description="Your update is saved to the database and shown live to every student and staff member." actions={<Link to="/availability/history"><Button variant="secondary"><History className="h-4 w-4" /> History</Button></Link>} />
      <div className="mb-4"><ResetCountdown /></div>
      {isPending ? <Spinner /> : mine ? (
        <StatusControlCard f={mine} />
      ) : (
        <Card className="p-5 sm:p-6">
          <h3 className="text-[17px] font-semibold">First, find yourself in the Cabin Directory</h3>
          <p className="mb-4 mt-1 text-[14px] text-ink-2">
            Search your name and select your profile. It is linked to Employee ID <strong>{ctx?.profile?.identifier}</strong> and you can set your availability straight away.
            {isAdmin && ' As an administrator you can also update any profile below.'}
          </p>
          <ClaimProfilePanel />
        </Card>
      )}

      <div className="mt-8">
        <h2 className="section-title">Find a faculty profile</h2>
        <p className="text-[13px] text-muted">Search the same live database used by the Cabin Directory.</p>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
          <input className="input !pl-10" placeholder="Search your name…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search faculty profiles" />
        </div>
        <AnimatePresence>
          {results.length > 0 && (
            <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="card mt-2 divide-y divide-line">
              {results.map((f) => (
                <li key={f.id}>
                  <button className="flex w-full items-center gap-3 p-3 text-left hover:bg-subtle" onClick={() => setSelected(f)}>
                    <Avatar name={f.display_name} src={f.photo_url} size={40} status={f.effective_status} />
                    <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold">{f.display_name}</p><p className="truncate text-[12px] text-muted">{f.designation} · {f.department_name}</p></div>
                    {canEdit(f.id) ? <span className="text-[12px] font-semibold text-brand">Update</span> : <span className="text-[12px] text-muted">View</span>}
                  </button>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      {sel && canEdit(sel.id) ? (
        <Modal open onOpenChange={(o) => !o && setSelected(null)} title="Set availability" description={sel.display_name}>
          <StatusControlCard f={sel} compact />
        </Modal>
      ) : sel ? (
        <>
          <FacultyDialog f={sel} open onOpenChange={(o) => !o && setSelected(null)} />
          {sel && <div className="mt-4"><ReadOnlyNotice /></div>}
        </>
      ) : null}
    </div>
  );
}

interface HistoryRow { id: number; action: string; status: AvailabilityStatus | null; note: string | null; expected_return: string | null; actor_name: string | null; actor_role: string | null; expires_at: string | null; created_at: string }

export function HistoryList({ facultyId }: { facultyId: string }) {
  const { data, isPending, error } = useQuery({
    queryKey: ['status-history', facultyId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_faculty_status_history', { p_faculty_id: facultyId, p_limit: 60 });
      if (error) throw error;
      return data as HistoryRow[];
    },
  });
  if (isPending) return <Spinner />;
  if (error) return <ErrorState error={error} />;
  if (!data?.length) return <EmptyState title="No availability history yet" description="Updates and daily resets will appear here." />;
  return (
    <ol className="card divide-y divide-line">
      {data.map((h) => (
        <li key={h.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[14px]">
          {h.status ? <StatusBadge status={h.status} /> : <StatusBadge status="unconfirmed" />}
          <span className="text-ink-2">{h.action === 'set' ? 'Set' : h.action === 'clear' ? 'Cleared' : 'Expired at daily reset'}{h.actor_name ? ` by ${h.actor_name}` : ''}{h.actor_role && h.actor_role !== 'system' ? ` (${h.actor_role === 'self' ? 'official' : h.actor_role})` : ''}</span>
          {h.note && <span className="text-muted">“{h.note}”</span>}
          <span className="ml-auto text-[12px] text-muted">{formatDateTime(h.created_at)}</span>
        </li>
      ))}
    </ol>
  );
}

export function AvailabilityHistory() {
  const { ctx } = useAuth();
  if (!ctx?.linked_faculty_id) return <EmptyState title="No linked faculty profile" description="History is available once your account is linked to your faculty profile." />;
  return (
    <div className="max-w-3xl">
      <PageHeader title="Availability History" description="Every update, clear and daily reset of your status. History is never deleted." />
      <HistoryList facultyId={ctx.linked_faculty_id} />
    </div>
  );
}

function OperatorPicker() {
  const { ctx } = useAuth();
  const assign = useOperatorAssignment();
  const mine = new Set(ctx?.assigned_faculty_ids ?? []);
  return (
    <ProfileSearch placeholder="Search an official’s name…" autoFocus
      onPick={(f) => !mine.has(f.id) && assign.mutate({ facultyId: f.id, add: true })}
      badge={(f) => mine.has(f.id) ? { text: 'Added ✓', tone: 'ok', disabled: true } : { text: assign.isPending && assign.variables?.facultyId === f.id ? 'Adding…' : '+ Add' }} />
  );
}

export function OperatorPage() {
  const { ctx } = useAuth();
  const { data, isPending } = useDirectory();
  const [q, setQ] = useState('');
  const [historyFor, setHistoryFor] = useState<Faculty | null>(null);
  const [adding, setAdding] = useState(false);
  const assign = useOperatorAssignment();
  const assigned = useMemo(() => (data ?? []).filter((f) => ctx?.assigned_faculty_ids?.includes(f.id)).filter((f) => !q || searchScore(f.search_text, f.display_name, q) > 0), [data, ctx, q]);
  const { data: mine } = useQuery({
    queryKey: ['my-status-updates'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_my_status_updates', { p_limit: 15 });
      if (error) throw error;
      return data as { id: number; faculty_name: string; action: string; status: AvailabilityStatus | null; created_at: string }[];
    },
  });
  return (
    <div>
      <PageHeader title="My Assigned Officials" description="Confirm the availability of the officials you assist. Updates publish instantly to everyone." actions={assigned.length > 0 && <Button onClick={() => setAdding(true)}><UserPlus className="h-4 w-4" /> Add official</Button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><ResetCountdown />{(ctx?.assigned_faculty_ids?.length ?? 0) > 3 && <input className="input max-w-xs" placeholder="Filter officials…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter assigned officials" />}</div>
      {isPending ? <Spinner /> : assigned.length === 0 ? (
        q ? <EmptyState title="No officials match your filter" /> : (
          <Card className="p-5 sm:p-6">
            <h3 className="text-[17px] font-semibold">Choose the officials you assist</h3>
            <p className="mb-4 mt-1 text-[14px] text-ink-2">Search their names in the Cabin Directory and add them. You can update their availability straight away — no approval needed. Officials can see who manages their status.</p>
            <OperatorPicker />
          </Card>
        )
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {assigned.map((f) => (
            <div key={f.id}>
              <StatusControlCard f={f} />
              <div className="mt-2 flex items-center justify-between">
                <button className="text-[13px] text-brand hover:underline" onClick={() => setHistoryFor(f)}>View history</button>
                <button className="text-[13px] text-muted hover:text-st-unavailable" onClick={() => assign.mutate({ facultyId: f.id, add: false })}>Remove from my list</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <h2 className="section-title mt-10">My recent updates</h2>
      <ol className="card mt-3 divide-y divide-line">
        {(mine ?? []).length === 0 && <li className="p-4 text-[14px] text-muted">You haven't published any updates yet.</li>}
        {mine?.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[14px]">
            <StatusBadge status={u.status ?? 'unconfirmed'} />
            <span><strong>{u.faculty_name}</strong> — {u.action === 'clear' ? 'cleared' : STATUS_META[u.status ?? 'unconfirmed'].label}</span>
            <span className="ml-auto text-[12px] text-muted">{formatDateTime(u.created_at)}</span>
          </li>
        ))}
      </ol>
      <Modal open={adding} onOpenChange={setAdding} title="Add an official" description="Search the Cabin Directory and add the officials you assist.">
        <OperatorPicker />
      </Modal>
      {historyFor && (
        <Modal open onOpenChange={(o) => !o && setHistoryFor(null)} title="Availability history" description={historyFor.display_name} wide>
          <HistoryList facultyId={historyFor.id} />
        </Modal>
      )}
    </div>
  );
}
