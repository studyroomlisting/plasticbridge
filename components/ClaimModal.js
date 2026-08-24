// components/ClaimModal.js
// Business ownership claim modal — two outcomes:
// 1. Email matches listing → auto-approved → magic link sent
// 2. Email doesn't match → pending → admin reviews within 24h
//
// SECURITY: submitting claim is public but rate-limited (3/hr per IP on server)
// Double-submit prevented by submitting boolean guard
import { useState } from 'react'

function validateEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e||'').trim()) }

export default function ClaimModal({ business, onClose }) {
  const [form, setForm] = useState({ name:'', email:'', role:'' })
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false) // prevent double-submit
  const [result, setResult] = useState(null)
  const [errors, setErrors] = useState({})

  const set = (k, v) => { setForm(f => ({...f,[k]:v})); setErrors(e => ({...e,[k]:''})) }

  function clientValidate() {
    const e = {}
    if (!form.name.trim() || form.name.trim().length < 2) e.name = 'Name must be at least 2 characters'
    if (form.name.trim().length > 100) e.name = 'Name must be 100 characters or fewer'
    if (!validateEmail(form.email)) e.email = 'Please enter a valid email address'
    if (form.role && form.role.trim().length > 100) e.role = 'Role must be 100 characters or fewer'
    return e
  }

  async function submit() {
    const ce = clientValidate()
    if (Object.keys(ce).length) { setErrors(ce); return }
    if (submitting) return
    setSubmitting(true); setLoading(true); setErrors({})

    try {
      // Step 1: submit claim
      const claimRes = await fetch('/api/claim', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({
          businessId:    business.id,
          requesterName: form.name.trim(),
          requesterEmail: form.email.trim().toLowerCase(),
          requesterRole: form.role.trim() || undefined
        })
      })
      const claimData = await claimRes.json()

      if (!claimRes.ok) {
        if (claimRes.status === 429) {
          setErrors({ _general:'Too many claim requests. Please wait before trying again.' })
        } else if (claimRes.status === 409) {
          // Already claimed or duplicate — show specific message as result
          setResult({ autoApproved: false, isDuplicate: true, message: claimData.error })
        } else {
          setErrors({ _general: claimData.error || 'Something went wrong. Please try again.' })
        }
        setLoading(false); setSubmitting(false)
        return
      }

      // Step 2: attempt auto-approval (no admin key — email match only)
      const approveRes = await fetch('/api/claim/approve', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({ claimId: claimData.claim.id })
        // Note: no x-admin-key header here — force:true not sent
      })
      const approveData = await approveRes.json()

      if (approveData.autoApproved) {
        setResult({
          autoApproved: true,
          message: "Email verified — we've sent a login link to your email address. Click it to access your dashboard."
        })
      } else {
        // 202 — email doesn't match, left pending
        setResult({
          autoApproved: false,
          message: "Claim submitted. Your email doesn't match the one on file, so we'll review it manually within 24 hours."
        })
      }
    } catch(e) {
      setErrors({ _general: 'Network error. Please check your connection and try again.' })
    }

    setLoading(false); setSubmitting(false)
  }

  const inp = k => ({ width:'100%', border:`1px solid ${errors[k]?'#E24B4A':'#D0DEDA'}`, borderRadius:8, padding:'9px 12px', fontSize:13.5, outline:'none' })
  const lb = { fontSize:12.5, color:'#555', display:'block', marginBottom:5, fontWeight:500 }
  const fi = { marginBottom:12 }
  const errTxt = { fontSize:11.5, color:'#E24B4A', marginTop:4 }

  return (
    <div
      style={{ position:'fixed', inset:0, background:'rgba(20,30,25,.5)', zIndex:500, display:'flex', alignItems:'center', justifyContent:'center', padding:'1rem' }}
      onClick={e => e.target === e.currentTarget && !loading && onClose()}
    >
      <div style={{ background:'#fff', borderRadius:18, maxWidth:480, width:'100%', padding:'1.5rem', position:'relative' }}>
        <button onClick={onClose} disabled={loading} style={{ position:'absolute', top:14, right:14, background:'#F4F6F4', border:'none', width:30, height:30, borderRadius:'50%', cursor:'pointer', fontSize:15, color:'#888' }}>✕</button>
        <h2 style={{ fontFamily:'Syne,sans-serif', fontSize:20, fontWeight:800, marginBottom:4 }}>Claim this listing</h2>
        <p style={{ fontSize:13, color:'#888', marginBottom:'1.25rem' }}>
          Are you the owner of <strong>{business.name}</strong>? Verify your details to manage this profile, see enquiries, and access AI insights.
        </p>

        {result ? (
          <div style={{ background:result.autoApproved?'#EAF3DE':result.isDuplicate?'#FCEBEB':'#FAEEDA', borderRadius:10, padding:'14px 16px', fontSize:13.5, color:result.autoApproved?'#27500A':result.isDuplicate?'#A32D2D':'#854F0B', display:'flex', gap:8, alignItems:'flex-start' }}>
            <i className={`ti ti-${result.autoApproved?'circle-check':result.isDuplicate?'alert-circle':'clock'}`} style={{ fontSize:18, flexShrink:0, marginTop:2 }} />
            <span>{result.message}</span>
          </div>
        ) : (
          <>
            {errors._general && (
              <div style={{ background:'#FCEBEB', borderRadius:8, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:12 }}>{errors._general}</div>
            )}

            <div style={fi}>
              <label style={lb}>Your name *</label>
              <input style={inp('name')} value={form.name} onChange={e=>set('name',e.target.value)} placeholder="James Smith" maxLength={100} />
              {errors.name && <div style={errTxt}>{errors.name}</div>}
            </div>

            <div style={fi}>
              <label style={lb}>Your work email *</label>
              <input style={inp('email')} type="email" value={form.email} onChange={e=>set('email',e.target.value)} placeholder="you@business.co.uk" maxLength={254} />
              {errors.email && <div style={errTxt}>{errors.email}</div>}
              <p style={{ fontSize:11.5, color:'#999', marginTop:5 }}>
                For instant verification, use the email listed for this business
                {business.email ? ` (${business.email})` : ' (none on file)'}.
              </p>
            </div>

            <div style={fi}>
              <label style={lb}>Your role <span style={{ color:'#999', fontWeight:400 }}>(optional)</span></label>
              <input style={inp('role')} value={form.role} onChange={e=>set('role',e.target.value)} placeholder="e.g. Owner, General Manager" maxLength={100} />
              {errors.role && <div style={errTxt}>{errors.role}</div>}
            </div>

            <div style={{ display:'flex', gap:10, marginTop:'1rem' }}>
              <button onClick={onClose} disabled={loading} style={{ background:'#F4F6F4', color:'#3A4A3A', borderRadius:9, padding:'11px 22px', fontSize:13.5, fontWeight:600, border:'1px solid #E2EAE2', flexShrink:0, cursor:'pointer' }}>
                Cancel
              </button>
              <button
                onClick={submit}
                disabled={loading || submitting}
                style={{ background:'#1B4332', color:'#fff', borderRadius:9, padding:'11px 22px', fontSize:13.5, fontWeight:600, flex:1, opacity:(loading||submitting)?0.6:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8, cursor:'pointer' }}
              >
                {loading && <i className="ti ti-loader-2" style={{ fontSize:15, animation:'spin 1s linear infinite' }} />}
                {loading ? 'Verifying...' : 'Claim this listing'}
              </button>
            </div>
          </>
        )}
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
