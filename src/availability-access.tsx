import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react'
import { db, read } from './data'
import { useQuery } from './query'

type Link = { official_id: number }
type AccessData = { ownId: number | null; assignedIds: number[] }
type Preview = { officialId: number; status: string; expiresAt: string }
type PreviewState = { key: string; value: Preview | null }

const AccessContext = createContext<
  | (ReturnType<typeof useAccessState> & {
      preview: Preview | null
      setPreview: (officialId: number, status: string) => void
    })
  | null
>(null)

function useAccessState(userId?: string, assistant = false) {
  return useQuery<AccessData>(
    async () => {
      if (!userId) return { ownId: null, assignedIds: [] }
      const [own, assigned] = await Promise.all([
        read<Link | null>(
          db
            .from('official_accounts')
            .select('official_id')
            .eq('user_id', userId)
            .maybeSingle(),
        ),
        assistant
          ? read<Link[]>(
              db
                .from('assistant_assignments')
                .select('official_id')
                .eq('user_id', userId),
            )
          : Promise.resolve([]),
      ])
      return {
        ownId: own?.official_id ?? null,
        assignedIds: assigned.map((row) => row.official_id),
      }
    },
    'availability-access-' + (userId ?? 'guest') + '-' + assistant,
  )
}

function campusCutoff() {
  const istOffset = 330 * 60_000
  const now = new Date(Date.now() + istOffset)
  const cutoff = new Date(now)
  cutoff.setUTCHours(17, 0, 0, 0)
  if (now >= cutoff) cutoff.setUTCDate(cutoff.getUTCDate() + 1)
  if (cutoff.getUTCDay() === 0) cutoff.setUTCDate(cutoff.getUTCDate() + 1)
  return new Date(cutoff.getTime() - istOffset).toISOString()
}

export function AvailabilityAccessProvider({
  userId,
  assistant,
  children,
}: PropsWithChildren<{ userId?: string; assistant: boolean }>) {
  const access = useAccessState(userId, assistant)
  const key = userId ? 'campus-presence-preview-' + userId : ''
  const [saved, setSaved] = useState<PreviewState>({ key: '', value: null })
  const preview = saved.key === key ? saved.value : null

  useEffect(() => {
    let value: Preview | null = null
    if (key) {
      try {
        const stored = JSON.parse(
          window.sessionStorage.getItem(key) ?? 'null',
        ) as Preview | null
        if (stored && Date.parse(stored.expiresAt) > Date.now()) value = stored
      } catch {
        /* The picker still works with browser storage disabled. */
      }
    }
    setSaved({ key, value })
  }, [key])

  useEffect(() => {
    if (!preview) return
    const timer = window.setTimeout(
      () =>
        setSaved((current) =>
          current.key === key ? { key, value: null } : current,
        ),
      Math.max(0, Date.parse(preview.expiresAt) - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [key, preview])

  function setPreview(officialId: number, status: string) {
    if (!key) return
    const value =
      status === 'unconfirmed'
        ? null
        : { officialId, status, expiresAt: campusCutoff() }
    setSaved({ key, value })
    try {
      if (value) window.sessionStorage.setItem(key, JSON.stringify(value))
      else window.sessionStorage.removeItem(key)
    } catch {
      /* Keep the current preview in memory. */
    }
  }

  return (
    <AccessContext.Provider value={{ ...access, preview, setPreview }}>
      {children}
    </AccessContext.Provider>
  )
}

export function useAvailabilityAccess() {
  const value = useContext(AccessContext)
  if (!value) throw new Error('Availability access provider is missing')
  const editableIds = useMemo(
    () => new Set([...(value.data?.assignedIds ?? []), value.data?.ownId]),
    [value.data],
  )
  return { ...value, editableIds }
}
