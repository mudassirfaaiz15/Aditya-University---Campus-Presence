import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { campusTime, db, read, type Official } from './data'

export const statuses: Record<string, string> = {
  available: 'Available in cabin',
  meeting: 'In a meeting',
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
  const { rows, error, connected, reload } = useDirectory()
  const [query, setQuery] = useState('')
  const list = rows?.filter((row) =>
    [row.name, row.designation, row.department]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  return (
    <>
      <div className="hero">
        <h1>Cabin Directory</h1>
        <p>Check an official’s availability before you visit.</p>
      </div>
      <div className="row toolbar">
        <label>
          Find an official
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, designation or department"
          />
        </label>
        <button className="secondary" onClick={reload}>
          Refresh directory
        </button>
      </div>
      <p role="status">
        {connected
          ? 'Live updates connected'
          : 'Connecting to live updates. The directory refreshes every 30 seconds.'}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!list && !error && <p>Loading officials…</p>}
      {list?.length === 0 && <p>No matching officials.</p>}
      <div className="grid">
        {list?.map((row) => (
          <article key={row.id} className="card">
            <span className={'pill ' + row.status}>{statuses[row.status]}</span>
            <h2>{row.name}</h2>
            <p>
              {row.designation} · {row.department}
            </p>
            {row.cabin && <p>{row.cabin}</p>}
            {row.note && <p>{row.note}</p>}
            {row.expected_return && (
              <p>Expected back {campusTime(row.expected_return)}</p>
            )}
            {row.confirmed_at && (
              <small>Last confirmed {campusTime(row.confirmed_at)} IST</small>
            )}
          </article>
        ))}
      </div>
    </>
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
        db
          .from('cabin_status_updates')
          .insert({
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
        <select name="status">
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
export function Assistant({ userId }: { userId: string }) {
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
      .then(([assignments, updates]) => {
        if (active) {
          setIds(assignments.map((row) => row.official_id))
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
  }, [userId, revision])
  const assigned = rows?.filter((row) => ids.includes(row.id))
  return (
    <>
      <h1>My Assigned Officials</h1>
      {(error || directoryError) && (
        <p role="alert" className="error">
          {error || directoryError}
        </p>
      )}
      {assigned?.length === 0 && <p>No assigned officials.</p>}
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
