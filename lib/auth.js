import { supabase } from './supabase'
export async function signInWithEmail(email) {
  const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
  return { error }
}
export async function signInWithProvider(provider) {
  const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } })
  return { data, error }
}
export async function sendPasswordReset(email) {
  const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/auth/reset-password` : `${process.env.NEXT_PUBLIC_SITE_URL}/auth/reset-password`
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
  return { error }
}
export async function updatePassword(newPassword) {
  const { data, error } = await supabase.auth.updateUser({ password: newPassword })
  return { data, error }
}
export async function signOut() {
  const { error } = await supabase.auth.signOut()
  return { error }
}
export async function getSession() {
  const { data } = await supabase.auth.getSession()
  return data.session
}
export async function getUser() {
  const { data } = await supabase.auth.getUser()
  return data.user
}
export function onAuthChange(cb) {
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => cb(session, event))
  return () => subscription.unsubscribe()
}

// ── Shared email helper ───────────────────────────────────────
// Used by API routes to send transactional emails via Resend.
// Returns { sent:true } or { sent:false, reason:string }
export async function sendTransactionalEmail({ to, subject, html, reply_to }) {
  if (!process.env.RESEND_API_KEY) return { sent:false, reason:'Resend not configured' }
  try {
    const { Resend } = await import('resend')
    const resend = new Resend(process.env.RESEND_API_KEY)
    const from = process.env.RESEND_FROM_EMAIL || 'notifications@plasticbridge.co.uk'
    await resend.emails.send({ from, to, subject, html, ...(reply_to ? { reply_to } : {}) })
    return { sent:true }
  } catch(e) {
    console.error('Email send failed:', e.message)
    return { sent:false, reason:e.message }
  }
}
