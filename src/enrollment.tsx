import { useState, type FormEvent } from 'react'
import { KeyRound } from 'lucide-react'
import { accountKinds, type AccountKind } from './signin'
import { db, read } from './data'

type DirectoryChoice = { id: number; name: string; department_id: number }
export function Enrollment({
  officials,
  departments,
}: {
  officials: DirectoryChoice[]
  departments: { id: number; name: string }[]
}) {
  const [kind, setKind] = useState<AccountKind>('student')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const departmentsById = new Map(departments.map((row) => [row.id, row.name]))
  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setCode('')
    setError('')
    setBusy(true)
    try {
      const result = await read<string>(
        db.rpc('issue_campus_enrollment', {
          kind,
          campus_identifier: String(fields.get('identifier')),
          display_name: String(fields.get('name')),
          target_official:
            kind === 'student' ? null : Number(fields.get('official')),
          placement_access:
            kind === 'official' && fields.get('placement') === 'on',
        }),
      )
      setCode(result)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="card stack">
      <h2>
        <KeyRound size={19} aria-hidden="true" /> Issue an activation code
      </h2>
      <p>
        Verify the campus ID before sharing its one-time code privately. Codes
        expire after seven days.
      </p>
      <form className="stack" onSubmit={issue}>
        <label>
          Enrollment type
          <select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as AccountKind)
              setCode('')
              setError('')
            }}
            disabled={busy}
          >
            {accountKinds.map((option) => (
              <option key={option.id} value={option.id}>
                {option.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Approved display name
          <input name="name" required minLength={2} maxLength={120} />
        </label>
        <label>
          {kind === 'student' ? 'Approved roll number' : 'Approved employee ID'}
          <input
            name="identifier"
            autoCapitalize="characters"
            required
            minLength={3}
            maxLength={48}
          />
        </label>
        {kind !== 'student' && (
          <label>
            {kind === 'operator'
              ? 'Assigned faculty member'
              : 'Official’s own profile'}
            <select name="official" required>
              <option value="">Select a profile</option>
              {officials.map((official) => (
                <option value={official.id} key={official.id}>
                  {official.name} ·{' '}
                  {departmentsById.get(official.department_id)}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind === 'official' && (
          <label>
            <input name="placement" type="checkbox" /> Allow placement program
            and attendance management
          </label>
        )}
        <button disabled={busy}>
          {busy ? 'Issuing…' : 'Generate activation code'}
        </button>
      </form>
      {code && (
        <div className="activation-result" role="status">
          <strong>One-time activation code</strong>
          <code>{code}</code>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  )
}
