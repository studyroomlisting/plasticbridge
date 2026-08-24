// components/ListingModal.js
// Business listing creation modal.
// Includes social media URL fields with platform-specific validation.
// Two-layer validation: client (here) + server (/api/businesses).
import { useState } from 'react'
import { VALID_CATEGORIES, CATEGORY_LABELS, validateEmail, validateRequired, validateUrl, validatePhone, validateYouTubeUrl, validateLinkedInUrl, validateTwitterUrl, validateInstagramUrl, validateFacebookUrl } from '../lib/validate'

const SOCIAL_FIELDS = [
  { key:'website',       label:'Website',   placeholder:'www.yourbusiness.co.uk',          icon:'ti-world',         validate: validateUrl,           hint: null },
  { key:'youtube_url',   label:'YouTube',   placeholder:'youtube.com/c/YourChannel',        icon:'ti-brand-youtube', validate: validateYouTubeUrl,    hint: 'youtube.com or youtu.be' },
  { key:'linkedin_url',  label:'LinkedIn',  placeholder:'linkedin.com/company/yourcompany', icon:'ti-brand-linkedin',validate: validateLinkedInUrl,   hint: 'linkedin.com' },
  { key:'twitter_url',   label:'Twitter / X', placeholder:'x.com/yourhandle',             icon:'ti-brand-x',       validate: validateTwitterUrl,    hint: 'twitter.com or x.com' },
  { key:'instagram_url', label:'Instagram', placeholder:'instagram.com/yourhandle',         icon:'ti-brand-instagram',validate: validateInstagramUrl, hint: 'instagram.com' },
  { key:'facebook_url',  label:'Facebook',  placeholder:'facebook.com/yourpage',            icon:'ti-brand-facebook',validate: validateFacebookUrl,  hint: 'facebook.com' },
]

