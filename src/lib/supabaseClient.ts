import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

const looksReal = (v: string | undefined): v is string =>
  !!v && !v.includes('your-project-ref') && !v.includes('your-public-anon-key')

/** True when both env vars are present and not still the placeholder text. */
export const hasSupabaseConfig = looksReal(url) && looksReal(anonKey)

/**
 * Single shared client. Only ever holds the PUBLIC anon key — every table
 * forces Row Level Security, so the key alone grants access to nothing.
 */
export const supabase: SupabaseClient | null = hasSupabaseConfig
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'nocturne.auth',
      },
      realtime: { params: { eventsPerSecond: 4 } },
    })
  : null
