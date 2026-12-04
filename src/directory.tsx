import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react'
import { db, read, type Official } from './data'

export const statuses: Record<string, string> = {
  available: 'Available in cabin',
  meeting: 'In a meeting',
  lunch: 'At lunch',
  leave: 'On leave',
  unavailable: 'Unavailable',
  unconfirmed: 'Unconfirmed',
}
function useDirectorySnapshot(enabled: boolean) {
  const [rows, setRows] = useState<Official[] | null>(null)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [clock, setClock] = useState(Date.now())
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let mounted = true
    let request = 0
    async function refresh() {
      const current = ++request
      try {
        const next = await read<Official[]>(db.rpc('campus_directory'))
        if (mounted && request === current) {
          setRows(next)
          setError('')
          setClock(Date.now())
        }
      } catch (err) {
        if (mounted && request === current) setError((err as Error).message)
      }
    }
    const channel = db
      .channel('cabin-directory')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cabin_feed' },
        refresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'officials' },
        refresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'departments' },
        refresh,
      )
      .subscribe((status) => {
        if (mounted) {
          setConnected(status === 'SUBSCRIBED')
          if (status === 'SUBSCRIBED') void refresh()
        }
      })
    void refresh()
    const interval = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => {
      mounted = false
      window.clearInterval(interval)
      window.removeEventListener('focus', refresh)
      void db.removeChannel(channel)
    }
  }, [enabled, revision])
  useEffect(() => {
    const future =
      rows
        ?.map((row) => Date.parse(row.expires_at ?? ''))
        .filter((time) => time > clock) ?? []
    if (!future.length) return
    const timer = window.setTimeout(
      () => setClock(Date.now()),
      Math.max(1, Math.min(...future) - Date.now() + 10),
    )
    return () => window.clearTimeout(timer)
  }, [rows, clock])
  return {
    rows: rows?.map((row) =>
      row.expires_at && Date.parse(row.expires_at) <= clock
        ? { ...row, status: 'unconfirmed', note: null, expected_return: null }
        : row,
    ),
    error,
    connected,
    reload: () => setRevision((value) => value + 1),
  }
}
const DirectoryContext = createContext<ReturnType<
  typeof useDirectorySnapshot
> | null>(null)
export function DirectoryProvider({
  enabled,
  children,
}: PropsWithChildren<{ enabled: boolean }>) {
  const value = useDirectorySnapshot(enabled)
  return (
    <DirectoryContext.Provider value={value}>
      {children}
    </DirectoryContext.Provider>
  )
}
export function useDirectory() {
  const value = useContext(DirectoryContext)
  if (!value) throw new Error('Directory provider is missing')
  return value
}
