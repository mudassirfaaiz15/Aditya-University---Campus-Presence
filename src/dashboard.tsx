import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Users,
  UserX,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { db, read } from './data'
import { useQuery } from './query'

type Summary = {
  program_id: number
  title: string
  session_id: number
  day: string
  label: string
  total: number
  present: number
  absent: number
  unmarked: number
}
const campusDate = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

export function AttendanceDashboard({ programId }: { programId?: number }) {
  const summary = useQuery(
    () => {
      const request = db.rpc('placement_attendance_summary')
      return read<Summary[]>(
        programId ? request.eq('program_id', programId) : request,
      )
    },
    'attendance-summary-' + (programId ?? 'all'),
  )
  const today = campusDate()
  const displayDate = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  }).format(new Date())
  const totals = summary.data
    ?.filter((row) => row.day === today)
    .reduce(
      (total, row) => ({
        present: total.present + row.present,
        absent: total.absent + row.absent,
        unmarked: total.unmarked + row.unmarked,
        expected: total.expected + row.total,
      }),
      { present: 0, absent: 0, unmarked: 0, expected: 0 },
    )
  return (
    <section
      className="card attendance-dashboard"
      aria-label="Attendance overview"
    >
      <div className="section-heading">
        <div>
          <h2>Attendance overview</h2>
          <p>
            <Calendar size={15} aria-hidden="true" /> {displayDate} · totals
            across sessions
          </p>
        </div>
        <button type="button" className="secondary" onClick={summary.refresh}>
          Refresh totals
        </button>
      </div>
      {summary.error && (
        <p role="alert" className="error">
          {summary.error}
        </p>
      )}
      {!totals && !summary.error && (
        <p role="status">Loading attendance counts…</p>
      )}
      {totals && (
        <div className="metric-grid">
          <div className="metric">
            <Users aria-hidden="true" />
            <strong>{totals.expected}</strong>
            <span>Expected</span>
          </div>
          <div className="metric is-green">
            <CheckCircle2 aria-hidden="true" />
            <strong>{totals.present}</strong>
            <span>Present</span>
          </div>
          <div className="metric is-red">
            <UserX aria-hidden="true" />
            <strong>{totals.absent}</strong>
            <span>Absent</span>
          </div>
          <div className="metric">
            <ClipboardList aria-hidden="true" />
            <strong>{totals.unmarked}</strong>
            <span>Unmarked</span>
          </div>
        </div>
      )}
      {!!summary.data?.length && (
        <div className="scroll summary-table">
          <table>
            <caption>Recent sessions</caption>
            <thead>
              <tr>
                <th>Program and session</th>
                <th>Date</th>
                <th>Present</th>
                <th>Absent</th>
                <th>Unmarked</th>
              </tr>
            </thead>
            <tbody>
              {summary.data.slice(0, 6).map((row) => (
                <tr key={row.session_id}>
                  <td>
                    <Link
                      to={
                        '/programs/' +
                        row.program_id +
                        '/sessions/' +
                        row.session_id
                      }
                    >
                      {row.title} · {row.label}
                    </Link>
                  </td>
                  <td>{row.day}</td>
                  <td>{row.present}</td>
                  <td>{row.absent}</td>
                  <td>{row.unmarked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {summary.data?.length === 0 && (
        <p>Attendance totals will appear after a session is created.</p>
      )}
    </section>
  )
}
