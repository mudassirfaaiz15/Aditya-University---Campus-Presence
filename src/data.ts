import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const configured = Boolean(url && key)
export const db = createClient(
  url || 'http://localhost:54321',
  key || 'missing',
  { auth: { persistSession: true, autoRefreshToken: true } },
)
export async function read<T>(
  request: PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T> {
  const { data, error } = await request
  if (error) throw new Error(error.message)
  return data as T
}
export const campusTime = (value: string) =>
  new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value))
export type Official = {
  id: number
  name: string
  designation: string
  department: string
  cabin: string | null
  status: string
  confirmed_at: string | null
  expires_at: string | null
  expected_return: string | null
  note: string | null
  profile?: FacultyProfile
}
export type Student = {
  id: number
  roll: string
  name: string
  department: string | null
  section: string | null
  phone: string | null
  email: string | null
  proctor: string | null
  proctor_phone: string | null
}

export type FacultyProfile = {
  id: number
  source_url: string | null
  qualification: string | null
  experience: string | null
  photo_url: string | null
  profile_url: string | null
  research_url: string | null
  website_url: string | null
  linkedin_url: string | null
}
