import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

/** Project root URL only — strip /rest/v1 if pasted from the API docs. */
function normalizeSupabaseUrl(raw: string | undefined): string {
  const fallback = 'https://placeholder.supabase.co'
  if (!raw) return fallback
  try {
    const url = new URL(raw.trim())
    url.pathname = url.pathname.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '') || ''
    url.search = ''
    url.hash = ''
    return url.toString().replace(/\/$/, '')
  } catch {
    return fallback
  }
}

const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key'
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

export const getBrowserClient = (): SupabaseClient => {
  return createSupabaseClient(supabaseUrl, supabaseAnonKey)
}

export const getServerClient = (): SupabaseClient => {
  if (!serviceRoleKey) {
    return createSupabaseClient(supabaseUrl, supabaseAnonKey)
  }
  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}