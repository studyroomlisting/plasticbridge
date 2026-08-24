// pages/auth/register.js
// Two-step registration:
// Step 1 — personal details (name, email)
// Step 2 — business details (name, type, location, phone)
// On submit: creates listing (pending_review) + sends magic link
// Categories imported from lib/validate.js — single source of truth
import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import useSession from '../../hooks/useSession'
import { signInWithEmail } from '../../lib/auth'
import { VALID_CATEGORIES, CATEGORY_LABELS, validateEmail, validatePhone } from '../../lib/validate'

export default function Register() {
  const router = useRouter()
  const { session, loading } = useSession()
  const [step, setStep]         = useState(1)
  const [form, setForm]         = useState({ fullName:'', email:'', businessName:'', category:'recycler', location:'', phone:'' })
  const [errors, setErrors]     = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone]         = useState(false)
  const [general, setGeneral]   = useState('')

  // Redirect if already signed in
  useEffect(() => { if (!loading && session) router.replace('/dashboard') }, [session, loading])

  const set = (k, v) => { setForm(f => ({...f,[k]:v})); setErrors(e => ({...e,[k]:''})); setGeneral('') }

  function validateStep1() {
    const e = {}
    const name = form.fullName.trim()
    if (!name || name.length < 2)   e.fullName = 'Please enter your full name (at least 2 characters)'
    if (name.length > 100)          e.fullName = 'Name must be 100 characters or fewer'
    if (!form.email.trim())         e.email = 'Please enter your email address'
    else if (!validateEmail(form.email)) e.email = 'Please enter a valid email address (e.g. you@business.co.uk)'
    return e
  }

  function validateStep2() {
    const e = {}
    const biz = form.businessName.trim()
    const loc = form.location.trim()
    if (!biz || biz.length < 2)    e.businessName = 'Please enter your business name (at least 2 characters)'
    if (biz.length > 150)          e.businessName = 'Business name must be 150 characters or fewer'
    if (!loc || loc.length < 3)    e.location = 'Please enter your location (e.g. Birmingham, Midlands)'
    if (loc.length > 200)          e.location = 'Location must be 200 characters or fewer'
    if (form.phone.trim() && !validatePhone(form.phone)) e.phone = 'Please enter a valid phone number'
    if (!VALID_CATEGORIES.includes(form.category)) e.category = 'Please select a valid business type'
    return e
  }

  function handleStep1() {
    const e = validateStep1()
    if (Object.keys(e).length) { setErrors(e); return }
    setStep(2)
  }

  async function handleSubmit() {
    const e = validateStep2()
    if (Object.keys(e).length) { setErrors(e); return }
    if (submitting) return
    setSubmitting(true); setGeneral('')
    try {
      // Step 1: Create the business listing
      const listRes = await fetch('/api/businesses', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({
          name:     form.businessName.trim(),
          category: form.category,
          location: form.location.trim(),
          email:    form.email.trim().toLowerCase(),
          phone:    form.phone.trim() || undefined
        })
      })
      if (!listRes.ok) {
        const d = await listRes.json()
        if (listRes.status === 409) {
          setGeneral(d.error || 'A listing for this business already exists.')
        } else if (listRes.status === 429) {
          setGeneral('Too many submissions. Please wait before trying again.')
        } else {
          setGeneral(d.error || 'Failed to create your listing. Please try again.')
        }
        setSubmitting(false); return
      }

      // Step 2: Send magic link
      const { error: authError } = await signInWithEmail(form.email.trim().toLowerCase())
      if (authError) throw new Error(authError.message || 'Failed to send login link. Please try again.')

      setDone(true)
    } catch(err) {
      setGeneral(err.message)
    }
    setSubmitting(false)
  }

  if (loading) return null

  const s = {
    page: { minHeight:'100vh', background:'#F4F7F4', display:'flex', alignItems:'center', justifyContent:'center', padding:'1rem', fontFamily:'DM Sans,sans-serif' },
    box:  { background:'#fff', borderRadius:18, maxWidth:500, width:'100%', padding:'2rem', boxShadow:'0 4px 40px rgba(0,0,0,.08)' },
    h1:   { fontFamily:'Syne,sans-serif', fontSize:22, fontWeight:800, marginBottom:4 },
    sub:  { fontSize:13.5, color:'#888', marginBottom:'1.5rem', lineHeight:1.6 },
    inp:  k => ({ width:'100%', border:`1px solid ${errors[k]?'#E24B4A':'#D0DEDA'}`, borderRadius:10, padding:'11px 14px', fontSize:14, outline:'none', background:'#fff', boxSizing:'border-box' }),
    lb:   { fontSize:12.5, fontWeight:500, color:'#555', display:'block', marginBottom:6, marginTop:14 },
    err:  { fontSize:11.5, color:'#E24B4A', marginTop:4 },
    prog: { width:'100%', height:4, background:'#E2EAE2', borderRadius:100, marginBottom:'1.5rem', overflow:'hidden' },
    fill: { height:'100%', borderRadius:100, background:'#1B4332', transition:'width .4s ease', width:step===1?'50%':'100%' },
  }

  if (done) return (
    <>
      <style>{`*{box-sizing:border-box;margin:0;padding:0}`}</style>
      <link href="https://fonts.googleapis.com/css2?family=Syne:wght@800&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css" />
      <div style={s.page}>
        <div style={{ ...s.box, textAlign:'center' }}>
          <div style={{ width:60, height:60, borderRadius:'50%', background:'#EAF3DE', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 1rem' }}>
            <i className="ti ti-circle-check" style={{ fontSize:28, color:'#27500A' }} />
          </div>
          <h1 style={s.h1}>You're on the list!</h1>
          <p style={{ ...s.sub, textAlign:'center', marginTop:8 }}>
            <strong>{form.businessName}</strong> has been submitted for review.<br /><br />
            We've sent a login link to <strong>{form.email}</strong>.<br />
            Click it to access your dashboard once your listing is approved (usually within 24 hours).
          </p>
          <div style={{ background:'#F4F7F4', borderRadius:12, padding:'1rem', textAlign:'left', marginBottom:20 }}>
            <div style={{ fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888', marginBottom:10 }}>What happens next</div>
            {['We review your listing (within 24 hours)','You receive an email when it goes live','Sign in to manage enquiries and AI insights','Upgrade to Verified for more visibility'].map((item, i) => (
              <div key={i} style={{ display:'flex', alignItems:'flex-start', gap:8, marginBottom:8 }}>
                <div style={{ width:20, height:20, borderRadius:'50%', background:'#1B4332', color:'#fff', fontSize:11, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>{i+1}</div>
                <span style={{ fontSize:13, color:'#3A4A3A', lineHeight:1.5 }}>{item}</span>
              </div>
            ))}
          </div>
          <Link href="/"><button style={{ width:'100%', background:'#1B4332', color:'#fff', borderRadius:10, padding:'12px', fontSize:14, fontWeight:600 }}>Back to homepage</button></Link>
        </div>
      </div>
    </>
  )

  return (
    <>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} *{box-sizing:border-box;margin:0;padding:0}`}</style>
      <link href="https://fonts.googleapis.com/css2?family=Syne:wght@800&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css" />
      <div style={s.page}>
        <div style={s.box}>
          <Link href="/" style={{ display:'flex', alignItems:'center', gap:10, marginBottom:'1.5rem' }}>
            <div style={{ width:34, height:34, borderRadius:9, background:'linear-gradient(135deg,#1B4332,#2D6A4F)', display:'flex', alignItems:'center', justifyContent:'center' }}>
              <i className="ti ti-leaf" style={{ fontSize:16, color:'#fff' }} />
            </div>
            <span style={{ fontFamily:'Syne,sans-serif', fontSize:17, fontWeight:800, color:'#1A1A1A' }}>Plastic<em style={{ fontStyle:'normal', color:'#1B4332' }}>Bridge</em></span>
          </Link>

          <div style={s.prog}><div style={s.fill} /></div>

          {step === 1 && (
            <>
              <h1 style={s.h1}>Create your account</h1>
              <p style={s.sub}>Step 1 of 2 — Your details</p>
              {general && <div style={{ background:'#FCEBEB', borderRadius:8, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:14 }}>{general}</div>}
              <div>
                <label style={s.lb}>Your full name *</label>
                <input style={s.inp('fullName')} value={form.fullName} onChange={e=>set('fullName',e.target.value)} placeholder="James Smith" maxLength={100} autoFocus />
                {errors.fullName && <div style={s.err}>{errors.fullName}</div>}
              </div>
              <div>
                <label style={s.lb}>Work email address *</label>
                <input style={s.inp('email')} type="email" value={form.email} onChange={e=>set('email',e.target.value)} placeholder="james@yourcompany.co.uk" maxLength={254} autoComplete="email" />
                {errors.email && <div style={s.err}>{errors.email}</div>}
              </div>
              <button onClick={handleStep1} style={{ width:'100%', background:'#1B4332', color:'#fff', borderRadius:10, padding:'12px', fontSize:14, fontWeight:600, marginTop:20 }}>
                Continue →
              </button>
              <p style={{ textAlign:'center', fontSize:13, color:'#999', marginTop:'1rem' }}>
                Already have an account?{' '}
                <Link href="/auth/signin" style={{ color:'#1B4332', fontWeight:600 }}>Sign in</Link>
              </p>
            </>
          )}

          {step === 2 && (
            <>
              <h1 style={s.h1}>About your business</h1>
              <p style={s.sub}>Step 2 of 2 — Your listing will appear after review (usually within 24 hours).</p>
              {general && <div style={{ background:'#FCEBEB', borderRadius:8, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:14 }}>{general}</div>}
              <div>
                <label style={s.lb}>Business name *</label>
                <input style={s.inp('businessName')} value={form.businessName} onChange={e=>set('businessName',e.target.value)} placeholder="Greenline Recycling Ltd" maxLength={150} autoFocus />
                {errors.businessName && <div style={s.err}>{errors.businessName}</div>}
              </div>
              <div>
                <label style={s.lb}>Business type *</label>
                <select style={{ ...s.inp('category'), cursor:'pointer' }} value={form.category} onChange={e=>set('category',e.target.value)}>
                  {/* Imported from lib/validate.js — single source of truth */}
                  {VALID_CATEGORIES.map(v => <option key={v} value={v}>{CATEGORY_LABELS[v]}</option>)}
                </select>
                {errors.category && <div style={s.err}>{errors.category}</div>}
              </div>
              <div>
                <label style={s.lb}>Location *</label>
                <input style={s.inp('location')} value={form.location} onChange={e=>set('location',e.target.value)} placeholder="e.g. Birmingham, Midlands" maxLength={200} />
                {errors.location && <div style={s.err}>{errors.location}</div>}
              </div>
              <div>
                <label style={s.lb}>Phone <span style={{ color:'#999', fontWeight:400 }}>(optional)</span></label>
                <input style={s.inp('phone')} value={form.phone} onChange={e=>set('phone',e.target.value)} placeholder="0121 ..." type="tel" maxLength={20} />
                {errors.phone && <div style={s.err}>{errors.phone}</div>}
              </div>
              <div style={{ display:'flex', gap:10, marginTop:20 }}>
                <button onClick={() => setStep(1)} disabled={submitting} style={{ background:'#F4F6F4', color:'#3A4A3A', border:'1px solid #E2EAE2', borderRadius:10, padding:'12px 20px', fontSize:14, fontWeight:600 }}>← Back</button>
                <button onClick={handleSubmit} disabled={submitting} style={{ flex:1, background:'#1B4332', color:'#fff', borderRadius:10, padding:'12px', fontSize:14, fontWeight:600, opacity:submitting?0.6:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                  {submitting && <i className="ti ti-loader-2" style={{ fontSize:15, animation:'spin 1s linear infinite' }} />}
                  {submitting ? 'Submitting...' : 'Submit listing & sign in'}
                </button>
              </div>
              <p style={{ fontSize:11.5, color:'#999', marginTop:12, textAlign:'center' }}>
                By registering, you agree to our <Link href="/terms" style={{ color:'#1B4332' }}>Terms of Service</Link> and <Link href="/privacy" style={{ color:'#1B4332' }}>Privacy Policy</Link>.
              </p>
            </>
          )}
        </div>
      </div>
    </>
  )
}
