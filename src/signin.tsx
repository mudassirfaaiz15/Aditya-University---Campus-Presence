import { useState, type FormEvent } from 'react'
import { ArrowRight, KeyRound } from 'lucide-react'
import { db } from './data'

export type AccountKind = 'student' | 'operator' | 'official'
export const accountKinds: { id: AccountKind; title: string }[] = [
  { id: 'student', title: 'Student' },
  { id: 'operator', title: 'Operator' },
  { id: 'official', title: 'Official' },
]
type Login = (
  email: string,
  password: string,
  kind?: AccountKind,
) => Promise<void>
export function SignInPanel({ signIn }: { signIn: Login }) {
  const [kind, setKind] = useState<AccountKind>('student')
  const [mode, setMode] = useState<'id' | 'register' | 'email'>('id')
  const [identifier, setIdentifier] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const idLabel = kind === 'student' ? 'University roll number' : 'Employee ID'
  const register = mode === 'register'
  function switchMode(next: typeof mode) {
    setMode(next)
    setError('')
    setNotice('')
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const password = String(values.get('password'))
    const normalized = identifier.trim().toLowerCase()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'email') {
        await signIn(String(values.get('email')).trim(), password)
        return
      }
      if (!/^[a-z0-9][a-z0-9_-]{2,47}$/.test(normalized)) {
        throw new Error(
          'Enter a campus ID using 3–48 letters, numbers, hyphens or underscores. Start with a letter or number.',
        )
      }
      if (register) {
        if (password !== values.get('confirmation'))
          throw new Error('The passwords do not match.')
        const { data, error } = await db.functions.invoke<{ message: string }>(
          'campus-register',
          {
            body: {
              kind,
              id: normalized,
              password,
              activation: String(values.get('activation')).trim().toLowerCase(),
            },
          },
        )
        if (error) {
          const details =
            error.context instanceof Response
              ? await error.context.json().catch(() => null)
              : null
          throw new Error(
            details?.message ??
              'Registration could not be completed. Try again shortly.',
          )
        }
        setMode('id')
        setNotice(
          data?.message ?? 'Your campus account is ready. Sign in to continue.',
        )
        return
      }
      const email =
        (kind === 'student' ? 'student-' : 'employee-') +
        normalized +
        '@campus-id.example.com'
      await signIn(email, password, kind)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="welcome">
      <div className="welcome-story">
        <img
          src="/campus.webp"
          alt=""
          width="900"
          height="600"
          fetchPriority="high"
        />
        <div className="welcome-copy">
          <p className="overline">Aditya University</p>
          <h1>
            Campus
            <br />
            Presence<span>.</span>
          </h1>
          <p>
            Find faculty, check cabin availability, and manage placement
            attendance.
          </p>
        </div>
      </div>
      <form className="card stack signin" onSubmit={submit}>
        <span className="signin-icon">
          <KeyRound size={23} aria-hidden="true" />
        </span>
        <h2>
          {register
            ? 'Register'
            : mode === 'email'
              ? 'Sign in with email'
              : 'Sign in'}
        </h2>
        {mode !== 'email' && (
          <fieldset className="account-kind">
            <legend>Account type</legend>
            {accountKinds.map((option) => (
              <label key={option.id}>
                <input
                  name="kind"
                  type="radio"
                  value={option.id}
                  checked={kind === option.id}
                  disabled={busy}
                  onChange={() => {
                    setKind(option.id)
                    setError('')
                    setNotice('')
                  }}
                />
                <span>{option.title}</span>
              </label>
            ))}
          </fieldset>
        )}
        {mode === 'email' ? (
          <label>
            University email
            <input type="email" name="email" autoComplete="username" required />
          </label>
        ) : (
          <label>
            {idLabel}
            <input
              name="identifier"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              autoComplete="username"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={48}
              required
            />
          </label>
        )}
        {register && (
          <label>
            Activation code
            <input
              name="activation"
              autoComplete="off"
              required
              maxLength={36}
              aria-label="Activation code"
              aria-describedby="activation-hint"
            />
            <small id="activation-hint">
              Get a one-time code from your campus administrator.
            </small>
          </label>
        )}
        <label>
          Password
          <input
            key={mode}
            name="password"
            type="password"
            required
            autoComplete={register ? 'new-password' : 'current-password'}
            minLength={register ? 12 : undefined}
            maxLength={register ? 72 : undefined}
          />
        </label>
        {register && (
          <label>
            Confirm password
            <input
              type="password"
              name="confirmation"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={72}
            />
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="auth-notice" role="status">
            {notice}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {busy
            ? register
              ? 'Registering…'
              : 'Signing in…'
            : register
              ? 'Create account'
              : 'Sign in'}{' '}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
        <div className="auth-switch">
          {mode === 'id' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => switchMode('register')}
            >
              Register
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => switchMode('id')}
            >
              Back to campus ID sign-in
            </button>
          )}
          {mode === 'id' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => switchMode('email')}
            >
              Existing email account
            </button>
          )}
        </div>
      </form>
    </section>
  )
}
