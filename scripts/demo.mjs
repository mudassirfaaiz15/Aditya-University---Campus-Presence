import { createClient } from '@supabase/supabase-js'
const url = process.env.VITE_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY
const password = process.env.DEMO_PASSWORD
if (!url || !secret || !password || password.length < 16)
  throw new Error(
    'Set VITE_SUPABASE_URL, SUPABASE_SECRET_KEY, and a DEMO_PASSWORD of at least 16 characters.',
  )
const db = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
})
function check({ data, error }) {
  if (error) throw error
  return data
}
const accounts = {
  student: 'student',
  faculty: 'faculty',
  'faculty-two': 'faculty',
  assistant: 'assistant',
  'assistant-two': 'assistant',
  admin: 'admin',
}
const known = new Map()
for (let page = 1; ; page++) {
  const { users } = check(await db.auth.admin.listUsers({ page, perPage: 100 }))
  for (const user of users) known.set(user.email, user)
  if (users.length < 100) break
}
for (const [alias, role] of Object.entries(accounts)) {
  const email = alias + '@campus-demo.example.com'
  const existing = known.get(email)
  const data = existing
    ? check(
        await db.auth.admin.updateUserById(existing.id, {
          password,
          email_confirm: true,
        }),
      )
    : check(
        await db.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { name: alias + ' Demo' },
        }),
      )
  check(
    await db
      .from('user_roles')
      .upsert(
        { user_id: data.user.id, role },
        { onConflict: 'user_id,role', ignoreDuplicates: true },
      ),
  )
}
console.log(
  'Demo accounts provisioned. Run supabase/demo-data.sql to add the sample records.',
)
