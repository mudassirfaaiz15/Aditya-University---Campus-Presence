import { createClient } from 'npm:@supabase/supabase-js@2.120.0'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
}

function reply(status: number, message: string) {
  return new Response(JSON.stringify({ message }), { status, headers })
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return reply(405, 'Use POST.')
  const reader = request.body?.getReader()
  if (!reader)
    return reply(400, 'Enter a campus ID, activation code and password.')
  let input = ''
  let bytes = 0
  const decoder = new TextDecoder()
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      bytes += chunk.value.byteLength
      if (bytes > 4096) {
        await reader.cancel()
        return reply(413, 'Registration details are too large.')
      }
      input += decoder.decode(chunk.value, { stream: true })
    }
    input += decoder.decode()
  } catch {
    return reply(400, 'Registration details could not be read.')
  }
  let fields: Record<string, unknown>
  try {
    const value: unknown = JSON.parse(input)
    if (typeof value !== 'object' || value === null || Array.isArray(value))
      throw new Error()
    fields = value as Record<string, unknown>
  } catch {
    return reply(400, 'Registration details could not be read.')
  }
  const { kind } = fields
  const id = typeof fields.id === 'string' ? fields.id.trim().toLowerCase() : ''
  const activation =
    typeof fields.activation === 'string'
      ? fields.activation.trim().toLowerCase()
      : ''
  const password = typeof fields.password === 'string' ? fields.password : ''
  if (
    (kind !== 'student' && kind !== 'official' && kind !== 'operator') ||
    !/^[a-z0-9][a-z0-9_-]{2,47}$/.test(id) ||
    !/^[a-f0-9]{36}$/.test(activation)
  )
    return reply(400, 'Check your role, campus ID and activation code.')
  if (password.length < 12 || new TextEncoder().encode(password).length > 72)
    return reply(
      400,
      'Choose a password with at least 12 characters and at most 72 UTF-8 bytes.',
    )

  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey)
    return reply(503, 'Campus registration is unavailable.')
  const client = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const email =
    (kind === 'student' ? 'student-' : 'employee-') +
    id +
    '@campus-id.example.com'
  const { data, error } = await client.rpc('reserve_campus_enrollment', {
    email_alias: email,
    kind,
    activation,
  })
  if (error)
    return reply(503, 'Campus registration is temporarily unavailable.')
  if (!data)
    return reply(
      403,
      'This campus ID and activation code could not be verified. Check the selected role or ask your administrator for a new code.',
    )

  const { error: createError } = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { campus_booking: data.booking, campus_kind: kind },
    user_metadata: { name: data.name },
  })
  if (createError) {
    await client.rpc('release_campus_enrollment', { booking: data.booking })
    if (createError.code === 'weak_password')
      return reply(400, 'Choose a stronger password.')
    return reply(
      409,
      'Campus registration could not be completed. Try signing in if you already activated this ID, or contact your administrator.',
    )
  }
  return reply(
    201,
    'Your campus account is ready. Sign in with the ID and password you chose.',
  )
})
