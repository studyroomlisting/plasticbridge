// pages/auth/callback.js
// Handles all Supabase Auth redirects:
//   - Magic link sign-in → redirect to dashboard
//   - Social OAuth → redirect to dashboard
//   - Password reset → redirect to /auth/reset-password
//
// detectSessionInUrl:true in supabase client picks up the hash token automatically.
import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/router'
import { supabase } from '../../lib/supabase'

export default function AuthCallback() {
  const router = useRouter()
  const [status, setStatus] = useState('verifying')
  const [errorMsg, setErrorMsg] = useState('')
  const statusRef = useRef('verifying') // useRef prevents stale closure in timeout

  function setStatusBoth(s) { statusRef.current = s; setStatus(s) }

  useEffect(() => {
    let timeout

    function doRedirect(session) {
      const params = new URLSearchParams(window.location.search)
      const redirect = params.get('redirect')
      const safe = redirect && redirect.startsWith('/') && !redirect.startsWith('/auth')
        ? redirect : '/dashboard'
      setTimeout(() => router.replace(safe), 600)
    }

    // 1. Check if session already exists (token consumed before component mounted)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setStatusBoth('success')
        clearTimeout(timeout)
        doRedirect(session)
      }
    })

    // 2. Listen for auth events
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        // User clicked password reset link — send to reset page
        clearTimeout(timeout)
        setStatusBoth('recovery')
        setTimeout(() => router.replace('/auth/reset-password'), 400)
        return
      }
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session) {
        setStatusBoth('success')
        clearTimeout(timeout)
        doRedirect(session)
      }
    })

    // 3. Timeout — link expired or already used (magic link) or OAuth failed (social)
    timeout = setTimeout(() => {
      if (statusRef.current === 'verifying') {
        setStatusBoth('error')
        setErrorMsg('Sign-in failed or the link has expired. Please try again.')
      }
    }, 10000)

    return () => { subscription.unsubscribe(); clearTimeout(timeout) }
  }, [])

  const s = {
    page: { minHeight:'100vh', background:'#F4F7F4', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'DM Sans,sans-serif' },
    box:  { background:'#fff', borderRadius:18, maxWidth:380, width:'100%', padding:'2.5rem', textAlign:'center', boxShadow:'0 4px 40px rgba(0,0,0,.08)', margin:'1rem' },
    icon: bg => ({ width:52, height:52, borderRadius:'50%', background:bg, display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 1.25rem' }),
    h2:   { fontFamily:'Syne,sans-serif', fontSize:20, fontWeight:800, marginBottom:8 },
    p:    { fontSize:13.5, color:'#888', lineHeight:1.6 },
  }

  const STATES = {
    verifying: { icon:'ti-loader-2', spin:true,  bg:'#EAF3DE', color:'#1B4332', h:'Signing you in…',    p:'Verifying your sign-in. This only takes a moment.' },
    success:   { icon:'ti-circle-check',          bg:'#EAF3DE', color:'#27500A', h:'Signed in!',          p:'Redirecting to your dashboard…' },
    recovery:  { icon:'ti-lock-open',             bg:'#EAF3DE', color:'#27500A', h:'Link verified!',      p:'Taking you to reset your password…' },
    error:     { icon:'ti-alert-circle',          bg:'#FCEBEB', color:'#A32D2D', h:'Sign-in failed',      p:errorMsg },
  }

  const st = STATES[status] || STATES.verifying

  return (
    <>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} *{box-sizing:border-box;margin:0;padding:0}`}</style>
      <link href="https://fonts.googleapis.com/css2?family=Syne:wght@800&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css" />
      <div style={s.page}>
        <div style={s.box}>
          <div style={s.icon(st.bg)}>
            <i className={`ti ${st.icon}`} style={{ fontSize:24, color:st.color, ...(st.spin ? { animation:'spin 1s linear infinite' } : {}) }} />
          </div>
          <h2 style={s.h2}>{st.h}</h2>
          <p style={s.p}>{st.p}</p>
          {status === 'error' && (
            <div style={{ marginTop:20, display:'flex', flexDirection:'column', gap:8 }}>
              <a href="/auth/signin">
                <button style={{ width:'100%', background:'#1B4332', color:'#fff', border:'none', borderRadius:10, padding:'12px', fontSize:14, fontWeight:600, cursor:'pointer' }}>
                  Try signing in again
                </button>
              </a>
              <a href="/auth/forgot-password" style={{ textAlign:'center', fontSize:13, color:'#888', display:'block' }}>
                Forgot password? Reset it →
              </a>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
