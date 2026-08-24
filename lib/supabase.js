// lib/supabase.js
// SECURITY: getAdminClient() uses SUPABASE_SERVICE_ROLE_KEY — NEVER call this from browser code.
// Only import getAdminClient() in pages/api/* files.
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

// Warn on missing env vars — don't throw (throws break Next.js build if vars missing)
if (typeof window !== 'undefined' && (!url || !anon)) {
  console.error('[PlasticBridge] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY')
}

// Browser-safe client — uses anon key only
export const supabase = createClient(url || 'https://placeholder.supabase.co', anon || 'placeholder', {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  }
})

// Server-only admin client — never use in browser/frontend code
// Throws at call time (not module load time) so Next.js build doesn't fail
export function getAdminClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set — getAdminClient() must only be called server-side')
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })
}
