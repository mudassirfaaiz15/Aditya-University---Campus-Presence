import { Enrollment } from './enrollment'
import type { FormEvent } from 'react'
import { db, read } from './data'
import { useMutation, useQuery } from './query'
type Department = { id: number; name: string }
type Official = {
  id: number
  name: string
  designation: string
  department_id: number
  cabin: string | null
}
type Profile = { user_id: string; name: string }
type Role = { user_id: string; role: string }
type Assignment = { user_id: string; official_id: number }
type Staff = { user_id: string; program_id: number }
type Program = { id: number; title: string }
const roles = ['student', 'faculty', 'assistant', 'official', 'admin']
const designations = ['HOD', 'Dean', 'Associate Dean', 'Pro Vice Chancellor']
export function Admin() {
  const state = useQuery(async () => {
    const [
      departments,
      officials,
      profiles,
      grants,
      assignments,
      programs,
      staff,
      selfAccounts,
    ] = await Promise.all([
      read<Department[]>(db.from('departments').select('*').order('name')),
      read<Official[]>(db.from('officials').select('*').order('name')),
      read<Profile[]>(db.from('profiles').select('*').order('name')),
      read<Role[]>(db.from('user_roles').select('*')),
      read<Assignment[]>(db.from('assistant_assignments').select('*')),
      read<Program[]>(
        db.from('placement_programs').select('id,title').order('title'),
      ),
      read<Staff[]>(db.from('program_staff').select('*')),
      read<Assignment[]>(db.from('official_accounts').select('*')),
    ])
    return {
      departments,
      officials,
      profiles,
      grants,
      assignments,
      programs,
      staff,
      selfAccounts,
    }
  }, 'admin')
  const save = useMutation()
  const me = useQuery(
    async () => (await db.auth.getUser()).data.user?.id,
    'admin-user',
  )
  if (!state.data)
    return (
      <p role={state.error ? 'alert' : 'status'}>
        {state.error || 'Loading administration…'}
      </p>
    )
  const {
    departments,
    officials,
    profiles,
    grants,
    assignments,
    programs,
    staff,
  } = state.data
  const name = (id: string) =>
    profiles.find((profile) => profile.user_id === id)?.name ?? id
  function submit(
    event: FormEvent<HTMLFormElement>,
    action: (fields: FormData) => Promise<unknown>,
    reset = true,
  ) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    void save.run(async () => {
      await action(values)
      if (reset) form.reset()
      state.refresh()
      return 'Changes saved.'
    })
  }
  function remove(table: string, where: Record<string, string | number>) {
    void save.run(async () => {
      await read(db.from(table).delete().match(where).select().single())
      state.refresh()
      return 'Entry removed.'
    })
  }
  function people(choices = profiles) {
    return choices.map((profile) => (
      <option value={profile.user_id} key={profile.user_id}>
        {profile.name} · {profile.user_id.slice(0, 8)}
      </option>
    ))
  }
  function departmentOptions() {
    return departments.map((row) => (
      <option value={row.id} key={row.id}>
        {row.name}
      </option>
    ))
  }
  function officialForm(official?: Official) {
    return (
      <form
        className="stack"
        onSubmit={(event) =>
          submit(
            event,
            (fields) => {
              const input = {
                name: String(fields.get('name')).trim(),
                designation: fields.get('designation'),
                department_id: Number(fields.get('department')),
                cabin: String(fields.get('cabin')).trim() || null,
              }
              return read(
                official
                  ? db
                      .from('officials')
                      .update(input)
                      .eq('id', official.id)
                      .select('id')
                      .single()
                  : db.from('officials').insert(input),
              )
            },
            !official,
          )
        }
      >
        <label>
          Official name
          <input name="name" required defaultValue={official?.name} />
        </label>
        <label>
          Designation
          <input
            name="designation"
            required
            list="official-designations"
            defaultValue={official?.designation}
          />
        </label>
        <label>
          Department
          <select
            name="department"
            required
            defaultValue={official?.department_id}
          >
            {departmentOptions()}
          </select>
        </label>
        <label>
          Cabin or building
          <input name="cabin" defaultValue={official?.cabin ?? ''} />
        </label>
        <button disabled={save.busy || !departments.length}>
          {official ? 'Save official' : 'Add official'}
        </button>
      </form>
    )
  }
  return (
    <>
      <h1>Campus administration</h1>
      <datalist id="official-designations">
        {designations.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      {save.notice}
      {state.error && <p role="alert">{state.error}</p>}
      <div className="grid">
        <Enrollment officials={officials} departments={departments} />
        <section className="card stack">
          <h2>Departments and offices</h2>
          <form
            className="stack"
            onSubmit={(event) =>
              submit(event, (fields) =>
                read(
                  db
                    .from('departments')
                    .insert({ name: String(fields.get('name')).trim() }),
                ),
              )
            }
          >
            <label>
              Name
              <input name="name" required />
            </label>
            <button disabled={save.busy}>Add department</button>
          </form>
          {departments.map((row) => (
            <form
              key={row.id}
              className="row"
              onSubmit={(event) =>
                submit(
                  event,
                  (fields) =>
                    read(
                      db
                        .from('departments')
                        .update({ name: String(fields.get('name')).trim() })
                        .eq('id', row.id)
                        .select('id')
                        .single(),
                    ),
                  false,
                )
              }
            >
              <label>
                Department name
                <input name="name" required defaultValue={row.name} />
              </label>
              <button className="secondary" disabled={save.busy}>
                Rename
              </button>
            </form>
          ))}
        </section>
        <section className="card stack">
          <h2>Officials</h2>
          {officialForm()}
          {officials.map((row) => (
            <details key={row.id}>
              <summary>
                {row.name} · {row.designation}
              </summary>
              {officialForm(row)}
            </details>
          ))}
        </section>
        <section className="card stack">
          <h2>Role memberships</h2>
          <p>
            Provision email accounts in Supabase Auth before assigning their
            campus roles.
          </p>
          <form
            className="stack"
            onSubmit={(event) =>
              submit(event, (fields) =>
                read(
                  db.from('user_roles').insert({
                    user_id: fields.get('person'),
                    role: fields.get('role'),
                  }),
                ),
              )
            }
          >
            <label>
              Account
              <select name="person" required>
                {people(
                  profiles.filter((profile) => profile.user_id !== me.data),
                )}
              </select>
            </label>
            <label>
              Role
              <select name="role">
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
            </label>
            <button disabled={save.busy}>Grant role</button>
          </form>
          {grants.map((row) => (
            <div className="row" key={row.user_id + row.role}>
              {name(row.user_id)} · {row.role}
              {row.user_id !== me.data && (
                <button
                  className="secondary"
                  disabled={save.busy}
                  onClick={() => remove('user_roles', row)}
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </section>
        <section className="card stack">
          <h2>Assistant assignments</h2>
          <form
            className="stack"
            onSubmit={(event) =>
              submit(event, (fields) =>
                read(
                  db.from('assistant_assignments').insert({
                    user_id: fields.get('person'),
                    official_id: Number(fields.get('official')),
                  }),
                ),
              )
            }
          >
            <label>
              Assistant
              <select name="person" required>
                {people(
                  profiles.filter((profile) =>
                    grants.some(
                      (row) =>
                        row.role === 'assistant' &&
                        row.user_id === profile.user_id,
                    ),
                  ),
                )}
              </select>
            </label>
            <label>
              Official
              <select name="official" required>
                {officials.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={save.busy}>Assign assistant</button>
          </form>
          {assignments.map((row) => (
            <div className="row" key={row.user_id + row.official_id}>
              {name(row.user_id)} ·{' '}
              {officials.find((item) => item.id === row.official_id)?.name}
              <button
                className="secondary"
                disabled={save.busy}
                onClick={() => remove('assistant_assignments', row)}
              >
                Remove
              </button>
            </div>
          ))}
        </section>
        <section className="card stack">
          <h2>Placement staff assignments</h2>
          <form
            className="stack"
            onSubmit={(event) =>
              submit(event, (fields) =>
                read(
                  db.from('program_staff').insert({
                    user_id: fields.get('person'),
                    program_id: Number(fields.get('program')),
                  }),
                ),
              )
            }
          >
            <label>
              Faculty account
              <select name="person" required>
                {people(
                  profiles.filter((profile) =>
                    grants.some(
                      (row) =>
                        row.role === 'faculty' &&
                        row.user_id === profile.user_id,
                    ),
                  ),
                )}
              </select>
            </label>
            <label>
              Program
              <select name="program" required>
                {programs.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.title}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={save.busy}>Assign faculty</button>
          </form>
          {staff.map((row) => (
            <div className="row" key={row.user_id + row.program_id}>
              {name(row.user_id)} ·{' '}
              {programs.find((item) => item.id === row.program_id)?.title}
              <button
                className="secondary"
                disabled={save.busy}
                onClick={() => remove('program_staff', row)}
              >
                Remove
              </button>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
