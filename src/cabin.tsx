import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { motionEase } from './portal-motion'
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  MapPin,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react'
import { useQuery } from './query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  campusTime,
  db,
  read,
  type Official,
  type FacultyProfile,
} from './data'

export const statuses: Record<string, string> = {
  available: 'Available in cabin',
  meeting: 'In a meeting',
  lunch: 'At lunch',
  leave: 'On leave',
  unavailable: 'Unavailable',
  unconfirmed: 'Unconfirmed',
}
function useDirectory() {
  const [rows, setRows] = useState<Official[] | null>(null)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [clock, setClock] = useState(Date.now())
  const [revision, setRevision] = useState(0)
  useEffect(() => {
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
  }, [revision])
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
export function Cabin() {
  const reduceMotion = useReducedMotion()
  const { rows, error, connected, reload } = useDirectory()
  const profiles = useQuery(
    () =>
      read<FacultyProfile[]>(
        db
          .from('officials')
          .select(
            'id,source_url,qualification,experience,photo_url,profile_url,research_url,website_url,linkedin_url',
          )
          .not('source_key', 'is', null)
          .order('id'),
      ),
    'faculty-directory-profiles',
  )
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [detailId, setDetailId] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const toolbar = useRef<HTMLElement>(null)
  const profileMap = new Map(
    profiles.data?.map((profile) => [profile.id, profile]),
  )
  const byDepartment = [...new Set(rows?.map((row) => row.department))].sort()
  const normalized = query.toLowerCase().trim()
  const result = rows?.filter(
    (row) =>
      (!department || row.department === department) &&
      (!status || row.status === status) &&
      [
        row.name,
        row.designation,
        row.department,
        profileMap.get(row.id)?.qualification,
      ]
        .join(' ')
        .toLowerCase()
        .includes(normalized),
  )
  const active = result?.filter((row) => row.status === 'available').length ?? 0
  const confirmed =
    result?.filter((row) => row.status !== 'unconfirmed').length ?? 0
  const pageSize = 12
  const pageCount = Math.max(1, Math.ceil((result?.length ?? 0) / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visible = result?.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )
  const detail = rows?.find((row) => row.id === detailId)
  const detailProfile = detail ? profileMap.get(detail.id) : undefined
  function openProfile(id: number) {
    setDetailId(id)
    dialog.current?.showModal()
  }
  function changePage(next: number) {
    setPage(next)
    toolbar.current?.scrollIntoView({ block: 'start' })
  }
  return (
    <>
      <section className="directory-hero">
        <div className="directory-hero-copy">
          <p className="overline">
            <MapPin size={15} aria-hidden="true" /> Faculty & campus offices
          </p>
          <h1>
            Cabin Directory<span>.</span>
          </h1>
          <p>
            Find your faculty and check their latest confirmed availability
            before you visit.
          </p>
          <a href="#faculty-search" className="button-link">
            Find faculty <ArrowDownRight size={18} aria-hidden="true" />
          </a>
        </div>
        <img
          src="/campus.webp"
          width="900"
          height="600"
          alt="Aditya University campus"
        />
      </section>
      <div className="directory-stats" aria-label="Directory totals">
        <div>
          <Users size={22} aria-hidden="true" />
          <strong>{result?.length ?? '—'}</strong>
          <span>Matching profiles</span>
        </div>
        <div>
          <CheckCircle2 size={22} aria-hidden="true" />
          <strong>{rows ? active : '—'}</strong>
          <span>Available in cabin</span>
        </div>
        <div>
          <Clock3 size={22} aria-hidden="true" />
          <strong>{rows ? confirmed : '—'}</strong>
          <span>Current confirmations</span>
        </div>
      </div>
      <section className="directory-panel" id="faculty-search" ref={toolbar}>
        <div className="section-heading">
          <div>
            <h2>Find an official</h2>
            <span
              className={'live-label ' + (connected ? 'live-on' : '')}
              role="status"
            >
              <i aria-hidden="true" />
              {connected
                ? 'Live updates connected'
                : 'Refreshing every 30 seconds'}
            </span>
          </div>
          <button className="secondary" onClick={reload}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh directory
          </button>
        </div>
        <div className="directory-filters">
          <label>
            Search faculty
            <span className="search-field">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setPage(1)
                }}
                placeholder="Name, designation or department"
              />
            </span>
          </label>
          <label>
            Department
            <select
              value={department}
              onChange={(event) => {
                setDepartment(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All departments</option>
              {byDepartment.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Cabin status
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              {Object.entries(statuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {profiles.error && (
          <p className="error" role="alert">
            Faculty details could not be loaded. {profiles.error}
          </p>
        )}
        {!result && !error && <p role="status">Loading officials…</p>}
        {result?.length === 0 && (
          <p>No matching officials. Try another search or filter.</p>
        )}
        <div className="faculty-grid">
          {visible?.map((row) => {
            const profile = profileMap.get(row.id)
            return (
              <m.article
                className="card faculty-card"
                key={row.id}
                initial={reduceMotion ? false : { opacity: 0.78, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.22 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.27,
                  ease: motionEase,
                }}
              >
                <div className="faculty-card-top">
                  <Portrait name={row.name} url={profile?.photo_url} />
                  <span className={'pill ' + row.status}>
                    {statuses[row.status]}
                  </span>
                </div>
                <h3>{row.name}</h3>
                <p className="faculty-designation">{row.designation}</p>
                <p className="faculty-department">{row.department}</p>
                {row.cabin && (
                  <p className="faculty-location">
                    <MapPin size={14} aria-hidden="true" />
                    {row.cabin}
                  </p>
                )}
                {row.confirmed_at && row.status !== 'unconfirmed' && (
                  <small>Confirmed {campusTime(row.confirmed_at)} IST</small>
                )}
                <button
                  className="profile-button"
                  onClick={() => openProfile(row.id)}
                >
                  View profile <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </m.article>
            )
          })}
        </div>
        {pageCount > 1 && (
          <nav className="pager" aria-label="Faculty directory pages">
            <button
              className="secondary"
              disabled={currentPage === 1}
              onClick={() => changePage(currentPage - 1)}
            >
              Previous
            </button>
            <span>
              Page {currentPage} of {pageCount}
            </span>
            <button
              className="secondary"
              disabled={currentPage === pageCount}
              onClick={() => changePage(currentPage + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </section>
      <dialog
        ref={dialog}
        className="profile-dialog"
        aria-labelledby="faculty-profile-label"
        onClose={() => setDetailId(null)}
      >
        {detail && (
          <>
            <div className="faculty-card-top">
              <Portrait name={detail.name} url={detailProfile?.photo_url} />
              <span className={'pill ' + detail.status}>
                {statuses[detail.status]}
              </span>
            </div>
            <h2 id="faculty-profile-label">{detail.name}</h2>
            <p>
              {detail.designation} · {detail.department}
            </p>
            <dl className="profile-details">
              {detailProfile?.qualification && (
                <div>
                  <dt>Qualification</dt>
                  <dd>{detailProfile.qualification}</dd>
                </div>
              )}
              {detailProfile?.experience && (
                <div>
                  <dt>Experience</dt>
                  <dd>{detailProfile.experience}</dd>
                </div>
              )}
              <div>
                <dt>Cabin</dt>
                <dd>
                  {detail.cabin ?? 'Cabin location has not been published.'}
                </dd>
              </div>
              {detail.confirmed_at && (
                <div>
                  <dt>Last confirmed</dt>
                  <dd>{campusTime(detail.confirmed_at)} IST</dd>
                </div>
              )}
              {detail.note && (
                <div>
                  <dt>Status note</dt>
                  <dd>{detail.note}</dd>
                </div>
              )}
              {detail.expected_return && (
                <div>
                  <dt>Expected back</dt>
                  <dd>{campusTime(detail.expected_return)} IST</dd>
                </div>
              )}
            </dl>
            <div className="profile-links">
              {(
                [
                  [detailProfile?.source_url, 'Department page'],
                  [detailProfile?.profile_url, 'Official profile PDF'],
                  [detailProfile?.research_url, 'Research profile'],
                  [detailProfile?.website_url, 'Faculty website'],
                  [detailProfile?.linkedin_url, 'LinkedIn'],
                ] as const
              ).map(([url, label]) =>
                url ? (
                  <a key={label} href={url} target="_blank" rel="noreferrer">
                    {label} <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                ) : null,
              )}
            </div>
          </>
        )}
        <form method="dialog">
          <button className="secondary">Close profile</button>
        </form>
      </dialog>
    </>
  )
}
function Portrait({ name, url }: { name: string; url?: string | null }) {
  const [failed, setFailed] = useState(false)
  const initials = name
    .replace(/^(Dr|Mr|Ms|Mrs|Prof)\.\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
  return (
    <span className="portrait" aria-hidden="true">
      {url && !failed ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        initials
      )}
    </span>
  )
}

type History = {
  id: number
  official_id: number
  status: string
  confirmed_at: string
  expires_at: string
}
function AssistantForm({
  official,
  onSave,
}: {
  official: Official
  onSave: () => void
}) {
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const expected = String(data.get('return') ?? '')
    setBusy(true)
    setFeedback('Saving…')
    try {
      await read(
        db.from('cabin_status_updates').insert({
          official_id: official.id,
          status: data.get('status'),
          expires_at: new Date(
            Date.now() + Number(data.get('minutes')) * 60000,
          ).toISOString(),
          note: String(data.get('note')).trim() || null,
          expected_return: expected
            ? new Date(expected + ':00+05:30').toISOString()
            : null,
        }),
      )
      setFeedback('Status saved.')
      onSave()
    } catch (err) {
      setFeedback((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <h2>{official.name}</h2>
      <p>
        {official.designation} · {official.department}
      </p>
      <label>
        Status
        <select name="status" defaultValue="" required>
          <option value="" disabled>
            Choose current availability
          </option>
          {Object.entries(statuses).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Expires after (minutes)
        <input
          name="minutes"
          type="number"
          min="1"
          max="1440"
          defaultValue="120"
          required
        />
      </label>
      <label>
        Expected return (IST)
        <input name="return" type="datetime-local" />
      </label>
      <label>
        Note
        <input name="note" maxLength={240} />
      </label>
      <button disabled={busy}>Save status</button>
      <span role="status">{feedback}</span>
    </form>
  )
}
export function Assistant({
  userId,
  assistant,
}: {
  userId: string
  assistant: boolean
}) {
  const { rows, error: directoryError } = useDirectory()
  const [ids, setIds] = useState<number[]>([])
  const [history, setHistory] = useState<History[]>([])
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    Promise.all([
      read<{ official_id: number }[]>(
        db
          .from('official_accounts')
          .select('official_id')
          .eq('user_id', userId),
      ),
      read<{ official_id: number }[]>(
        db
          .from('assistant_assignments')
          .select('official_id')
          .eq('user_id', userId),
      ),
      read<History[]>(
        db
          .from('cabin_status_updates')
          .select('id,official_id,status,confirmed_at,expires_at')
          .eq('actor', userId)
          .order('id', { ascending: false })
          .limit(50),
      ),
    ])
      .then(([own, assignments, updates]) => {
        if (active) {
          setIds(
            [...own, ...(assistant ? assignments : [])].map(
              (row) => row.official_id,
            ),
          )
          setHistory(updates)
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
    return () => {
      active = false
    }
  }, [userId, revision, assistant])
  const assigned = rows?.filter((row) => ids.includes(row.id))
  return (
    <>
      <div className="page-title">
        <p>Cabin status</p>
        <h1>Update availability</h1>
        <span>
          Confirm your own status or update an official assigned to you.
        </span>
      </div>
      {(error || directoryError) && (
        <p role="alert" className="error">
          {error || directoryError}
        </p>
      )}
      {assigned?.length === 0 && (
        <p>
          No faculty profile is linked to this login. A campus administrator can
          link your profile or add an assistant assignment.
        </p>
      )}
      <div className="grid">
        {assigned?.map((official) => (
          <AssistantForm
            key={official.id}
            official={official}
            onSave={() => setRevision((value) => value + 1)}
          />
        ))}
      </div>
      <h2>My recent updates</h2>
      {history.length === 0 && <p>No updates yet.</p>}
      {history.map((row) => (
        <div className="card" key={row.id}>
          {rows?.find((item) => item.id === row.official_id)?.name ??
            'Official'}{' '}
          · {statuses[row.status]} · {campusTime(row.confirmed_at)} IST
        </div>
      ))}
    </>
  )
}
export function Chat({ token }: { token: string }) {
  const [messages, setMessages] = useState<
    { question: string; answer: string }[]
  >([])
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function ask(event: FormEvent) {
    event.preventDefault()
    const value = question.trim()
    if (!value || busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + token,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          question: value,
          previousQuestion: messages.at(-1)?.question,
        }),
      })
      const data = await response.json()
      if (!response.ok)
        throw new Error(data.error ?? 'Chat is temporarily unavailable.')
      setMessages((previous) => [
        ...previous,
        { question: value, answer: data.answer },
      ])
      setQuestion('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="hero">
        <h1>Ask Campus</h1>
        <p>
          Ask about cabin availability or the placement programs you can access.
        </p>
      </div>
      <section className="card stack">
        <div className="chatlog" aria-live="polite">
          {messages.map((entry, index) => (
            <article key={index}>
              <strong>You</strong>
              <p>{entry.question}</p>
              <strong>Campus assistant</strong>
              <p>{entry.answer}</p>
            </article>
          ))}
        </div>
        <form className="stack" onSubmit={ask}>
          <label>
            Your question
            <input
              required
              maxLength={500}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Is the Dean available today?"
            />
          </label>
          <button disabled={busy}>
            {busy ? 'Checking campus data…' : 'Ask Campus'}
          </button>
        </form>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Link to="/">Open Cabin Directory</Link>
      </section>
    </>
  )
}
