import { useRef, useState } from 'react'
import { Clock3, Radio, Search, UserRound, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { campusTime, db, read, type Official } from './data'
import { statuses, useDirectory } from './directory'
import { useAvailabilityAccess } from './availability-access'
import { useMutation, useQuery } from './query'

const choices = ['unavailable', 'available', 'meeting', 'leave'] as const
const staffStatus = {
  unavailable: 'Unavailable',
  available: 'Available',
  meeting: 'In a meeting',
  leave: 'On leave',
}
const searchKey = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]/g, '')
type History = {
  id: number
  official_id: number
  status: string
  confirmed_at: string
}

function Dot({ status }: { status: string }) {
  return <span className={'presence-dot dot-' + status} aria-hidden="true" />
}

function StatusPicker({
  official,
  onSave,
}: {
  official: Official
  onSave?: () => void
}) {
  const directory = useDirectory()
  const save = useMutation()
  const locked = official.status !== 'unconfirmed'

  function update(status: string) {
    void save.run(async () => {
      await read(
        db
          .from('cabin_status_updates')
          .insert({ official_id: official.id, status }),
      )
      directory.reload()
      onSave?.()
      return status === 'unconfirmed' ? 'Status cleared.' : 'Status updated.'
    })
  }

  return (
    <div className="stack status-picker">
      <div className="presence-current">
        <Dot status={official.status} />
        <strong>{statuses[official.status] ?? 'Unconfirmed'}</strong>
      </div>
      {locked && (
        <p className="presence-expiry">
          <Clock3 size={16} aria-hidden="true" />{' '}
          {official.expires_at
            ? 'Resets ' + campusTime(official.expires_at) + ' IST.'
            : 'Status is locked.'}{' '}
          Clear it to make a change.
        </p>
      )}
      <div className="presence-options" aria-label="Availability options">
        {choices.map((status) => (
          <button
            type="button"
            key={status}
            className="secondary"
            disabled={locked || save.busy}
            onClick={() => update(status)}
          >
            <Dot status={status} />
            {staffStatus[status]}
          </button>
        ))}
      </div>
      {locked && (
        <button
          type="button"
          className="secondary presence-clear"
          disabled={save.busy}
          onClick={() => update('unconfirmed')}
        >
          Clear status
        </button>
      )}
      {save.notice}
    </div>
  )
}

