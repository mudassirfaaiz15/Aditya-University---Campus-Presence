import {
  createContext,
  useContext,
  useMemo,
  type PropsWithChildren,
} from 'react'
import { db, read } from './data'
import { useQuery } from './query'

type Link = { official_id: number }
type AccessData = {
  ownId: number | null
  assignedIds: number[]
  requestedId: number | null
}

const AccessContext = createContext<ReturnType<typeof useAccessState> | null>(
  null,
)

function useAccessState(userId?: string, assistant = false) {
  return useQuery<AccessData>(
    async () => {
      if (!userId) return { ownId: null, assignedIds: [], requestedId: null }
      const [own, assigned, request] = await Promise.all([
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
        read<{ requested_official_id: number | null } | null>(
          db
            .from('campus_registration_requests')
            .select('requested_official_id')
            .eq('user_id', userId)
            .is('approved_at', null)
            .maybeSingle(),
        ),
      ])
      return {
        ownId: own?.official_id ?? null,
        assignedIds: assigned.map((row) => row.official_id),
        requestedId: request?.requested_official_id ?? null,
      }
    },
    'availability-access-' + (userId ?? 'guest') + '-' + assistant,
  )
}

export function AvailabilityAccessProvider({
  userId,
  assistant,
  children,
}: PropsWithChildren<{ userId?: string; assistant: boolean }>) {
  const access = useAccessState(userId, assistant)
  return (
    <AccessContext.Provider value={access}>{children}</AccessContext.Provider>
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
