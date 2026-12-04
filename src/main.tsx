import { useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import {
  Building2,
  BriefcaseBusiness,
  ShieldCheck,
  MessagesSquare,
  DoorOpen,
} from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { configured, db, read } from './data'
import { Cabin, Assistant, Chat } from './cabin'
import { Programs, ProgramDetail, Attendance } from './programs'
import { Admin } from './admin'
import './style.css'

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [roles, setRoles] = useState<string[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const userId = session?.user.id
  useEffect(() => {
    if (!configured) return
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_event, value) => {
      setSession(value)
      setReady(true)
    })
    return () => subscription.unsubscribe()
  }, [])
  useEffect(() => {
    let current = true
    setRoles(null)
    if (userId)
      read<{ role: string }[]>(
        db.from('user_roles').select('role').eq('user_id', userId),
      )
        .then((data) => {
          if (current) setRoles(data.map((row) => row.role))
        })
        .catch((err) => {
          if (current) setError(err.message)
        })
    return () => {
      current = false
    }
  }, [userId])
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    const { error } = await db.auth.signInWithPassword({
      email: String(fields.get('email')),
      password: String(fields.get('password')),
    })
    if (error) setError(error.message)
    setBusy(false)
  }
  const faculty = roles?.some((role) => role === 'faculty' || role === 'admin')
  const assistant = roles?.includes('assistant')
  const admin = roles?.includes('admin')
  return (
    <>
      <header>
        <div className="brand">
          <Building2 aria-hidden="true" />
          <div>
            Campus Presence<small>Aditya University</small>
          </div>
        </div>
        {Boolean(roles?.length) && (
          <nav aria-label="Campus navigation">
            <NavLink to="/" end>
              <DoorOpen size={15} /> Cabin Directory
            </NavLink>
            {faculty && (
              <NavLink to="/programs">
                <BriefcaseBusiness size={15} /> Programs
              </NavLink>
            )}
            {assistant && (
              <NavLink to="/assignments">My Assigned Officials</NavLink>
            )}
            {admin && (
              <NavLink to="/admin">
                <ShieldCheck size={15} /> Admin
              </NavLink>
            )}
            <NavLink to="/chat">
              <MessagesSquare size={15} /> Ask Campus
            </NavLink>
          </nav>
        )}
        {session && (
          <button
            className="secondary"
            onClick={() => {
              setError('')
              void db.auth.signOut().then(({ error }) => {
                if (error) setError(error.message)
              })
            }}
          >
            Sign out
          </button>
        )}
      </header>
      <main key={userId ?? 'signed-out'}>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {!configured ? (
          <div className="card">
            Supabase configuration is missing. Set VITE_SUPABASE_URL and
            VITE_SUPABASE_PUBLISHABLE_KEY, then restart the app.
          </div>
        ) : !ready ? (
          <p role="status">Loading campus access…</p>
        ) : !session ? (
          <>
            <div className="hero">
              <h1>Campus Presence</h1>
              <p>Real-Time Campus Presence Intelligence System</p>
            </div>
            <form className="card stack signin" onSubmit={login}>
              <h2>Sign in</h2>
              <label>
                University email
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <button disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </>
        ) : !roles ? (
          <p role="status">
            {error
              ? 'Campus access could not be loaded.'
              : 'Loading your roles…'}
          </p>
        ) : roles.length === 0 ? (
          <div className="card">
            Your account has no campus role. Ask a campus administrator to
            assign one.
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<Cabin />} />
            <Route
              path="/chat"
              element={<Chat token={session.access_token} />}
            />
            {faculty && (
              <>
                <Route path="/programs" element={<Programs />} />
                <Route path="/programs/:id" element={<ProgramDetail />} />
                <Route
                  path="/programs/:id/sessions/:sessionId"
                  element={<Attendance />}
                />
              </>
            )}
            {assistant && (
              <Route
                path="/assignments"
                element={<Assistant userId={session.user.id} />}
              />
            )}
            {admin && <Route path="/admin" element={<Admin />} />}
            <Route
              path="*"
              element={
                <div className="card">
                  Page unavailable. <Link to="/">Open Cabin Directory</Link>
                </div>
              }
            />
          </Routes>
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
