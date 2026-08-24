// components/ReviewModal.js
// Submit a public review for a business listing.
// Reviews go to status='pending' — require admin moderation before appearing publicly.
// Double-submit prevented by submitting boolean guard.
import { useState } from 'react'

// Max lengths must match /api/reviews.js server-side validation
const MAX_BODY = 5000
const MAX_NAME = 100
const MAX_COMPANY = 200
const MAX_TAGS_INPUT = 500  // total tags input string

export default function ReviewModal({ business, onClose }) {
  const [form, setForm] = useState({ name:'', company:'', rating:0, body:'', tags:'' })
  const [hover, setHover] = useState(0)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)  // prevent double submit
  const [success, setSuccess] = useState(false)

  const set = (k, v) => { setForm(f => ({...f,[k]:v})); setErrors(e => ({...e,[k]:''})) }

  function clientValidate() {
    const e = {}
    if (!form.name.trim() || form.name.trim().length < 2)    e.name   = 'Name must be at least 2 characters'
    if (form.name.trim().length > MAX_NAME)                  e.name   = `Name must be ${MAX_NAME} characters or fewer`
    if (!form.rating || form.rating < 1 || form.rating > 5) e.rating = 'Please select a star rating'
    if (!form.body.trim() || form.body.trim().length < 10)   e.body   = 'Review must be at least 10 characters'
    if (form.body.trim().length > MAX_BODY)                  e.body   = `Review must be ${MAX_BODY.toLocaleString()} characters or fewer`
    if (form.company && form.company.trim().length > MAX_COMPANY) e.company = `Company name must be ${MAX_COMPANY} characters or fewer`
    return e
  }

  async function submit() {
    const ce = clientValidate()
    if (Object.keys(ce).length) { setErrors(ce); return }
    if (submitting) return
    setSubmitting(true); setLoading(true); setErrors({})

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({
          businessId:     business.id,
          reviewerName:   form.name.trim(),
          reviewerCompany: form.company.trim() || undefined,
          rating:         form.rating,
          body:           form.body.trim(),
          tags:           form.tags.split(',').map(t => t.trim().slice(0,50)).filter(Boolean).slice(0,10)
        })
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 429) {
          setErrors({ _general:'Too many reviews submitted. Please wait before submitting another.' })
        } else if (data.details) {
          const se = {}
          data.details.forEach(d => { const [f,...r] = d.split(': '); se[f.replace('reviewer','')] = r.join(': ') })
          setErrors(se)
        } else {
          setErrors({ _general: data.error || 'Something went wrong. Please try again.' })
        }
      } else {
        setSuccess(true)
      }
    } catch(e) {
      setErrors({ _general:'Network error. Please check your connection and try again.' })
    }

    setLoading(false); setSubmitting(false)
  }

  const inp = k => ({ width:'100%', border:`1px solid ${errors[k]?'#E24B4A':'#D0DEDA'}`, borderRadius:8, padding:'9px 12px', fontSize:13.5, outline:'none' })
  const lb  = { fontSize:12.5, color:'#555', display:'block', marginBottom:5, fontWeight:500 }
  const fi  = { marginBottom:12 }
  const errTxt = { fontSize:11.5, color:'#E24B4A', marginTop:4 }
  const STARS = ['','Poor','Fair','Good','Very good','Excellent']

  return (
    <div
      style={{ position:'fixed', inset:0, background:'rgba(20,30,25,.5)', zIndex:500, display:'flex', alignItems:'center', justifyContent:'center', padding:'1rem' }}
      onClick={e => e.target === e.currentTarget && !loading && onClose()}
    >
      <div style={{ background:'#fff', borderRadius:18, maxWidth:500, width:'100%', maxHeight:'90vh', overflowY:'auto', padding:'1.5rem', position:'relative' }}>
        <button onClick={onClose} disabled={loading} style={{ position:'absolute', top:14, right:14, background:'#F4F6F4', border:'none', width:30, height:30, borderRadius:'50%', cursor:'pointer', fontSize:15, color:'#888' }}>✕</button>
        <h2 style={{ fontFamily:'Syne,sans-serif', fontSize:20, fontWeight:800, marginBottom:4 }}>Write a review</h2>
        <p style={{ fontSize:13, color:'#888', marginBottom:'1.25rem' }}>Review for: <strong>{business.name}</strong></p>

        {success ? (
          <div style={{ textAlign:'center', padding:'1rem 0' }}>
            <i className="ti ti-circle-check" style={{ fontSize:40, color:'#27500A', display:'block', marginBottom:12 }} />
            <h3 style={{ fontFamily:'Syne,sans-serif', fontSize:18, fontWeight:700, marginBottom:8 }}>Thank you!</h3>
            <p style={{ fontSize:13.5, color:'#888', lineHeight:1.6, marginBottom:16 }}>
              Your review has been submitted and will appear once approved by our moderation team — usually within 24 hours.
            </p>
            <button onClick={onClose} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:9, padding:'11px 24px', fontSize:14, fontWeight:600, cursor:'pointer' }}>Close</button>
          </div>
        ) : (
          <>
            {errors._general && (
              <div style={{ background:'#FCEBEB', borderRadius:8, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:12 }}>{errors._general}</div>
            )}

            {/* Star rating */}
            <div style={fi}>
              <label style={lb}>Your rating *</label>
              <div style={{ display:'flex', gap:6, marginBottom:4 }}>
                {[1,2,3,4,5].map(s => (
                  <button key={s} type="button"
                    onClick={() => set('rating', s)}
                    onMouseEnter={() => setHover(s)}
                    onMouseLeave={() => setHover(0)}
                    style={{ background:'none', border:'none', fontSize:28, cursor:'pointer', color:s<=(hover||form.rating)?'#D4A843':'#D0DEDA', transition:'color .1s' }}
                  >★</button>
                ))}
                {form.rating > 0 && (
                  <span style={{ fontSize:13, color:'#888', alignSelf:'center', marginLeft:4 }}>{STARS[form.rating]}</span>
                )}
              </div>
              {errors.rating && <div style={errTxt}>{errors.rating}</div>}
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              <div style={fi}>
                <label style={lb}>Your name *</label>
                <input style={inp('name')} value={form.name} maxLength={MAX_NAME} onChange={e => set('name', e.target.value)} placeholder="James Smith" />
                {errors.name && <div style={errTxt}>{errors.name}</div>}
              </div>
              <div style={fi}>
                <label style={lb}>Company <span style={{ color:'#999', fontWeight:400 }}>(optional)</span></label>
                <input style={inp('company')} value={form.company} maxLength={MAX_COMPANY} onChange={e => set('company', e.target.value)} placeholder="Acme Ltd" />
                {errors.company && <div style={errTxt}>{errors.company}</div>}
              </div>
            </div>

            <div style={fi}>
              <label style={lb}>Your review *</label>
              <textarea
                style={{ ...inp('body'), resize:'vertical' }}
                rows={4}
                value={form.body}
                maxLength={MAX_BODY}
                onChange={e => set('body', e.target.value)}
                placeholder="Describe your experience — quality, reliability, communication..."
              />
              <div style={{ display:'flex', justifyContent:'space-between', marginTop:3 }}>
                {errors.body ? <div style={errTxt}>{errors.body}</div> : <div />}
                <div style={{ fontSize:11, color: form.body.length > MAX_BODY * 0.9 ? '#D4A843' : '#AAA' }}>{form.body.length}/{MAX_BODY.toLocaleString()}</div>
              </div>
            </div>

            <div style={fi}>
              <label style={lb}>Tags <span style={{ color:'#999', fontWeight:400 }}>(optional — comma separated, max 10)</span></label>
              <input style={inp('tags')} value={form.tags} maxLength={MAX_TAGS_INPUT} onChange={e => set('tags', e.target.value)} placeholder="e.g. HDPE, On time, Good communication" />
            </div>

            <p style={{ fontSize:11.5, color:'#999', marginBottom:'1rem' }}>
              <i className="ti ti-shield-check" style={{ fontSize:13, verticalAlign:-2, marginRight:4 }} />
              Reviews are moderated before appearing publicly. We do not publish unverified claims about businesses.
            </p>

            <div style={{ display:'flex', gap:10 }}>
              <button onClick={onClose} disabled={loading} style={{ background:'#F4F6F4', color:'#3A4A3A', borderRadius:9, padding:'11px 22px', fontSize:13.5, fontWeight:600, border:'1px solid #E2EAE2', flexShrink:0, cursor:'pointer' }}>
                Cancel
              </button>
              <button
                onClick={submit}
                disabled={loading || submitting}
                style={{ background:'#1B4332', color:'#fff', borderRadius:9, padding:'11px 22px', fontSize:13.5, fontWeight:600, flex:1, opacity:(loading||submitting)?0.6:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8, cursor:'pointer' }}
              >
                {loading && <i className="ti ti-loader-2" style={{ fontSize:15, animation:'spin 1s linear infinite' }} />}
                {loading ? 'Submitting...' : 'Submit review'}
              </button>
            </div>
          </>
        )}
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
