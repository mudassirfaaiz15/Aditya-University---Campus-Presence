import { createClient } from 'npm:@supabase/supabase-js@2.120.0'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
}
const reply = (status: number, message: string) =>
  new Response(JSON.stringify({ message }), { status, headers })

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return reply(405, 'Use POST.')
  const reader = request.body?.getReader()
  if (!reader) return reply(400, 'Enter a campus ID and password.')
  const decoder = new TextDecoder()
  let input = ''
  let bytes = 0
  let fields: Record<string, unknown>
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > 4096) {
        await reader.cancel()
        return reply(413, 'Registration details are too large.')
      }
      input += decoder.decode(value, { stream: true })
    }
    const value: unknown = JSON.parse(input + decoder.decode())
    if (typeof value !== 'object' || value === null || Array.isArray(value))
      throw new Error()
    fields = value as Record<string, unknown>
  } catch {
    return reply(400, 'Registration details could not be read.')
  }

  const { kind } = fields
  const id = typeof fields.id === 'string' ? fields.id.trim().toLowerCase() : ''
  const password = typeof fields.password === 'string' ? fields.password : ''
  if (
    (kind !== 'student' && kind !== 'operator' && kind !== 'official') ||
    !/^[a-z0-9][a-z0-9_-]{2,47}$/.test(id)
  ) {
    return reply(400, 'Check your account type and campus ID.')
  }
  if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
    return reply(
      400,
      'Choose a password with at least 12 characters and at most 72 UTF-8 bytes.',
    )
  }

  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey)
    return reply(503, 'Campus registration is unavailable.')
  const client = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: booking, error } = await client.rpc(
    'reserve_campus_registration',
    { kind, identifier: id },
  )
  if (error)
    return reply(503, 'Campus registration is temporarily unavailable.')
  if (!booking)
    return reply(
      409,
      'A request or account already exists for this ID. Try signing in, or contact your campus administrator.',
    )

  const email =
    (kind === 'student' ? 'student-' : 'employee-') +
    id +
    '@campus-id.example.com'
  const { error: createError } = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { campus_booking: booking, campus_kind: kind },
    user_metadata: { name: id.toUpperCase() },
  })
  if (createError) {
    await client.rpc('release_campus_registration', { booking })
    if (createError.code === 'weak_password')
      return reply(400, 'Choose a stronger password.')
    return reply(
      503,
      'Campus registration could not be completed. Try again shortly.',
    )
  }
  return reply(
    201,
    'Account created. Sign in with your ID and password to check your approval status.',
  )
})
