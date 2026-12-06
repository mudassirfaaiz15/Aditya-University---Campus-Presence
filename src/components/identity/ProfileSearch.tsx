import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search } from 'lucide-react';
import { Avatar } from '@/components/faculty/FacultyParts';
import { useDirectory, type Faculty } from '@/features/faculty/api';
import { searchScore, cn } from '@/lib/utils';

/** Search the live cabin directory and pick a profile. */
export function ProfileSearch({ placeholder = 'Search your name…', onPick, badge, autoFocus }: {
  placeholder?: string;
  onPick: (f: Faculty) => void;
  /** Right-hand label per result; return `disabled` to block picking it. */
  badge?: (f: Faculty) => { text: string; tone?: 'brand' | 'muted' | 'ok'; disabled?: boolean };
  autoFocus?: boolean;
}) {
  const { data, isPending } = useDirectory();
  const [q, setQ] = useState('');
  const results = useMemo(() => (q.trim().length >= 2 && data
    ? data.map((f) => ({ f, s: searchScore(f.search_text, `${f.display_name} ${f.full_name}`, q) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 8).map((r) => r.f)
    : []), [q, data]);

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <input className="input !rounded-full !py-3 !pl-12 !text-[15px]" placeholder={placeholder} value={q} autoFocus={autoFocus}
          onChange={(e) => setQ(e.target.value)} aria-label="Search the cabin directory" />
      </div>
      {isPending && <p className="mt-3 text-[13px] text-muted">Loading the directory…</p>}
      {q.trim().length >= 2 && !isPending && results.length === 0 && (
        <p className="mt-3 text-[13px] text-muted">No profile matches “{q}”. Try your surname or department.</p>
      )}
      <AnimatePresence>
        {results.length > 0 && (
          <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="card mt-3 divide-y divide-line overflow-hidden">
            {results.map((f) => {
              const b = badge?.(f);
              return (
                <li key={f.id}>
                  <button type="button" disabled={b?.disabled} onClick={() => onPick(f)}
                    className="flex w-full items-center gap-3 p-3 text-left transition hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent">
                    <Avatar name={f.display_name} src={f.photo_url} size={48} status={f.effective_status} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-semibold">{f.display_name}</p>
                      <p className="truncate text-[12.5px] text-muted">{f.designation}{f.department_name ? ` · ${f.department_name}` : ''}</p>
                    </div>
                    {b && <span className={cn('shrink-0 text-[12.5px] font-semibold', b.tone === 'muted' ? 'text-muted' : b.tone === 'ok' ? 'text-st-available' : 'text-brand')}>{b.text}</span>}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