export default function ListingModal({ onClose }) {
  const [form, setForm] = useState({
    name:'', category:'recycler', location:'', email:'', phone:'', tags:'', description:'',
    website:'', youtube_url:'', linkedin_url:'', twitter_url:'', instagram_url:'', facebook_url:''
  })
  const [loading, setLoading]   = useState(false)
  const [success, setSuccess]   = useState(false)
  const [errors, setErrors]     = useState({})
  const [showSocial, setShowSocial] = useState(false)

  const set = (k, v) => { setForm(f=>({...f,[k]:v})); setErrors(e=>({...e,[k]:''})) }

  function clientValidate() {
    const e = {}
    if (!validateRequired(form.name, 2, 150))    e.name     = 'Business name must be 2–150 characters'
    if (!validateRequired(form.location, 3, 200)) e.location = 'Location must be 3–200 characters'
    if (!validateEmail(form.email))               e.email    = 'Please enter a valid email address'
    if (!VALID_CATEGORIES.includes(form.category)) e.category = 'Please select a valid business type'
    if (form.phone && !validatePhone(form.phone)) e.phone    = 'Please enter a valid phone number'
    // Social URL validation — platform-specific
    SOCIAL_FIELDS.forEach(f => {
      if (form[f.key] && !f.validate(form[f.key])) {
        e[f.key] = f.hint ? `Must be a valid ${f.label} URL (${f.hint})` : `Must be a valid URL`
      }
    })
    if (form.description && form.description.length > 2000) e.description = 'Description must be 2000 characters or fewer'
    return e
  }

  async function submit() {
    const ce = clientValidate()
    if (Object.keys(ce).length) { setErrors(ce); return }
    setLoading(true); setErrors({})
    try {
      const res = await fetch('/api/businesses', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({
          name: form.name, category: form.category, location: form.location,
          email: form.email, phone: form.phone || undefined,
          tags: form.tags.split(',').map(t=>t.trim()).filter(Boolean),
          description: form.description || undefined,
          website:       form.website       || undefined,
          youtube_url:   form.youtube_url   || undefined,
          linkedin_url:  form.linkedin_url  || undefined,
          twitter_url:   form.twitter_url   || undefined,
          instagram_url: form.instagram_url || undefined,
          facebook_url:  form.facebook_url  || undefined,
        })
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.details) {
          const se = {}; data.details.forEach(d => { const [f,...r]=d.split(': '); se[f]=r.join(': ') }); setErrors(se)
        } else setErrors({ _general: data.error || 'Something went wrong. Please try again.' })
      } else { setSuccess(true) }
    } catch(e) { setErrors({ _general:'Network error. Please try again.' }) }
    setLoading(false)
  }

  const inp = k => ({ width:'100%', border:`1px solid ${errors[k]?'#E24B4A':'#D0DEDA'}`, borderRadius:8, padding:'9px 12px', fontSize:13.5, outline:'none' })
  const lb  = { fontSize:12.5, color:'#555', display:'block', marginBottom:5, fontWeight:500 }
  const fi  = { marginBottom:12 }
  const errTxt = { fontSize:11.5, color:'#E24B4A', marginTop:4 }
  const r2  = { display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }

  return (
    <div style={{position:'fixed',inset:0,background:'rgba(20,30,25,.5)',zIndex:500,display:'flex',alignItems:'center',justifyContent:'center',padding:'1rem'}}
      onClick={e=>e.target===e.currentTarget&&!loading&&onClose()}>
      <div style={{background:'#fff',borderRadius:18,maxWidth:580,width:'100%',maxHeight:'92vh',overflowY:'auto',padding:'1.5rem',position:'relative'}}>
        <button onClick={onClose} disabled={loading} style={{position:'absolute',top:14,right:14,background:'#F4F6F4',border:'none',width:30,height:30,borderRadius:'50%',cursor:'pointer',fontSize:15,color:'#888'}}>✕</button>

        {success ? (
          <div style={{textAlign:'center',padding:'1rem 0'}}>
            <div style={{width:56,height:56,borderRadius:'50%',background:'#EAF3DE',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 1rem'}}>
              <i className="ti ti-circle-check" style={{fontSize:26,color:'#27500A'}}/>
            </div>
            <h2 style={{fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:800,marginBottom:8}}>Listing submitted!</h2>
            <p style={{fontSize:13.5,color:'#888',lineHeight:1.7,marginBottom:20}}>Your business has been submitted for review. We'll have it live within 24 hours.</p>
            <div style={{background:'#F4F7F4',borderRadius:12,padding:'1rem',textAlign:'left',marginBottom:20}}>
              <div style={{fontSize:12,fontWeight:600,letterSpacing:'.08em',textTransform:'uppercase',color:'#888',marginBottom:10}}>What happens next</div>
              {['We review your listing (usually within 24 hours)','You receive a confirmation email when live','Sign in to your dashboard to manage enquiries','Upgrade to Verified for more visibility'].map((s,i)=>(
                <div key={i} style={{display:'flex',alignItems:'flex-start',gap:8,marginBottom:8}}>
                  <div style={{width:20,height:20,borderRadius:'50%',background:'#1B4332',color:'#fff',fontSize:11,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>{i+1}</div>
                  <span style={{fontSize:13,color:'#3A4A3A',lineHeight:1.5}}>{s}</span>
                </div>
              ))}
            </div>
            <button onClick={onClose} style={{width:'100%',background:'#1B4332',color:'#fff',border:'none',borderRadius:9,padding:'11px',fontSize:14,fontWeight:600,cursor:'pointer'}}>Got it, close</button>
          </div>
        ) : (
          <>
            <h2 style={{fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:800,marginBottom:4}}>List your business</h2>
            <p style={{fontSize:13,color:'#888',marginBottom:'1.25rem'}}>Free to list. Start receiving enquiries from buyers across the UK plastic industry.</p>
            {errors._general && <div style={{background:'#FCEBEB',borderRadius:8,padding:'10px 14px',color:'#A32D2D',fontSize:13,marginBottom:12}}>{errors._general}</div>}

            {/* Required fields */}
            <div style={fi}>
              <label style={lb}>Business name *</label>
              <input style={inp('name')} value={form.name} onChange={e=>set('name',e.target.value)} placeholder="e.g. Greenline Recycling Ltd" maxLength={150}/>
              {errors.name && <div style={errTxt}>{errors.name}</div>}
            </div>
            <div style={r2}>
              <div style={fi}>
                <label style={lb}>Business type *</label>
                <select style={{...inp('category'),background:'#fff',cursor:'pointer'}} value={form.category} onChange={e=>set('category',e.target.value)}>
                  {VALID_CATEGORIES.map(v=><option key={v} value={v}>{CATEGORY_LABELS[v]}</option>)}
                </select>
                {errors.category && <div style={errTxt}>{errors.category}</div>}
              </div>
              <div style={fi}>
                <label style={lb}>Location *</label>
                <input style={inp('location')} value={form.location} onChange={e=>set('location',e.target.value)} placeholder="e.g. Birmingham, Midlands" maxLength={200}/>
                {errors.location && <div style={errTxt}>{errors.location}</div>}
              </div>
            </div>
            <div style={r2}>
              <div style={fi}>
                <label style={lb}>Contact email *</label>
                <input style={inp('email')} type="email" value={form.email} onChange={e=>set('email',e.target.value)} placeholder="you@business.co.uk"/>
                {errors.email && <div style={errTxt}>{errors.email}</div>}
              </div>
              <div style={fi}>
                <label style={lb}>Phone <span style={{color:'#999',fontWeight:400}}>(optional)</span></label>
                <input style={inp('phone')} value={form.phone} onChange={e=>set('phone',e.target.value)} placeholder="0121 ..." type="tel"/>
                {errors.phone && <div style={errTxt}>{errors.phone}</div>}
              </div>
            </div>
            <div style={fi}>
              <label style={lb}>Materials / specialisations <span style={{color:'#999',fontWeight:400}}>(comma separated)</span></label>
              <input style={inp('tags')} value={form.tags} onChange={e=>set('tags',e.target.value)} placeholder="e.g. HDPE, PP, ISO 14001"/>
            </div>
            <div style={fi}>
              <label style={lb}>About your business <span style={{color:'#999',fontWeight:400}}>(optional, max 2000 chars)</span></label>
              <textarea style={{...inp('description'),resize:'vertical'}} rows={3} value={form.description} onChange={e=>set('description',e.target.value.slice(0,2000))} placeholder="What you do, materials you handle, capacity..."/>
              <div style={{display:'flex',justifyContent:'flex-end',marginTop:3}}>
                <div style={{fontSize:11,color:'#AAA'}}>{form.description.length}/2000</div>
              </div>
            </div>

            {/* Social / online presence — collapsible */}
            <div style={{border:'1px solid #E2EAE2',borderRadius:10,marginBottom:14,overflow:'hidden'}}>
              <button type="button" onClick={()=>setShowSocial(s=>!s)} style={{width:'100%',background:'#F4F7F4',border:'none',padding:'10px 14px',fontSize:13.5,fontWeight:500,color:'#3A4A3A',cursor:'pointer',display:'flex',justifyContent:'space-between',alignItems:'center',textAlign:'left'}}>
                <span><i className="ti ti-link" style={{fontSize:14,verticalAlign:-2,marginRight:6}}/>Online presence & social media <span style={{fontSize:12,color:'#999'}}>(optional)</span></span>
                <i className={`ti ti-chevron-${showSocial?'up':'down'}`} style={{fontSize:14,color:'#888'}}/>
              </button>
              {showSocial && (
                <div style={{padding:'12px 14px'}}>
                  <p style={{fontSize:12,color:'#888',marginBottom:12}}>Add your website and social media links. Each field validates that the URL is for the correct platform.</p>
                  {SOCIAL_FIELDS.map(f => (
                    <div key={f.key} style={{...fi,marginBottom:10}}>
                      <label style={{...lb,display:'flex',alignItems:'center',gap:6}}>
                        <i className={`ti ${f.icon}`} style={{fontSize:14,color:'#888'}}/>
                        {f.label}
                      </label>
                      <input
                        style={inp(f.key)}
                        value={form[f.key]}
                        onChange={e=>set(f.key,e.target.value)}
                        placeholder={f.placeholder}
                        type="url"
                        maxLength={500}
                      />
                      {errors[f.key]
                        ? <div style={errTxt}>{errors[f.key]}</div>
                        : f.hint && <div style={{fontSize:11,color:'#AAA',marginTop:3}}>Must be a {f.label} URL ({f.hint})</div>
                      }
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{display:'flex',gap:10,marginTop:'1rem'}}>
              <button onClick={onClose} disabled={loading} style={{background:'#F4F6F4',color:'#3A4A3A',borderRadius:9,padding:'11px 22px',fontSize:13.5,fontWeight:600,border:'1px solid #E2EAE2',flexShrink:0,cursor:'pointer'}}>Cancel</button>
              <button onClick={submit} disabled={loading} style={{background:'#1B4332',color:'#fff',borderRadius:9,padding:'11px 22px',fontSize:13.5,fontWeight:600,flex:1,opacity:loading?0.6:1,display:'flex',alignItems:'center',justifyContent:'center',gap:8,cursor:'pointer'}}>
                {loading&&<i className="ti ti-loader-2" style={{fontSize:15,animation:'spin 1s linear infinite'}}/>}
                {loading?'Submitting...':'Add my business — free'}
              </button>
            </div>
            <p style={{fontSize:11.5,color:'#999',marginTop:10,textAlign:'center'}}>
              By listing, you agree to our <a href="/terms" style={{color:'#1B4332'}}>Terms of Service</a>.
            </p>
          </>
        )}
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
