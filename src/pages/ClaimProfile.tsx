import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { BadgeCheck, Building2 } from 'lucide-react';
import { Button, Card, Modal } from '@/components/ui';
import { Avatar } from '@/components/faculty/FacultyParts';
import { ProfileSearch } from '@/components/identity/ProfileSearch';
import { useAuth } from '@/contexts/AuthContext';
import { useClaimedIds, useClaimProfile } from '@/features/identity/api';
import { useFacultyMap, type Faculty } from '@/features/faculty/api';

/** Inline "find yourself in the directory" panel for officials who haven't linked a profile yet. */
export function ClaimProfilePanel({ onDone }: { onDone?: () => void }) {
  const { ctx } = useAuth();
  const { data: claimed } = useClaimedIds();
  const claim = useClaimProfile();
  const [pick, setPick] = useState<Faculty | null>(null);
  return (
    <>
      <ProfileSearch autoFocus onPick={setPick}
        badge={(f) => f.id === ctx?.linked_faculty_id ? { text: 'Your profile', tone: 'ok', disabled: true }
          : claimed?.has(f.id) ? { text: 'Already linked', tone: 'muted', disabled: true }
          : { text: 'This is me →' }} />
      <Modal open={!!pick} onOpenChange={(o) => !o && setPick(null)} title="Is this you?" description="Linking makes this directory profile yours.">
        {pick && (
          <div>
            <div className="flex items-center gap-4 rounded-xl bg-canvas p-4">
              <Avatar name={pick.display_name} src={pick.photo_url} size={72} status={pick.effective_status} />
              <div className="min-w-0">
                <p className="text-[17px] font-semibold">{pick.display_name}</p>
                <p className="text-[13px] text-ink-2">{pick.designation}</p>
                <p className="text-[13px] text-muted">{pick.department_name}</p>
                {(pick.cabin || pick.building) && <p className="mt-1 inline-flex items-center gap-1 text-[12.5px] text-muted"><Building2 className="h-3.5 w-3.5" />{[pick.cabin, pick.building].filter(Boolean).join(', ')}</p>}
              </div>
            </div>
            <p className="mt-4 text-[13.5px] text-ink-2">
              This profile will be linked to Employee ID <strong>{ctx?.profile?.identifier}</strong>. Its photo and details become your account’s profile, and only you (and operators you allow) can change its status. The link is recorded in the audit log.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPick(null)}>Not me</Button>
              <Button loading={claim.isPending} onClick={() => claim.mutate(pick.id, { onSuccess: () => { setPick(null); onDone?.(); } })}>
                <BadgeCheck className="h-4 w-4" /> Yes, this is me
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

export default function ClaimProfilePage() {
  const { ctx, isOfficial } = useAuth();
  const navigate = useNavigate();
  const byId = useFacultyMap();
  const linked = ctx?.linked_faculty_id ? byId.get(ctx.linked_faculty_id) : undefined;

  return (
    <div className="mx-auto max-w-2xl py-2">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <p className="eyebrow">Official account setup</p>
        <h1 className="mt-2 font-display text-[30px] font-semibold leading-tight sm:text-[36px]">Find yourself in the Cabin Directory</h1>
        <p className="mt-2 text-[15px] text-ink-2">Search your name and select your profile. It becomes your profile — photo, designation and cabin — and you can update your availability straight away. No approval needed.</p>
      </motion.div>

      {!isOfficial ? (
        <Card className="mt-6 p-5 text-[14px] text-ink-2">Only official accounts link a faculty profile. Operators choose the officials they assist on <Link to="/operator" className="font-semibold text-brand">My Assigned Officials</Link>.</Card>
      ) : (
        <>
          {linked && (
            <Card className="mt-6 flex items-center gap-4 p-4">
              <Avatar name={linked.display_name} src={linked.photo_url} size={52} status={linked.effective_status} />
              <div className="min-w-0 flex-1"><p className="text-[12px] font-semibold uppercase tracking-wide text-st-available">Currently linked</p><p className="truncate font-semibold">{linked.display_name}</p></div>
              <Button size="sm" onClick={() => navigate('/availability')}>Update availability</Button>
            </Card>
          )}
          <div className="mt-6"><ClaimProfilePanel onDone={() => navigate('/availability')} /></div>
          <p className="mt-6 text-[12.5px] text-muted">Can’t find your name? The directory comes from the university’s public faculty pages. You can still use Campus Presence; ask the administrator to add your profile.</p>
        </>
      )}
    </div>
  );
}
