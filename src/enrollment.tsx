import { useState, type FormEvent } from 'react'
import { db, read } from './data'
import { useQuery } from './query'
import type { AccountKind } from './signin'

type Profile = { id: number; name: string; department_id: number }
type Request = {
  user_id: string
  kind: AccountKind
  campus_id: string
  requested_at: string
  requested_official_id: number | null
}

export function Enrollment({
  officials,
  departments,
}: {
  officials: Profile[]
  departments: { id: number; name: string }[]
}) {
  const queue = useQuery(
    () =>
      read<Request[]>(
        db
          .from('campus_registration_requests')
          .select('user_id,kind,campus_id,requested_at,requested_official_id')
          .is('approved_at', null)
          .order('requested_at'),
      ),
    'registration-requests',
  )
  const [selected, setSelected] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const request = queue.data?.find((row) => row.user_id === selected)
  const byDepartment = new Map(departments.map((row) => [row.id, row.name]))
  async function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!request) return
    const values = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await read(
        db.rpc('approve_campus_registration', {
          request_user: request.user_id,
          target_official:
            request.kind === 'student' ? null : Number(values.get('profile')),
          placement_access:
            request.kind === 'official' && values.get('placement') === 'on',
        }),
      )
      setMessage('Access approved for ' + request.campus_id + '.')
      setSelected('')
      queue.refresh()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="card stack">
      <h2>Staff assignments</h2>
      <p>
        Verify the employee ID before linking access to a real faculty profile.
      </p>
      {queue.error && (
        <p role="alert" className="error">
          {queue.error}
        </p>
      )}
      {!queue.data && !queue.error && <p role="status">Loading requests…</p>}
      {queue.data?.length === 0 && (
        <p>No staff accounts waiting for a profile link.</p>
      )}
      {!!queue.data?.length && (
        <form className="stack" onSubmit={approve}>
          <label>
            Unlinked staff account
            <select
              value={selected}
              disabled={busy}
              required
              onChange={(event) => {
                setSelected(event.target.value)
                setError('')
                setMessage('')
              }}
            >
              <option value="">Select a request</option>
              {queue.data.map((row) => (
                <option key={row.user_id} value={row.user_id}>
                  {row.campus_id} · {row.kind}
                </option>
              ))}
            </select>
          </label>
          {request && (
            <fieldset key={request.user_id} className="stack approval-fields">
              {request.kind !== 'student' && (
                <label>
                  {request.kind === 'official'
                    ? 'Official’s own profile'
                    : 'Assigned faculty member'}
                  <select
                    name="profile"
                    required
                    defaultValue={request.requested_official_id ?? ''}
                  >
                    <option value="">Select a profile</option>
                    {officials.map((official) => (
                      <option value={official.id} key={official.id}>
                        {official.name} ·{' '}
                        {byDepartment.get(official.department_id)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {request.kind === 'official' && (
                <label>
                  <input name="placement" type="checkbox" /> Allow placement and
                  attendance management
                </label>
              )}
              <button disabled={busy}>
                {busy ? 'Approving…' : 'Confirm assignment'}
              </button>
            </fieldset>
          )}
        </form>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  )
}
