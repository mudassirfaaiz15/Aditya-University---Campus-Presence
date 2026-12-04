import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { db, read, type Student } from './data'

type Program = {
  id: number
  title: string
  company: string
  description: string | null
  start_date: string | null
  end_date: string | null
}
type ProgramList = Program & {
  program_roster_entries: { count: number }[]
  placement_sessions: { count: number }[]
}
type Slot = { id: number; label: string; day: string }
type Seat = {
  id: number
  entry_id: number
  roll: string
  name: string
  department: string | null
  attendance_records: { status: string } | { status: string }[] | null
}
const optional = (input: FormData, key: string) =>
  String(input.get(key) ?? '').trim() || null
export function useQuery<T>(fetcher: () => Promise<T>, key: string) {
  const [state, setState] = useState<{
    key: string
    data: T | null
    error: string
  }>({ key, data: null, error: '' })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let active = true
    setState((previous) => ({
      key,
      data: previous.key === key ? previous.data : null,
      error: '',
    }))
    fetcher()
      .then((data) => {
        if (active) setState({ key, data, error: '' })
      })
      .catch((err) => {
        if (active)
          setState((previous) => ({
            key,
            data: previous.key === key ? previous.data : null,
            error: err.message,
          }))
      })
    return () => {
      active = false
    }
  }, [key, version])
  return {
    data: state.key === key ? state.data : null,
    error: state.key === key ? state.error : '',
    refresh: () => setVersion((value) => value + 1),
  }
}
export function useMutation() {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function run(action: () => Promise<string>) {
    setBusy(true)
    setMessage('Saving…')
    setFailed(false)
    try {
      setMessage(await action())
    } catch (err) {
      setMessage((err as Error).message)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return {
    run,
    busy,
    notice: message ? (
      <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : ''}>
        {message}
      </p>
    ) : null,
  }
}
export function Programs() {
  const list = useQuery(
    () =>
      read<ProgramList[]>(
        db
          .from('placement_programs')
          .select('*,program_roster_entries(count),placement_sessions(count)')
          .eq('program_roster_entries.active', true)
          .order('id', { ascending: false }),
      ),
    'programs',
  )
  const save = useMutation()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await save.run(async () => {
      await read(
        db
          .from('placement_programs')
          .insert({
            title: String(form.get('title')).trim(),
            company: String(form.get('company')).trim(),
            description: optional(form, 'description'),
            start_date: optional(form, 'start'),
            end_date: optional(form, 'end'),
          }),
      )
      list.refresh()
      setOpen(false)
      return 'Program created.'
    })
  }
  const rows = list.data?.filter((row) =>
    (row.title + ' ' + row.company)
      .toLowerCase()
      .includes(search.toLowerCase()),
  )
  return (
    <>
      <h1>Placement Programs</h1>
      <div className="row toolbar">
        <button onClick={() => setOpen(!open)}>
          {open ? 'Close program form' : 'Add Placement Program'}
        </button>
        <input
          aria-label="Search programs"
          placeholder="Search title or company"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {open && (
        <form className="card stack" onSubmit={create}>
          <label>
            Program title
            <input name="title" required maxLength={160} />
          </label>
          <label>
            Company or organization
            <input name="company" required maxLength={160} />
          </label>
          <label>
            Description
            <textarea name="description" />
          </label>
          <div className="row">
            <label>
              Start date
              <input name="start" type="date" />
            </label>
            <label>
              End date
              <input name="end" type="date" />
            </label>
          </div>
          <button disabled={save.busy}>Create program</button>
        </form>
      )}
      {save.notice}
      {list.error && (
        <p className="error" role="alert">
          {list.error}
        </p>
      )}
      {!rows && !list.error && <p>Loading programs…</p>}
      {rows?.length === 0 && <p>No matching programs.</p>}
      <div className="grid">
        {rows?.map((row) => (
          <article className="card" key={row.id}>
            <p>{row.company}</p>
            <h2>
              <Link to={'/programs/' + row.id}>{row.title}</Link>
            </h2>
            <p>
              {row.program_roster_entries[0]?.count ?? 0} eligible ·{' '}
              {row.placement_sessions[0]?.count ?? 0} sessions
            </p>
          </article>
        ))}
      </div>
    </>
  )
}
function download(name: string, rows: string[][]) {
  const contents = rows
    .map((row) =>
      row
        .map((cell) => {
          const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(cell)
            ? "'" + cell
            : cell
          return '"' + safe.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', contents], { type: 'text/csv;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const columns = {
  roll: ['Roll No', 'Roll Number', 'Registration Number', 'Reg No', 'Roll'],
  name: ['Student Name', 'Name'],
  department: ['Department', 'Branch'],
  section: ['Section'],
  phone: ['Mobile', 'Phone', 'Mobile Number', 'Student Phone'],
  email: ['Email', 'Email Address'],
  proctor: ['Proctor Name', 'Proctor'],
  proctor_phone: ['Proctor Contact', 'Proctor Phone'],
}
type Field = keyof typeof columns
type Sheet = { name: string; rows: string[][] }
type Imported = Record<Field, string>
const fields = Object.keys(columns) as Field[]
const normalize = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, '')
function Importer({ id, after }: { id: string; after: () => void }) {
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [index, setIndex] = useState(0)
  const [mapping, setMapping] = useState<Partial<Record<Field, number>>>({})
  const [fileError, setFileError] = useState('')
  const [loading, setLoading] = useState(false)
  const [header, setHeader] = useState(true)
  const save = useMutation()
  function selectSheet(next: Sheet[], sheet: number, hasHeader: boolean) {
    setIndex(sheet)
    setHeader(hasHeader)
    setMapping(
      Object.fromEntries(
        fields.map((field) => [
          field,
          hasHeader
            ? (next[sheet].rows[0]?.findIndex((value) =>
                columns[field].some(
                  (alias) => normalize(alias) === normalize(value),
                ),
              ) ?? -1)
            : -1,
        ]),
      ),
    )
  }
  async function parse(file: File) {
    setLoading(true)
    setFileError('')
    setSheets([])
    try {
      if (file.size > 5_000_000)
        throw new Error('Choose a file smaller than 5 MB.')
      let loaded: Sheet[]
      if (/\.csv$/i.test(file.name)) {
        const { default: Papa } = await import('papaparse')
        const result = Papa.parse<string[]>(await file.text(), {
          skipEmptyLines: 'greedy',
        })
        if (result.errors.some((error) => error.type === 'Quotes'))
          throw new Error('Check unmatched quotes in the CSV.')
        loaded = [{ name: file.name, rows: result.data }]
      } else if (/\.xlsx$/i.test(file.name)) {
        const { default: Excel } = await import('exceljs')
        const workbook = new Excel.Workbook()
        await workbook.xlsx.load(await file.arrayBuffer())
        loaded = workbook.worksheets.map((sheet) => {
          const rows: string[][] = []
          if (sheet.rowCount > 5001 || sheet.columnCount > 100)
            throw new Error(
              'Each worksheet supports up to 5,000 students and 100 columns.',
            )
          sheet.eachRow((row) => {
            rows.push(
              Array.from(
                { length: sheet.columnCount },
                (_, i) => row.getCell(i + 1).text,
              ),
            )
          })
          return { name: sheet.name, rows }
        })
      } else throw new Error('Choose an .xlsx or .csv file.')
      loaded = loaded
        .map((sheet) => ({
          ...sheet,
          rows: sheet.rows.filter((row) => row.some((value) => value.trim())),
        }))
        .filter((sheet) => sheet.rows.length)
      if (!loaded.length) throw new Error('The file has no usable rows.')
      if (
        loaded.some(
          (sheet) =>
            sheet.rows.length > 5001 ||
            sheet.rows.some((row) => row.length > 100),
        )
      )
        throw new Error('Use at most 5,000 student rows and 100 columns.')
      setSheets(loaded)
      selectSheet(loaded, 0, true)
    } catch (err) {
      setFileError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }
  const source = sheets[index]?.rows
  const seen = new Set<string>()
  const problems: string[] = []
  const data: Imported[] =
    source?.slice(header ? 1 : 0).map((cells, i) => {
      const row = Object.fromEntries(
        fields.map((field) => [
          field,
          (cells[mapping[field] ?? -1] ?? '').trim(),
        ]),
      ) as Imported
      row.roll = row.roll.toUpperCase()
      const label = 'Data row ' + (i + 1)
      if (!row.roll || !row.name)
        problems.push(label + ' needs a roll number and name.')
      if (row.roll.length > 80 || row.name.length > 160)
        problems.push(label + ' has an oversized roll number or name.')
      if (row.roll && seen.has(row.roll))
        problems.push(label + ' repeats roll number ' + row.roll + '.')
      seen.add(row.roll)
      if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email))
        problems.push(label + ' has an invalid email.')
      if (
        [row.phone, row.proctor_phone].some(
          (phone) => phone && !/^\+?[0-9][0-9 ()-]{5,23}$/.test(phone),
        )
      )
        problems.push(label + ' has an invalid phone number.')
      return row
    }) ?? []
  const width = source?.reduce((max, row) => Math.max(max, row.length), 0) ?? 0
  return (
    <section className="card stack">
      <h2>Import Student List</h2>
      <p>
        Format roll and phone number columns as Text in Excel to preserve
        leading zeros.
      </p>
      <div className="row">
        <button
          className="secondary"
          onClick={() =>
            download('campus-roster-sample.csv', [
              fields.map((field) => columns[field][0]),
              [
                '001DEMO',
                'Anika Rao',
                'Computing',
                'A',
                '',
                '',
                'Vikram Demo',
                '',
              ],
            ])
          }
        >
          Download sample roster
        </button>
        <label>
          Excel or CSV
          <input
            type="file"
            accept=".xlsx,.csv"
            disabled={loading || save.busy}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void parse(file)
              e.target.value = ''
            }}
          />
        </label>
      </div>
      {loading && <p role="status">Reading file…</p>}
      {fileError && (
        <p className="error" role="alert">
          {fileError}
        </p>
      )}
      {source && (
        <>
          <div className="row">
            {sheets.length > 1 && (
              <label>
                Worksheet
                <select
                  value={index}
                  onChange={(e) =>
                    selectSheet(sheets, Number(e.target.value), header)
                  }
                >
                  {sheets.map((sheet, i) => (
                    <option key={i} value={i}>
                      {sheet.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={header}
                onChange={(e) => selectSheet(sheets, index, e.target.checked)}
              />{' '}
              First row contains headers
            </label>
          </div>
          <div className="grid">
            {fields.map((field) => (
              <label key={field}>
                {columns[field][0]}
                <select
                  value={mapping[field] ?? -1}
                  onChange={(e) =>
                    setMapping({ ...mapping, [field]: Number(e.target.value) })
                  }
                >
                  <option value={-1}>Unmapped</option>
                  {Array.from({ length: width }, (_, i) => (
                    <option key={i} value={i}>
                      {header
                        ? source[0][i] || 'Column ' + (i + 1)
                        : 'Column ' + (i + 1)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <p>
            {data.length} rows · {problems.length} validation issues
          </p>
          <ul>
            {problems.slice(0, 8).map((problem, i) => (
              <li key={i}>{problem}</li>
            ))}
          </ul>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Student Name</th>
                  <th>Department</th>
                </tr>
              </thead>
              <tbody>
                {data.slice(0, 8).map((row, i) => (
                  <tr key={i}>
                    <td>{row.roll}</td>
                    <td>{row.name}</td>
                    <td>{row.department}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            disabled={
              !data.length ||
              data.length > 5000 ||
              problems.length > 0 ||
              save.busy
            }
            onClick={() =>
              void save.run(async () => {
                const result = await read<{ added: number; updated: number }>(
                  db.rpc('import_roster', { target: Number(id), rows: data }),
                )
                setSheets([])
                after()
                return result.added + ' added · ' + result.updated + ' updated.'
              })
            }
          >
            Confirm import
          </button>
        </>
      )}
      {save.notice}
    </section>
  )
}

export function ProgramDetail() {
  const { id = '' } = useParams()
  const program = useQuery(
    () =>
      read<Program>(
        db.from('placement_programs').select('*').eq('id', id).single(),
      ),
    'program' + id,
  )
  const roster = useQuery(
    () =>
      read<(Student & { active: boolean })[]>(
        db
          .from('program_roster_entries')
          .select('*')
          .eq('program_id', id)
          .order('roll')
          .range(0, 4999),
      ),
    'roster' + id,
  )
  const sessions = useQuery(
    () =>
      read<Slot[]>(
        db
          .from('placement_sessions')
          .select('id,day,label')
          .eq('program_id', id)
          .order('day', { ascending: false }),
      ),
    'sessions' + id,
  )
  const [tab, setTab] = useState('Roster')
  const save = useMutation()
  if (!program.data)
    return (
      <p role={program.error ? 'alert' : 'status'}>
        {program.error || 'Loading program…'}
      </p>
    )
  const p = program.data
  return (
    <>
      <Link to="/programs">← Placement Programs</Link>
      <h1>{p.title}</h1>
      <p>
        {p.company}
        {p.description ? ' · ' + p.description : ''}
      </p>
      <div className="row toolbar">
        {['Roster', 'Sessions', 'Settings'].map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            className={tab === name ? '' : 'secondary'}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {save.notice}
      {tab === 'Roster' && (
        <>
          <Importer key={id} id={id} after={roster.refresh} />
          {roster.error && <p role="alert">{roster.error}</p>}
          <div className="card scroll">
            <table>
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Student</th>
                  <th>Department</th>
                  <th>Enrollment</th>
                </tr>
              </thead>
              <tbody>
                {roster.data?.map((row) => (
                  <tr key={row.id}>
                    <td>{row.roll}</td>
                    <td>{row.name}</td>
                    <td>{row.department ?? '—'}</td>
                    <td>
                      <button
                        className="secondary"
                        disabled={save.busy}
                        onClick={() =>
                          void save.run(async () => {
                            await read(
                              db
                                .from('program_roster_entries')
                                .update({ active: !row.active })
                                .eq('id', row.id)
                                .select('id')
                                .single(),
                            )
                            roster.refresh()
                            return row.active
                              ? 'Removed from future sessions.'
                              : 'Enrollment restored.'
                          })
                        }
                      >
                        {row.active
                          ? 'Remove from future sessions'
                          : 'Restore enrollment'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {roster.data?.length === 0 && <p>No students imported.</p>}
          </div>
        </>
      )}
      {tab === 'Sessions' && (
        <>
          <form
            className="card row"
            onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget
              const values = new FormData(form)
              void save.run(async () => {
                await read(
                  db
                    .from('placement_sessions')
                    .insert({
                      program_id: Number(id),
                      day: values.get('day'),
                      label: String(values.get('label')).trim(),
                    }),
                )
                sessions.refresh()
                form.reset()
                return 'Session created.'
              })
            }}
          >
            <label>
              Date
              <input name="day" type="date" required />
            </label>
            <label>
              Session label
              <input
                name="label"
                placeholder="Morning"
                maxLength={80}
                required
              />
            </label>
            <button disabled={save.busy}>Create session</button>
          </form>
          {sessions.error && <p role="alert">{sessions.error}</p>}
          {sessions.data?.length === 0 && <p>No sessions created.</p>}
          {sessions.data?.map((slot) => (
            <article className="card" key={slot.id}>
              <Link to={'/programs/' + id + '/sessions/' + slot.id}>
                {slot.label} · {slot.day}
              </Link>
            </article>
          ))}
        </>
      )}
      {tab === 'Settings' && (
        <form
          className="card stack"
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            void save.run(async () => {
              await read(
                db
                  .from('placement_programs')
                  .update({
                    title: String(form.get('title')).trim(),
                    company: String(form.get('company')).trim(),
                    description: optional(form, 'description'),
                    start_date: optional(form, 'start'),
                    end_date: optional(form, 'end'),
                  })
                  .eq('id', id)
                  .select('id')
                  .single(),
              )
              program.refresh()
              return 'Program updated.'
            })
          }}
        >
          <label>
            Title
            <input name="title" required defaultValue={p.title} />
          </label>
          <label>
            Organization
            <input name="company" required defaultValue={p.company} />
          </label>
          <label>
            Description
            <textarea name="description" defaultValue={p.description ?? ''} />
          </label>
          <label>
            Start date
            <input type="date" name="start" defaultValue={p.start_date ?? ''} />
          </label>
          <label>
            End date
            <input type="date" name="end" defaultValue={p.end_date ?? ''} />
          </label>
          <button disabled={save.busy}>Save program</button>
        </form>
      )}
    </>
  )
}
const attendance = ['present', 'absent', 'unmarked']
const chapter = (seat: Seat) =>
  (Array.isArray(seat.attendance_records)
    ? seat.attendance_records[0]
    : seat.attendance_records
  )?.status ?? 'unmarked'
const titleCase = (value: string) => value[0].toUpperCase() + value.slice(1)
async function getSeats(id: string) {
  const pupils: Seat[] = []
  for (let offset = 0; ; offset += 1000) {
    const page = await read<Seat[]>(
      db
        .from('session_roster')
        .select('id,entry_id,roll,name,department,attendance_records(status)')
        .eq('session_id', id)
        .order('id')
        .range(offset, offset + 999),
    )
    pupils.push(...page)
    if (page.length < 1000) return pupils
  }
}
export function Attendance() {
  const { id = '', sessionId = '' } = useParams()
  const info = useQuery(
    () =>
      read<Slot & { placement_programs: { title: string } }>(
        db
          .from('placement_sessions')
          .select('id,label,day,placement_programs!inner(title)')
          .eq('program_id', id)
          .eq('id', sessionId)
          .single(),
      ),
    'slot' + id + ':' + sessionId,
  )
  const seats = useQuery(() => getSeats(sessionId), 'seats' + sessionId)
  const save = useMutation()
  const [search, setSearch] = useState('')
  const [state, setState] = useState('')
  const [department, setDepartment] = useState('')
  const [selected, setSelected] = useState<number[]>([])
  const [bulk, setBulk] = useState('present')
  const [detail, setDetail] = useState<Seat | null>(null)
  const panel = useRef<HTMLDialogElement>(null)
  const contact = useQuery(
    () =>
      detail
        ? read<Student>(
            db
              .from('program_roster_entries')
              .select('*')
              .eq('id', detail.entry_id)
              .single(),
          )
        : Promise.resolve(null),
    'contact' + detail?.entry_id,
  )
  useEffect(() => {
    if (detail && !panel.current?.open) panel.current?.showModal()
  }, [detail])
  if (!info.data)
    return (
      <p role={info.error ? 'alert' : 'status'}>
        {info.error || 'Loading session…'}
      </p>
    )
  const entries = seats.data ?? []
  const filtered = entries.filter(
    (row) =>
      (row.name + ' ' + row.roll)
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!state || chapter(row) === state) &&
      (!department || row.department === department),
  )
  async function mark(ids: number[], status: string) {
    await save.run(async () => {
      await read(
        db.from('attendance_records').upsert(
          ids.map((seat_id) => ({ seat_id, status })),
          { onConflict: 'seat_id' },
        ),
      )
      seats.refresh()
      setSelected([])
      return 'Attendance saved.'
    })
  }
  return (
    <>
      <Link to={'/programs/' + id}>← {info.data.placement_programs.title}</Link>
      <h1>{info.data.label} attendance</h1>
      <p>{info.data.day}</p>
      <div className="row toolbar">
        <span className="pill">Total {entries.length}</span>
        {attendance.map((value) => (
          <span className={'pill ' + value} key={value}>
            {titleCase(value)}{' '}
            {entries.filter((row) => chapter(row) === value).length}
          </span>
        ))}
      </div>
      <div className="row toolbar">
        <input
          aria-label="Search students"
          placeholder="Name or roll number"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter by attendance"
          value={state}
          onChange={(e) => setState(e.target.value)}
        >
          <option value="">All statuses</option>
          {attendance.map((value) => (
            <option value={value} key={value}>
              {titleCase(value)}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        >
          <option value="">All departments</option>
          {[
            ...new Set(
              entries.flatMap((row) =>
                row.department ? [row.department] : [],
              ),
            ),
          ]
            .sort()
            .map((value) => (
              <option key={value}>{value}</option>
            ))}
        </select>
        <button
          className="secondary"
          disabled={!seats.data}
          onClick={() =>
            download('attendance-' + info.data?.day + '.csv', [
              ['Roll No', 'Student Name', 'Department', 'Status'],
              ...entries.map((row) => [
                row.roll,
                row.name,
                row.department ?? '',
                titleCase(chapter(row)),
              ]),
            ])
          }
        >
          Export CSV
        </button>
      </div>
      <div className="row toolbar">
        <select
          aria-label="Bulk attendance status"
          value={bulk}
          onChange={(e) => setBulk(e.target.value)}
        >
          {attendance.map((value) => (
            <option value={value} key={value}>
              {titleCase(value)}
            </option>
          ))}
        </select>
        <button
          disabled={!selected.length || save.busy}
          onClick={() => void mark(selected, bulk)}
        >
          Mark {selected.length} selected {titleCase(bulk)}
        </button>
        {selected.length > 0 && (
          <button className="secondary" onClick={() => setSelected([])}>
            Clear selection
          </button>
        )}
      </div>
      {save.notice}
      {seats.error && (
        <p className="error" role="alert">
          {seats.error}
        </p>
      )}
      {!seats.data && !seats.error && <p>Loading eligible students…</p>}
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Select</th>
              <th>Roll No</th>
              <th>Student</th>
              <th>Department</th>
              <th>Status</th>
              <th>Mark attendance</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={'Select ' + row.name}
                    checked={selected.includes(row.id)}
                    onChange={(e) =>
                      setSelected((current) =>
                        e.target.checked
                          ? [...current, row.id]
                          : current.filter((item) => item !== row.id),
                      )
                    }
                  />
                </td>
                <td>{row.roll}</td>
                <td>
                  {chapter(row) === 'absent' ? (
                    <button
                      className="secondary"
                      onClick={() => setDetail(row)}
                    >
                      {row.name}
                    </button>
                  ) : (
                    row.name
                  )}
                </td>
                <td>{row.department ?? '—'}</td>
                <td>
                  <span className={'pill ' + chapter(row)}>
                    {titleCase(chapter(row))}
                  </span>
                </td>
                <td>
                  <select
                    aria-label={'Attendance for ' + row.name}
                    disabled={save.busy}
                    value={chapter(row)}
                    onChange={(e) => void mark([row.id], e.target.value)}
                  >
                    {attendance.map((value) => (
                      <option key={value} value={value}>
                        {titleCase(value)}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {seats.data && filtered.length === 0 && <p>No matching students.</p>}
      </div>
      <dialog ref={panel} onClose={() => setDetail(null)}>
        <h2>{detail?.name}</h2>
        <p>
          {detail?.roll} · {detail?.department ?? 'Not provided'}
        </p>
        {contact.error && <p role="alert">{contact.error}</p>}
        {!contact.data && !contact.error && <p>Loading contact details…</p>}
        {contact.data && (
          <>
            <p>
              Phone{' '}
              {contact.data.phone ? (
                <a href={'tel:' + contact.data.phone.replace(/[^+0-9]/g, '')}>
                  {contact.data.phone}
                </a>
              ) : (
                'Not provided'
              )}
            </p>
            <p>Proctor {contact.data.proctor ?? 'Not provided'}</p>
            <p>
              Proctor contact {contact.data.proctor_phone ?? 'Not provided'}
            </p>
          </>
        )}
        <form method="dialog">
          <button>Close</button>
        </form>
      </dialog>
    </>
  )
}
