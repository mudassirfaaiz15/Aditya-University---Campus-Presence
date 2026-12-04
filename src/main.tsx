import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import {
  Building2,
  ArrowRight,
  Radio,
  BriefcaseBusiness,
  ShieldCheck,
  MessagesSquare,
  DoorOpen,
} from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { configured, db, read } from './data'
import { Cabin, Chat } from './cabin'
import { AccountMenu, Availability } from './availability'
import { DirectoryProvider } from './directory'
import { AvailabilityAccessProvider } from './availability-access'
import { Programs, ProgramDetail, Attendance } from './programs'
import { Admin } from './admin'
import { SignInPanel, type AccountKind } from './signin'
import './style.css'
import './campus.css'
import './account.css'
import './availability.css'
import './portal-polish.css'
import { PageEntrance, PortalMotion } from './portal-motion'

function App() {
  const { pathname } = useLocation()
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [roles, setRoles] = useState<string[] | null>(null)
  const [error, setError] = useState('')
  const [checkingLogin, setCheckingLogin] = useState(false)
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
  async function signIn(email: string, password: string, kind?: AccountKind) {
    setCheckingLogin(true)
    try {
      const { data, error } = await db.auth.signInWithPassword({
        email,
        password,
      })
      if (error) throw error
      if (kind && data.user?.app_metadata.campus_kind !== kind) {
        await db.auth.signOut({ scope: 'local' })
        throw new Error('Choose the account type you registered with.')
      }
    } finally {
      setCheckingLogin(false)
    }
  }
  const faculty = roles?.some((role) => role === 'faculty' || role === 'admin')
  const assistant = roles?.includes('assistant')
  const canConfirm =
    assistant || roles?.includes('official') || roles?.includes('faculty')
  const admin = roles?.includes('admin')
  const role = admin
    ? 'Administrator'
    : roles?.includes('official') || roles?.includes('faculty')
      ? 'Official'
      : assistant
        ? 'Operator'
        : 'Student'
  return (
    <DirectoryProvider
      enabled={Boolean(userId && roles?.length && !checkingLogin)}
    >
      <AvailabilityAccessProvider
        userId={canConfirm && !checkingLogin ? userId : undefined}
        assistant={Boolean(assistant)}
      >
        <header>
          <div className="brand">
            <Building2 aria-hidden="true" />
            <div>
              Campus Presence<small>Aditya University</small>
            </div>
          </div>
          {!checkingLogin && Boolean(roles?.length) && (
            <nav aria-label="Campus navigation">
              <NavLink to="/" end>
                <DoorOpen size={15} /> Cabin Directory
              </NavLink>
              {faculty && (
                <NavLink to="/programs">
                  <BriefcaseBusiness size={15} /> Programs
                </NavLink>
              )}
              {canConfirm && (
                <NavLink to="/assignments">
                  <Radio size={15} /> Update availability
                </NavLink>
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
          {session && !checkingLogin && (
            <AccountMenu
              key={userId}
              displayName={String(
                session.user.user_metadata.name ??
                  session.user.email?.split('@')[0] ??
                  'Campus account',
              )}
              role={role}
              staff={Boolean(canConfirm)}
              signOut={() => {
                setError('')
                void db.auth.signOut().then(({ error }) => {
                  if (error) setError(error.message)
                })
              }}
            />
          )}
        </header>
        <main>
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
          ) : !session || checkingLogin ? (
            <SignInPanel signIn={signIn} />
          ) : !roles ? (
            <p role="status">
              {error
                ? 'Campus access could not be loaded.'
                : 'Loading your roles…'}
            </p>
          ) : roles.length === 0 ? (
            <section className="card stack">
              <h1>Campus access unavailable</h1>
              <p>
                Your account currently has no active campus role. Contact your
                campus administrator if your access was removed.
              </p>
            </section>
          ) : (
            <PageEntrance key={userId + pathname}>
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
                {canConfirm && (
                  <Route
                    path="/assignments"
                    element={
                      <Availability
                        userId={session.user.id}
                        allowPreview={Boolean(roles.includes('official'))}
                      />
                    }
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
            </PageEntrance>
          )}
        </main>
        <footer className="campus-footer">
          <div>
            <strong>Campus Presence</strong>
            <span>Aditya University · B.Tech project</span>
          </div>
          <a
            href="https://www.adityauniversity.in/"
            target="_blank"
            rel="noreferrer"
          >
            University website <ArrowRight size={14} aria-hidden="true" />
          </a>
          <p className="maker-credit">
            Made by <strong>Mudassir Faaiz &amp; Team</strong>
          </p>
        </footer>
      </AvailabilityAccessProvider>
    </DirectoryProvider>
  )
}
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <PortalMotion>
      <App />
    </PortalMotion>
  </BrowserRouter>,
)
