import { CheckCircle2, XCircle, Users, UtensilsCrossed, Plane, HelpCircle, type LucideIcon } from 'lucide-react';

export type AvailabilityStatus = 'available' | 'unavailable' | 'in_meeting' | 'at_lunch' | 'on_leave';
export type EffectiveStatus = AvailabilityStatus | 'unconfirmed';

export const STATUS_META: Record<EffectiveStatus, { label: string; color: string; bg: string; fg: string; icon: LucideIcon; description: string }> = {
  available: { label: 'Available', color: '#16A34A', bg: '#DCFCE7', fg: '#166534', icon: CheckCircle2, description: 'In the cabin and available to meet' },
  unavailable: { label: 'Unavailable', color: '#DC2626', bg: '#FEE2E2', fg: '#991B1B', icon: XCircle, description: 'Not available right now' },
  in_meeting: { label: 'In a meeting', color: '#D97706', bg: '#FEF3C7', fg: '#92400E', icon: Users, description: 'Attending a meeting' },
  at_lunch: { label: 'At lunch', color: '#EA580C', bg: '#FFEDD5', fg: '#9A3412', icon: UtensilsCrossed, description: 'On a lunch break' },
  on_leave: { label: 'On leave', color: '#64748B', bg: '#F1F5F9', fg: '#334155', icon: Plane, description: 'On leave today' },
  unconfirmed: { label: 'Unconfirmed', color: '#94A3B8', bg: '#F8FAFC', fg: '#475569', icon: HelpCircle, description: 'No availability confirmed today' },
};

/** Order of options in the status picker: the four primary options first, then At lunch. */
export const PICKER_STATUSES: AvailabilityStatus[] = ['available', 'unavailable', 'in_meeting', 'on_leave', 'at_lunch'];
export const FILTER_STATUSES: EffectiveStatus[] = ['available', 'unavailable', 'in_meeting', 'at_lunch', 'on_leave', 'unconfirmed'];

/** Client-side mirror of public.effective_status — expiry is enforced server-side too. */
export function effectiveStatus(status: AvailabilityStatus | null | undefined, expiresAt: string | null | undefined, now = Date.now()): EffectiveStatus {
  if (!status || !expiresAt || new Date(expiresAt).getTime() <= now) return 'unconfirmed';
  return status;
}

export const ATTENDANCE_META = {
  present: { label: 'Present', color: '#16A34A', bg: '#DCFCE7', fg: '#166534' },
  absent: { label: 'Absent', color: '#DC2626', bg: '#FEE2E2', fg: '#991B1B' },
  unmarked: { label: 'Unmarked', color: '#94A3B8', bg: '#F1F5F9', fg: '#475569' },
} as const;