export function Availability({
  userId,
  canRequest,
}: {
  userId: string
  canRequest: boolean
}) {
  const directory = useDirectory()
  const access = useAvailabilityAccess()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const claim = useMutation()
  const history = useQuery(
    () =>
      read<History[]>(
        db
          .from('cabin_status_updates')
          .select('id,official_id,status,confirmed_at')
          .eq('actor', userId)
          .order('confirmed_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(12),
      ),
    'presence-history-' + userId,
  )
  const term = searchKey(query)
  const all = directory.rows ?? []
  const selectedOfficial = all.find((row) => row.id === selected)
  const linked = all.filter((row) => access.editableIds.has(row.id))
  const matches = term
    ? all.filter((row) => searchKey(row.name).includes(term))
    : linked
  const chosenIsEditable = selected !== null && access.editableIds.has(selected)
  const canClaim =
    canRequest && access.data !== null && access.data.ownId === null
  const requested = all.find((row) => row.id === access.data?.requestedId)

  function open(id: number) {
    setSelected(id)
    dialog.current?.showModal()
  }

  return (
    <>
      <div className="page-title">
        <p>Cabin status</p>
        <h1>Update availability</h1>
        <span>Find your faculty profile or choose an assigned official.</span>
      </div>
      <section className="card stack availability-panel">
        <div className="section-heading">
          <div>
            <h2>Find faculty</h2>
            <p>
              <Clock3 size={16} aria-hidden="true" /> Status resets at 5 pm IST,
              Monday to Saturday.
            </p>
          </div>
          <button type="button" className="secondary" onClick={access.refresh}>
            Refresh assignments
          </button>
        </div>
        <label>
          Search by faculty name
          <span className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              value={query}
              type="search"
              placeholder="Enter a name from the Cabin Directory"
              onChange={(event) => setQuery(event.target.value)}
            />
          </span>
        </label>
        {requested && !access.data?.ownId && (
          <p role="status">
            Profile link requested for <strong>{requested.name}</strong>. An
            administrator can verify the link.
          </p>
        )}
        {(directory.error || access.error) && (
          <p className="error" role="alert">
            {directory.error || access.error}
          </p>
        )}
        {!directory.rows && !directory.error && (
          <p role="status">Loading faculty…</p>
        )}
        {directory.rows && matches.length === 0 && (
          <p>
            {term
              ? 'No faculty matched this name.'
              : 'Search for a name to view a profile or request access to your own.'}
          </p>
        )}
        {matches.length > 0 && (
          <ul className="availability-results">
            {matches.slice(0, 12).map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="availability-result"
                  onClick={() => open(row.id)}
                >
                  <span>
                    <strong>{row.name}</strong>
                    <small>
                      {row.designation} · {row.department}
                    </small>
                  </span>
                  <span className={'pill ' + row.status}>
                    {statuses[row.status] ?? 'Unconfirmed'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {matches.length > 12 && (
          <small>
            Showing 12 of {matches.length} matches. Add more of the name to
            narrow the results.
          </small>
        )}
      </section>
      <section className="card stack">
        <h2>My recent updates</h2>
        {history.error && (
          <p className="error" role="alert">
            {history.error}
          </p>
        )}
        {history.data?.length === 0 && <p>No updates yet.</p>}
        {!!history.data?.length && (
          <ul className="presence-history">
            {history.data.map((entry) => (
              <li key={entry.id}>
                <strong>
                  {all.find((row) => row.id === entry.official_id)?.name ??
                    'Faculty'}
                </strong>
                <span>
                  {statuses[entry.status]} · {campusTime(entry.confirmed_at)}{' '}
                  IST
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <dialog
        ref={dialog}
        className="profile-dialog availability-dialog"
        aria-label="Faculty availability"
        onClose={() => setSelected(null)}
      >
        {selectedOfficial && (
          <div className="stack">
            <div className="presence-dialog-heading">
              <div>
                <h2>{selectedOfficial.name}</h2>
                <p>{selectedOfficial.designation}</p>
              </div>
              <form method="dialog">
                <button
                  className="secondary icon-button"
                  aria-label="Close availability"
                >
                  <X size={20} />
                </button>
              </form>
            </div>
            {chosenIsEditable ? (
              <StatusPicker
                key={selectedOfficial.id}
                official={selectedOfficial}
                onSave={history.refresh}
              />
            ) : (
              <>
                <div className="presence-current">
                  <Dot status={selectedOfficial.status} />
                  {statuses[selectedOfficial.status]}
                </div>
                {canClaim ? (
                  <div className="stack">
                    <p>
                      Request a link to this profile if it is yours. A campus
                      administrator verifies the account before enabling status
                      changes.
                    </p>
                    <button
                      disabled={
                        claim.busy ||
                        access.data?.requestedId === selectedOfficial.id
                      }
                      onClick={() => {
                        void claim.run(async () => {
                          await read(
                            db.rpc('request_official_profile', {
                              target_official: selectedOfficial.id,
                            }),
                          )
                          access.refresh()
                          return 'Profile link requested.'
                        })
                      }}
                    >
                      {access.data?.requestedId === selectedOfficial.id
                        ? 'Link requested'
                        : 'Request this profile'}
                    </button>
                    {claim.notice}
                  </div>
                ) : (
                  <p>This profile is outside your status assignments.</p>
                )}
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  )
}

export function AccountMenu({
  displayName,
  role,
  staff,
  signOut,
}: {
  displayName: string
  role: string
  staff: boolean
  signOut: () => void
}) {
  const access = useAvailabilityAccess()
  const directory = useDirectory()
  const dialog = useRef<HTMLDialogElement>(null)
  const own = directory.rows?.find((row) => row.id === access.data?.ownId)
  const name = own?.name ?? displayName
  const initials = name
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
  return (
    <>
      <button
        type="button"
        className="account-trigger"
        aria-label={
          own ? 'Account menu, ' + statuses[own.status] : 'Account menu'
        }
        onClick={() => {
          if (staff) access.refresh()
          dialog.current?.showModal()
        }}
      >
        <span className="account-avatar" aria-hidden="true">
          {initials || <UserRound size={20} />}{' '}
          {own && <Dot status={own.status} />}
        </span>
      </button>
      <dialog
        ref={dialog}
        className="profile-dialog account-dialog"
        aria-label="Your account"
      >
        <div className="stack">
          <div className="presence-dialog-heading">
            <div>
              <h2>{name}</h2>
              <p>{role}</p>
            </div>
            <form method="dialog">
              <button
                className="secondary icon-button"
                aria-label="Close account menu"
              >
                <X size={20} />
              </button>
            </form>
          </div>
          {own && <StatusPicker key={own.id} official={own} />}
          {staff && (
            <Link
              className="account-availability-link"
              to="/assignments"
              onClick={() => dialog.current?.close()}
            >
              <Radio size={16} aria-hidden="true" /> Update availability
            </Link>
          )}
          <button
            className="secondary"
            onClick={() => {
              dialog.current?.close()
              signOut()
            }}
          >
            Sign out
          </button>
        </div>
      </dialog>
    </>
  )
}
