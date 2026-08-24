// pages/business/[id].js
// Business profile page — loads by UUID or slug.
// Shows profile, approved reviews, similar businesses, enquiry form, claim button, review form.
import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import Nav from '../../components/Nav'
import Footer from '../../components/Footer'
import SEO from '../../components/SEO'
import ListingModal from '../../components/ListingModal'
import ClaimModal from '../../components/ClaimModal'
import ReviewModal from '../../components/ReviewModal'
import BusinessCard, { CATS, initials } from '../../components/BusinessCard'

function validateEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e||'').trim()) }

export default function BusinessProfile() {
  const router = useRouter()
  const { id } = router.query
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [showListing, setShowListing] = useState(false)
  const [showClaim, setShowClaim] = useState(false)
  const [showReview, setShowReview] = useState(false)
  const [showEnquiry, setShowEnquiry] = useState(false)
  const [form, setForm] = useState({ name:'', email:'', company:'', message:'' })
  const [fErrors, setFErrors] = useState({})
  const [enquirySent, setEnquirySent] = useState(false)
  const [enquiryLoading, setEnquiryLoading] = useState(false)
  const [enquirySubmitting, setEnquirySubmitting] = useState(false) // prevents double submit

  useEffect(() => {
    if (!id) return
    setLoading(true); setNotFound(false)
    fetch(`/api/businesses/${encodeURIComponent(id)}`)
      .then(r => { if (r.status === 404) { setNotFound(true); setLoading(false); return null } return r.json() })
      .then(d => { if (d) setData(d); setLoading(false) })
      .catch(() => { setNotFound(true); setLoading(false) })
  }, [id])

  function clientValidateEnquiry() {
    const e = {}
    if (!form.name.trim() || form.name.trim().length < 2) e.name = 'Name must be at least 2 characters'
    if (!form.name.trim() || form.name.trim().length > 100) e.name = 'Name must be 100 characters or fewer'
    if (!validateEmail(form.email)) e.email = 'Please enter a valid email address'
    if (!form.message.trim() || form.message.trim().length < 10) e.message = 'Message must be at least 10 characters'
    if (form.message.trim().length > 5000) e.message = 'Message must be 5000 characters or fewer'
    if (form.company && form.company.trim().length > 200) e.company = 'Company name must be 200 characters or fewer'
    return e
  }

  async function submitEnquiry() {
    const ce = clientValidateEnquiry()
    if (Object.keys(ce).length) { setFErrors(ce); return }
    if (enquirySubmitting) return // prevent double submit
    setEnquirySubmitting(true); setEnquiryLoading(true); setFErrors({})
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({
          businessId: data.business.id,
          senderName: form.name.trim(),
          senderEmail: form.email.trim(),
          senderCompany: form.company.trim() || undefined,
          message: form.message.trim()
        })
      })
      const json = await res.json()
      if (!res.ok) {
        if (res.status === 429) {
          setFErrors({ _g:'Too many enquiries submitted. Please wait before sending another.' })
        } else if (json.details) {
          const se = {}
          json.details.forEach(d => { const [f,...r] = d.split(': '); se[f.replace('sender','')] = r.join(': ') })
          setFErrors(se)
        } else {
          setFErrors({ _g: json.error || 'Something went wrong. Please try again.' })
        }
      } else {
        setEnquirySent(true)
        setTimeout(() => {
          setShowEnquiry(false)
          setTimeout(() => { setEnquirySent(false); setForm({ name:'', email:'', company:'', message:'' }) }, 300)
        }, 2200)
      }
    } catch(e) {
      setFErrors({ _g:'Network error. Please check your connection and try again.' })
    }
    setEnquiryLoading(false); setEnquirySubmitting(false)
  }

  if (loading) return (
    <>
      <Nav />
      <div style={{ padding:60, textAlign:'center', color:'#888' }}>
        <i className="ti ti-loader-2" style={{ fontSize:28, display:'block', marginBottom:10, animation:'spin 1s linear infinite' }} />
        Loading...
      </div>
      <Footer />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </>
  )

  if (notFound || !data?.business) return (
    <>
      <Nav />
      <div style={{ maxWidth:500, margin:'80px auto', textAlign:'center', padding:'0 20px' }}>
        <i className="ti ti-building-off" style={{ fontSize:48, color:'#C0CCC0' }} />
        <h2 style={{ fontFamily:'Syne,sans-serif', fontSize:20, marginTop:12 }}>Business not found</h2>
        <p style={{ color:'#888', marginTop:6, fontSize:14 }}>This listing doesn't exist or hasn't been approved yet.</p>
        <Link href="/directory">
          <button style={{ marginTop:16, background:'#1B4332', color:'#fff', border:'none', borderRadius:10, padding:'10px 22px', cursor:'pointer', fontSize:14, fontWeight:600 }}>Back to directory</button>
        </Link>
      </div>
      <Footer />
    </>
  )

  const { business, reviews, similar, searchMatches } = data
  const c = CATS[business.category] || CATS.manufacturer
  const inp = k => ({ width:'100%', border:`1px solid ${fErrors[k]?'#E24B4A':'#D0DEDA'}`, borderRadius:8, padding:'9px 12px', fontSize:13.5, outline:'none' })
  const errTxt = { fontSize:11.5, color:'#E24B4A', marginTop:4 }
  const card = { background:'#fff', border:'1px solid #E2EAE2', borderRadius:16, padding:'1.5rem', marginBottom:16 }

  return (
    <>
      <SEO
        title={business.name}
        description={`${business.name} — ${c.label} based in ${business.location}. ${business.description?.slice(0,120)||''}`}
        canonical={`/business/${business.slug || business.id}`}
        ogType="website"
      />
      <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh', background:'#F4F7F4' }}>
        <Nav onListClick={() => setShowListing(true)} />
        <div style={{ maxWidth:900, margin:'0 auto', padding:'1.5rem 40px 60px', width:'100%' }}>
          <Link href="/directory">
            <button style={{ background:'none', border:'none', color:'#3A4A3A', fontSize:13.5, display:'inline-flex', alignItems:'center', gap:6, marginBottom:16, cursor:'pointer' }}>
              <i className="ti ti-arrow-left" /> Back to directory
            </button>
          </Link>

          {/* Main profile card */}
          <div style={card}>
            <div style={{ display:'flex', gap:16, alignItems:'flex-start', marginBottom:'1.25rem' }}>
              <div style={{ width:64, height:64, borderRadius:12, background:c.color, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'Syne,sans-serif', fontWeight:800, fontSize:22, color:'#fff', flexShrink:0 }}>
                {initials(business.name)}
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', marginBottom:6 }}>
                  <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:22, fontWeight:800 }}>{business.name}</h1>
                  {business.verified && <span style={{ fontSize:11, background:'#EAF3DE', color:'#27500A', padding:'2px 10px', borderRadius:8, fontWeight:700 }}>✅ Verified</span>}
                  {business.featured && <span style={{ fontSize:11, background:'#FAEEDA', color:'#854F0B', padding:'2px 10px', borderRadius:8, fontWeight:700 }}>⭐ Featured</span>}
                </div>
                <div style={{ fontSize:13.5, color:'#888', marginBottom:6 }}>
                  <i className="ti ti-map-pin" style={{ fontSize:13, verticalAlign:-2 }} /> {business.location}
                  &nbsp;·&nbsp;
                  <span style={{ background:`${c.color}18`, color:c.color, padding:'2px 8px', borderRadius:6, fontSize:12, fontWeight:600 }}>{c.label}</span>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                  <span>
                    <span style={{ color:'#D4A843', fontSize:16 }}>{'★'.repeat(Math.round(business.rating||0))}{'☆'.repeat(5-Math.round(business.rating||0))}</span>
                    <span style={{ fontSize:13, fontWeight:600, marginLeft:6 }}>{(business.rating||0).toFixed(1)}</span>
                    <span style={{ fontSize:12, color:'#999', marginLeft:4 }}>({business.review_count||0} reviews)</span>
                  </span>
                  {searchMatches > 0 && (
                    <span style={{ fontSize:12, color:'#2D6A4F', fontWeight:500 }}>
                      <i className="ti ti-sparkles" style={{ fontSize:12, verticalAlign:-1 }} /> Matched {searchMatches} recent buyer searches
                    </span>
                  )}
                </div>
              </div>
            </div>

            {(business.tags||[]).length > 0 && (
              <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:'1rem' }}>
                {business.tags.map(t => <span key={t} style={{ fontSize:12, background:'#F4F7F4', color:'#3A4A3A', padding:'4px 11px', borderRadius:8, fontWeight:500 }}>{t}</span>)}
              </div>
            )}

            {business.description && (
              <p style={{ fontSize:14, lineHeight:1.75, color:'#3A4A3A', marginBottom:'1.25rem' }}>{business.description}</p>
            )}

            <div style={{ display:'flex', gap:10, flexWrap:'wrap', alignItems:'center' }}>
              <button onClick={() => setShowEnquiry(true)} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:9, padding:'11px 24px', fontSize:14, fontWeight:600, cursor:'pointer' }}>
                <i className="ti ti-mail" style={{ fontSize:14, verticalAlign:-2, marginRight:6 }} />Send enquiry
              </button>
              <button onClick={() => setShowReview(true)} style={{ background:'#EAF3DE', color:'#1B4332', border:'none', borderRadius:9, padding:'11px 20px', fontSize:14, fontWeight:600, cursor:'pointer' }}>
                <i className="ti ti-star" style={{ fontSize:14, verticalAlign:-2, marginRight:6 }} />Write a review
              </button>
              {business.phone && (
                <span style={{ fontSize:13.5, color:'#666', display:'flex', alignItems:'center', gap:6 }}>
                  <i className="ti ti-phone" />{business.phone}
                </span>
              )}
              {business.website && (
                <a href={business.website.startsWith('http') ? business.website : `https://${business.website}`} target="_blank" rel="noreferrer noopener" style={{ fontSize:13.5, color:'#1B4332', display:'flex', alignItems:'center', gap:6, textDecoration:'none' }}>
                  <i className="ti ti-world" />Website
                </a>
              )}
              {/* Social media links */}
              {[
                { key:'youtube_url',   icon:'ti-brand-youtube',  label:'YouTube',   color:'#FF0000' },
                { key:'linkedin_url',  icon:'ti-brand-linkedin', label:'LinkedIn',   color:'#0A66C2' },
                { key:'twitter_url',   icon:'ti-brand-x',        label:'Twitter/X',  color:'#1A1A1A' },
                { key:'instagram_url', icon:'ti-brand-instagram', label:'Instagram', color:'#E1306C' },
                { key:'facebook_url',  icon:'ti-brand-facebook', label:'Facebook',   color:'#1877F2' },
              ].filter(s => business[s.key]).map(s => (
                <a key={s.key} href={business[s.key]} target="_blank" rel="noreferrer noopener"
                  title={s.label}
                  style={{ width:32, height:32, borderRadius:8, background:`${s.color}18`, border:`1px solid ${s.color}44`, display:'flex', alignItems:'center', justifyContent:'center', color:s.color, textDecoration:'none' }}>
                  <i className={`ti ${s.icon}`} style={{ fontSize:15 }} />
                </a>
              ))}
              {!business.claimed && (
                <button onClick={() => setShowClaim(true)} style={{ background:'none', color:'#888', border:'1px dashed #D0DEDA', borderRadius:9, padding:'10px 18px', fontSize:13, cursor:'pointer', marginLeft:'auto' }}>
                  Is this your business? Claim it
                </button>
              )}
            </div>
          </div>

          {/* Business details */}
          {(business.founded || business.employees || business.capacity) && (
            <div style={card}>
              <div style={{ fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888', marginBottom:'.75rem' }}>Business details</div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))', gap:10 }}>
                {[['Founded',business.founded],['Employees',business.employees],['Capacity',business.capacity]].filter(([,v])=>v).map(([label,val])=>(
                  <div key={label} style={{ background:'#F4F7F4', borderRadius:8, padding:'10px 12px' }}>
                    <div style={{ fontSize:11, color:'#888' }}>{label}</div>
                    <div style={{ fontSize:14, fontWeight:500 }}>{val}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reviews */}
          <div style={card}>
            <div style={{ fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888', marginBottom:'.75rem' }}>
              Reviews ({reviews.length})
            </div>
            {reviews.length === 0 ? (
              <div style={{ color:'#999', fontSize:13.5 }}>
                No reviews yet.{' '}
                <button onClick={() => setShowReview(true)} style={{ background:'none', border:'none', color:'#1B4332', cursor:'pointer', fontSize:13.5, fontWeight:600 }}>Be the first to review.</button>
              </div>
            ) : reviews.map(r => (
              <div key={r.id} style={{ padding:'12px 0', borderBottom:'1px solid #F0F2F0' }}>
                <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, marginBottom:4 }}>
                  <strong>{r.reviewer_name}{r.reviewer_company ? ` — ${r.reviewer_company}` : ''}</strong>
                  <span style={{ color:'#D4A843' }}>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</span>
                </div>
                <div style={{ fontSize:13.5, color:'#3A4A3A', lineHeight:1.6 }}>{r.body}</div>
                {(r.tags||[]).length > 0 && (
                  <div style={{ display:'flex', gap:5, flexWrap:'wrap', marginTop:6 }}>
                    {r.tags.map(t => <span key={t} style={{ fontSize:11, background:'#F4F7F4', color:'#3A4A3A', padding:'2px 8px', borderRadius:6 }}>{t}</span>)}
                  </div>
                )}
                <div style={{ fontSize:11.5, color:'#AAA', marginTop:4 }}>{new Date(r.created_at).toLocaleDateString()}</div>
              </div>
            ))}
          </div>

          {/* Similar businesses */}
          {similar.length > 0 && (
            <div style={card}>
              <div style={{ fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888', marginBottom:'.75rem' }}>Similar businesses</div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                {similar.map(sb => {
                  const sc = CATS[sb.category] || CATS.manufacturer
                  return (
                    <Link key={sb.id} href={`/business/${sb.slug||sb.id}`}>
                      <div style={{ border:'1px solid #E2EAE2', borderRadius:12, padding:10, cursor:'pointer', display:'flex', gap:10, alignItems:'center' }}>
                        <div style={{ width:36, height:36, borderRadius:9, background:sc.color, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'Syne,sans-serif', fontWeight:700, fontSize:13, color:'#fff', flexShrink:0 }}>{initials(sb.name)}</div>
                        <div>
                          <div style={{ fontSize:13, fontWeight:500 }}>{sb.name}</div>
                          <div style={{ fontSize:12, color:'#888' }}>{sb.location} · {(sb.rating||0).toFixed(1)}★</div>
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
          )}
        </div>
        <Footer />
      </div>

      {/* Enquiry modal */}
      {showEnquiry && (
        <div
          style={{ position:'fixed', inset:0, background:'rgba(20,30,25,.5)', zIndex:500, display:'flex', alignItems:'center', justifyContent:'center', padding:'1rem' }}
          onClick={e => e.target === e.currentTarget && !enquiryLoading && setShowEnquiry(false)}
        >
          <div style={{ background:'#fff', borderRadius:18, maxWidth:520, width:'100%', padding:'1.5rem', position:'relative', maxHeight:'90vh', overflowY:'auto' }}>
            <button onClick={() => setShowEnquiry(false)} disabled={enquiryLoading} style={{ position:'absolute', top:14, right:14, background:'#F4F6F4', border:'none', width:30, height:30, borderRadius:'50%', cursor:'pointer', fontSize:15, color:'#888' }}>✕</button>
            <h2 style={{ fontFamily:'Syne,sans-serif', fontSize:20, fontWeight:800, marginBottom:4 }}>Send an enquiry</h2>
            <p style={{ fontSize:13, color:'#888', marginBottom:'1.25rem' }}>To: <strong>{business.name}</strong></p>

            {enquirySent ? (
              <div style={{ background:'#EAF3DE', borderRadius:10, padding:'14px 16px', color:'#27500A', fontSize:13.5 }}>
                <i className="ti ti-circle-check" style={{ fontSize:18, verticalAlign:-3, marginRight:8 }} />
                Enquiry sent successfully! {business.name} will be notified and can reply to your email.
              </div>
            ) : (
              <>
                {fErrors._g && <div style={{ background:'#FCEBEB', borderRadius:8, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:12 }}>{fErrors._g}</div>}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:12 }}>
                  <div>
                    <input placeholder="Your name *" value={form.name} maxLength={100} onChange={e=>{setForm(f=>({...f,name:e.target.value}));setFErrors(er=>({...er,name:''}))}} style={inp('name')} />
                    {fErrors.name && <div style={errTxt}>{fErrors.name}</div>}
                  </div>
                  <div>
                    <input placeholder="Your email *" type="email" value={form.email} maxLength={254} onChange={e=>{setForm(f=>({...f,email:e.target.value}));setFErrors(er=>({...er,email:''}))}} style={inp('email')} />
                    {fErrors.email && <div style={errTxt}>{fErrors.email}</div>}
                  </div>
                </div>
                <div style={{ marginBottom:12 }}>
                  <input placeholder="Company (optional)" value={form.company} maxLength={200} onChange={e=>{setForm(f=>({...f,company:e.target.value}));setFErrors(er=>({...er,company:''}))}} style={inp('company')} />
                  {fErrors.company && <div style={errTxt}>{fErrors.company}</div>}
                </div>
                <div style={{ marginBottom:4 }}>
                  <textarea
                    placeholder="Message — describe what you need (min 10 characters) *"
                    rows={4} value={form.message} maxLength={5000}
                    onChange={e=>{setForm(f=>({...f,message:e.target.value}));setFErrors(er=>({...er,message:''}))}}
                    style={{ ...inp('message'), resize:'vertical' }}
                  />
                  <div style={{ display:'flex', justifyContent:'space-between', marginTop:3 }}>
                    {fErrors.message ? <div style={errTxt}>{fErrors.message}</div> : <div />}
                    <div style={{ fontSize:11, color:'#AAA' }}>{form.message.length}/5000</div>
                  </div>
                </div>
                <div style={{ display:'flex', gap:10, marginTop:12 }}>
                  <button onClick={() => setShowEnquiry(false)} disabled={enquiryLoading} style={{ background:'#F4F6F4', border:'1px solid #E2EAE2', borderRadius:9, padding:'11px 22px', fontSize:13.5, fontWeight:600, cursor:'pointer', flexShrink:0 }}>Cancel</button>
                  <button
                    onClick={submitEnquiry}
                    disabled={enquiryLoading || enquirySubmitting}
                    style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:9, padding:'11px 22px', fontSize:13.5, fontWeight:600, flex:1, opacity:(enquiryLoading||enquirySubmitting)?0.6:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8, cursor:'pointer' }}
                  >
                    {enquiryLoading && <i className="ti ti-loader-2" style={{ fontSize:15, animation:'spin 1s linear infinite' }} />}
                    {enquiryLoading ? 'Sending...' : 'Send enquiry'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {showListing && <ListingModal onClose={() => setShowListing(false)} />}
      {showClaim && <ClaimModal business={business} onClose={() => setShowClaim(false)} />}
      {showReview && <ReviewModal business={business} onClose={() => setShowReview(false)} />}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </>
  )
}
