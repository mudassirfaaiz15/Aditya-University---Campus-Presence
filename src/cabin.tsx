import { statuses, useDirectory } from './directory'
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
import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  campusTime,
  db,
  read,
  type Official,
  type FacultyProfile,
} from './data'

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
