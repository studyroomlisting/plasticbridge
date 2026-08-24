// pages/dashboard.js
// Business owner dashboard — auth-gated via AuthGuard.
// Shows business metrics, enquiries, image upload, AI demand insights, and listing edit.
//
// SECURITY:
// - AuthGuard redirects unauthenticated users to /auth/signin
// - All API calls pass Bearer token from session
// - Enquiries fetched with auth header (GET /api/enquiries requires ownership)
// - Business loaded via /api/businesses/mine which verifies claimed_by = user.id
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
import AuthGuard from '../components/AuthGuard'
import ImageUpload from '../components/ImageUpload'
import useSession from '../hooks/useSession'
import { signOut } from '../lib/auth'

function DashboardContent() {
  const { session } = useSession()
  const router = useRouter()
  const [business, setBusiness]         = useState(null)
  const [searchAppearances, setSearchAppearances] = useState(0)
  const [enquiries, setEnquiries]       = useState([])
  const [insights, setInsights]         = useState(null)
  const [insightsLoading, setInsightsLoading] = useState(false)
  const [insightsError, setInsightsError] = useState('')
  const [loading, setLoading]           = useState(true)
  const [loadError, setLoadError]       = useState('')
  const [notFound, setNotFound]         = useState(false)
  const [tab, setTab]                   = useState('overview')
  const [editMode, setEditMode]         = useState(false)
  const [editForm, setEditForm]         = useState({})
  const [editSaving, setEditSaving]     = useState(false)
  const [editError, setEditError]       = useState('')
  const [editSaved, setEditSaved]       = useState(false)

  const token = session?.access_token

  const loadBusiness = useCallback(async () => {
    if (!token) return
    setLoading(true); setLoadError(''); setNotFound(false)
    try {
      // Load business (auth required)
      const res = await fetch('/api/businesses/mine', {
        headers: { Authorization:`Bearer ${token}` }
      })
      if (res.status === 404) { setNotFound(true); setLoading(false); return }
      if (res.status === 401) { await handleSignOut(); return }
      if (!res.ok) {
        const d = await res.json()
        setLoadError(d.error || 'Failed to load your dashboard. Please refresh.')
        setLoading(false); return
      }
      const data = await res.json()
      setBusiness(data.business)
      setSearchAppearances(data.searchAppearances || 0)
      setEditForm({
        description:   data.business.description   || '',
        phone:         data.business.phone         || '',
        website:       data.business.website       || '',
        youtube_url:   data.business.youtube_url   || '',
        linkedin_url:  data.business.linkedin_url  || '',
        twitter_url:   data.business.twitter_url   || '',
        instagram_url: data.business.instagram_url || '',
        facebook_url:  data.business.facebook_url  || '',
      })

      // Load enquiries (auth required — fixes missing Bearer token bug)
      const eqRes = await fetch(`/api/enquiries?businessId=${data.business.id}`, {
        headers: { Authorization:`Bearer ${token}` }
      })
      if (eqRes.ok) {
        const eqData = await eqRes.json()
        setEnquiries(eqData.enquiries || [])
      }
      // Enquiry load failure is non-fatal — dashboard still shows

    } catch(e) {
      setLoadError('Network error. Please check your connection and refresh.')
    }
    setLoading(false)
  }, [token])

  useEffect(() => { loadBusiness() }, [loadBusiness])

  async function runInsights() {
    if (!business) return
    setInsightsLoading(true); setInsightsError('')
    try {
      const res = await fetch('/api/intelligence', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({ action:'business-recommendations', businessId:business.id })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Analysis failed')
      setInsights(data)
    } catch(e) {
      setInsightsError(e.message || 'AI insights temporarily unavailable. Please try again.')
    }
    setInsightsLoading(false)
  }

  async function saveEdit() {
    if (!business) return
    setEditSaving(true); setEditError(''); setEditSaved(false)
    try {
      const res = await fetch(`/api/businesses/${business.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}` },
        body: JSON.stringify({
          description:   editForm.description?.trim()   || null,
          phone:         editForm.phone?.trim()         || null,
          website:       editForm.website?.trim()       || null,
          youtube_url:   editForm.youtube_url?.trim()   || null,
          linkedin_url:  editForm.linkedin_url?.trim()  || null,
          twitter_url:   editForm.twitter_url?.trim()   || null,
          instagram_url: editForm.instagram_url?.trim() || null,
          facebook_url:  editForm.facebook_url?.trim()  || null,
        })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Save failed')
      setBusiness(prev => ({ ...prev, ...data.business }))
      setEditSaved(true); setEditMode(false)
      setTimeout(() => setEditSaved(false), 3000)
    } catch(e) {
      setEditError(e.message)
    }
    setEditSaving(false)
  }

  async function handleSignOut() { await signOut(); router.replace('/auth/signin') }

  const card  = { background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'1.25rem', marginBottom:16 }
  const tabBtn = t => ({ padding:'8px 18px', borderRadius:9, fontSize:13.5, fontWeight:tab===t?600:400, background:tab===t?'#F4F7F4':'transparent', color:tab===t?'#1B4332':'#888', border:'none', cursor:'pointer', textTransform:'capitalize' })
  const inp   = { width:'100%', border:'1px solid #D0DEDA', borderRadius:9, padding:'9px 12px', fontSize:13.5, outline:'none', marginBottom:10 }
  const lb    = { fontSize:12.5, fontWeight:500, color:'#555', display:'block', marginBottom:5 }

  // Loading state
  if (loading) return (
    <div style={{ padding:60, textAlign:'center', color:'#888' }}>
      <i className="ti ti-loader-2" style={{ fontSize:28, display:'block', marginBottom:10, animation:'spin 1s linear infinite' }} />
      Loading your dashboard...
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  // API error state (non-404)
  if (loadError) return (
    <div style={{ maxWidth:480, margin:'60px auto', textAlign:'center', padding:'0 20px' }}>
      <i className="ti ti-alert-circle" style={{ fontSize:40, color:'#E24B4A', display:'block', marginBottom:12 }} />
      <h2 style={{ fontFamily:'Syne,sans-serif', fontSize:18, fontWeight:700, marginBottom:8 }}>Something went wrong</h2>
      <p style={{ color:'#888', fontSize:14, marginBottom:20 }}>{loadError}</p>
      <button onClick={loadBusiness} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:10, padding:'10px 22px', cursor:'pointer', fontSize:14, fontWeight:600 }}>Try again</button>
    </div>
  )

  // No claimed business state
  if (notFound) return (
    <div style={{ maxWidth:520, margin:'60px auto', padding:'0 20px' }}>
      <div style={{ background:'#fff', border:'1px solid #E2EAE2', borderRadius:18, padding:'2rem', textAlign:'center' }}>
        <div style={{ width:60, height:60, borderRadius:'50%', background:'#EAF3DE', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 1rem' }}>
          <i className="ti ti-building-store" style={{ fontSize:26, color:'#1B4332' }} />
        </div>
        <h2 style={{ fontFamily:'Syne,sans-serif', fontSize:20, fontWeight:800, marginBottom:8 }}>Welcome to PlasticBridge</h2>
        <p style={{ color:'#888', fontSize:14, lineHeight:1.7, marginBottom:6 }}>
          Signed in as <strong>{session?.user?.email}</strong>
        </p>
        <p style={{ color:'#888', fontSize:14, lineHeight:1.7, marginBottom:24 }}>
          You don't have a claimed business listing yet. You can either find your existing business in the directory and claim it, or add a new listing.
        </p>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          <Link href="/directory">
            <button style={{ width:'100%', background:'#1B4332', color:'#fff', border:'none', borderRadius:10, padding:'12px', cursor:'pointer', fontSize:14, fontWeight:600 }}>
              <i className="ti ti-search" style={{ fontSize:14, verticalAlign:-2, marginRight:8 }} />Find my existing business
            </button>
          </Link>
          <button onClick={() => window._openListingModal?.()} style={{ width:'100%', background:'#EAF3DE', color:'#1B4332', border:'1px solid #9FCCB2', borderRadius:10, padding:'12px', cursor:'pointer', fontSize:14, fontWeight:600 }}>
            <i className="ti ti-plus" style={{ fontSize:14, verticalAlign:-2, marginRight:8 }} />Add a new listing (free)
          </button>
          <button onClick={handleSignOut} style={{ background:'none', border:'1px solid #E2EAE2', borderRadius:10, padding:'10px', cursor:'pointer', fontSize:13.5, color:'#888' }}>
            Sign out
          </button>
        </div>
        <div style={{ borderTop:'1px solid #F0F2F0', marginTop:20, paddingTop:16 }}>
          <div style={{ fontSize:12, color:'#AAA', marginBottom:8 }}>How to claim your listing</div>
          {['Find your business in the Directory','Click "Is this your business? Claim it"','Enter your work email to verify ownership','Access your dashboard once approved'].map((step,i) => (
            <div key={i} style={{ display:'flex', alignItems:'flex-start', gap:8, marginBottom:6, textAlign:'left' }}>
              <div style={{ width:20, height:20, borderRadius:'50%', background:'#1B4332', color:'#fff', fontSize:11, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, marginTop:1 }}>{i+1}</div>
              <span style={{ fontSize:12.5, color:'#3A4A3A', lineHeight:1.5 }}>{step}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )

  const METRICS = [
    { label:'Search appearances (30d)', value:searchAppearances, icon:'sparkles', color:'#27500A', bg:'#EAF3DE' },
    { label:'Enquiries received',       value:enquiries.length,  icon:'mail',     color:'#854F0B', bg:'#FAEEDA' },
    { label:'Average rating',           value:`${(business.rating||0).toFixed(1)}★`, icon:'star', color:'#534AB7', bg:'#EEEDFE' },
    { label:'Total reviews',            value:business.review_count||0, icon:'message-circle', color:'#185FA5', bg:'#E6F1FB' },
  ]

  return (
    <div style={{ maxWidth:1100, margin:'0 auto', padding:'24px 40px 60px' }}>
      {/* Header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24, flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:24, fontWeight:800 }}>Welcome back</h1>
          <p style={{ fontSize:13.5, color:'#888', marginTop:4 }}>
            {business.claimed_by && session?.user?.email} · {business.name}
          </p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button onClick={loadBusiness} title="Refresh dashboard" style={{ background:'#fff', border:'1px solid #D0D8D0', color:'#555', borderRadius:100, padding:'8px 14px', fontSize:13, cursor:'pointer' }}>
            <i className="ti ti-refresh" style={{ fontSize:14, verticalAlign:-2 }} />
          </button>
          <button onClick={handleSignOut} style={{ background:'#fff', border:'1px solid #D0D8D0', color:'#555', borderRadius:100, padding:'8px 18px', fontSize:13, cursor:'pointer' }}>Sign out</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:4, background:'#fff', borderRadius:12, padding:4, border:'1px solid #E2EAE2', marginBottom:20, width:'fit-content' }}>
        {['overview','enquiries','images','insights','edit listing'].map(t => (
          <button key={t} onClick={() => setTab(t)} style={tabBtn(t)}>{t}</button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <>
          {editSaved && (
            <div style={{ background:'#EAF3DE', border:'1px solid #9FCCB2', borderRadius:10, padding:'10px 16px', color:'#27500A', fontSize:13.5, marginBottom:16, display:'flex', alignItems:'center', gap:8 }}>
              <i className="ti ti-circle-check" style={{ fontSize:16 }} />Listing updated successfully.
            </div>
          )}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:14, marginBottom:20 }}>
            {METRICS.map(s => (
              <div key={s.label} style={{ ...card, marginBottom:0 }}>
                <div style={{ width:34, height:34, borderRadius:9, background:s.bg, display:'flex', alignItems:'center', justifyContent:'center', marginBottom:10 }}>
                  <i className={`ti ti-${s.icon}`} style={{ color:s.color }} />
                </div>
                <div style={{ fontFamily:'Syne,sans-serif', fontSize:24, fontWeight:800 }}>{s.value}</div>
                <div style={{ fontSize:12, color:'#888', marginTop:2 }}>{s.label}</div>
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
              <div style={{ fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888' }}>Your listing</div>
              <div style={{ display:'flex', gap:8 }}>
                <button onClick={() => setTab('edit listing')} style={{ fontSize:12.5, color:'#1B4332', background:'none', border:'1px solid #1B4332', borderRadius:8, padding:'5px 12px', cursor:'pointer' }}>Edit listing</button>
                <Link href={`/business/${business.slug||business.id}`} target="_blank">
                  <button style={{ fontSize:12.5, color:'#888', background:'none', border:'1px solid #D0DEDA', borderRadius:8, padding:'5px 12px', cursor:'pointer' }}>View public →</button>
                </Link>
              </div>
            </div>
            <div style={{ display:'flex', gap:6, marginBottom:10, flexWrap:'wrap' }}>
              <span style={{ fontSize:11, padding:'2px 10px', borderRadius:8, fontWeight:700, background:business.status==='approved'?'#EAF3DE':'#FAEEDA', color:business.status==='approved'?'#27500A':'#854F0B' }}>{business.status}</span>
              {business.verified && <span style={{ fontSize:11, background:'#EAF3DE', color:'#27500A', padding:'2px 10px', borderRadius:8, fontWeight:700 }}>✅ Verified</span>}
              {business.featured && <span style={{ fontSize:11, background:'#FAEEDA', color:'#854F0B', padding:'2px 10px', borderRadius:8, fontWeight:700 }}>⭐ Featured</span>}
            </div>
            <p style={{ fontSize:13.5, color:'#3A4A3A', lineHeight:1.6 }}>{business.description || <em style={{ color:'#AAA' }}>No description yet. Click "Edit listing" to add one.</em>}</p>
          </div>
        </>
      )}

      {/* ENQUIRIES TAB */}
      {tab === 'enquiries' && (
        <div style={card}>
          <div style={{ fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888', marginBottom:'.75rem' }}>
            Enquiries ({enquiries.length})
          </div>
          {enquiries.length === 0 ? (
            <div style={{ textAlign:'center', padding:'2rem 0', color:'#999' }}>
              <i className="ti ti-mail" style={{ fontSize:32, display:'block', marginBottom:10, color:'#C0CCC0' }} />
              <p style={{ fontSize:13.5 }}>No enquiries yet. They'll appear here when buyers contact you.</p>
            </div>
          ) : enquiries.map(e => (
            <div key={e.id} style={{ padding:'14px 0', borderBottom:'1px solid #F0F2F0' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:8 }}>
                <div>
                  <strong style={{ fontSize:14 }}>{e.sender_name}{e.sender_company ? ` — ${e.sender_company}` : ''}</strong>
                  <div style={{ fontSize:12.5, color:'#888', margin:'3px 0' }}>
                    {e.sender_email}
                    <a href={`mailto:${e.sender_email}?subject=Re: Your enquiry about ${business.name}`} style={{ marginLeft:10, fontSize:12, color:'#1B4332', fontWeight:600, textDecoration:'none' }}>Reply →</a>
                  </div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:8, flexShrink:0 }}>
                  {e.service_type && <span style={{ fontSize:11, background:'#F4F7F4', color:'#3A4A3A', padding:'2px 8px', borderRadius:6 }}>{e.service_type}</span>}
                  <span style={{ fontSize:12, color:'#999' }}>{new Date(e.created_at).toLocaleDateString()}</span>
                </div>
              </div>
              <p style={{ fontSize:13.5, color:'#3A4A3A', lineHeight:1.65, marginTop:8 }}>{e.message}</p>
            </div>
          ))}
        </div>
      )}

      {/* IMAGES TAB */}
      {tab === 'images' && (
        <div style={card}>
          <div style={{ fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888', marginBottom:'.75rem' }}>Business photos</div>
          <p style={{ fontSize:13.5, color:'#888', marginBottom:14 }}>Upload photos of your facility, team, or equipment. These appear on your public listing.</p>
          <div style={{ background:'#FAEEDA', borderRadius:10, padding:'10px 14px', fontSize:12.5, color:'#633806', marginBottom:14 }}>
            <strong>Setup required:</strong> Create a Supabase Storage bucket named <code>listing-images</code> before uploading.
          </div>
          <ImageUpload businessId={business.id} session={session} onUploaded={() => {}} />
        </div>
      )}

      {/* INSIGHTS TAB */}
      {tab === 'insights' && (
        <div style={card}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, flexWrap:'wrap', gap:10 }}>
            <div>
              <div style={{ fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888' }}>AI demand signals</div>
              <div style={{ fontSize:12.5, color:'#999', marginTop:3 }}>Which recent buyer searches match your business profile</div>
            </div>
            <button onClick={runInsights} disabled={insightsLoading} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:9, padding:'8px 16px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:insightsLoading?0.6:1, display:'flex', alignItems:'center', gap:6 }}>
              {insightsLoading && <i className="ti ti-loader-2" style={{ fontSize:14, animation:'spin 1s linear infinite' }} />}
              {insightsLoading ? 'Analysing...' : 'Run analysis'}
            </button>
          </div>
          {insightsError && (
            <div style={{ background:'#FCEBEB', borderRadius:8, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:12, display:'flex', justifyContent:'space-between' }}>
              {insightsError}
              <button onClick={() => setInsightsError('')} style={{ background:'none', border:'none', color:'#A32D2D', cursor:'pointer' }}>✕</button>
            </div>
          )}
          {!insights && !insightsLoading && !insightsError && (
            <p style={{ color:'#999', fontSize:13.5 }}>Run an analysis to see which recent buyer searches match your business profile.</p>
          )}
          {insights && (
            <>
              {insights.summary && <p style={{ fontSize:13.5, color:'#3A4A3A', marginBottom:14, lineHeight:1.6 }}>{insights.summary}</p>}
              {(insights.recommendations || []).length === 0 ? (
                <p style={{ color:'#999', fontSize:13.5 }}>No matching buyer searches found in the last 30 days.</p>
              ) : (insights.recommendations || []).map((r, i) => (
                <div key={i} style={{ background:'#F4F7F4', borderRadius:10, padding:'10px 14px', marginBottom:8 }}>
                  <div style={{ fontSize:13.5, fontWeight:600 }}>"{r.query}"</div>
                  <div style={{ fontSize:12.5, color:'#3A4A3A', marginTop:3 }}>{r.reason}</div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* EDIT LISTING TAB */}
      {tab === 'edit listing' && (
        <div style={card}>
          <div style={{ fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888', marginBottom:'1rem' }}>Edit your listing</div>
          {editError && (
            <div style={{ background:'#FCEBEB', borderRadius:8, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:12 }}>{editError}</div>
          )}
          <label style={lb}>About your business</label>
          <textarea
            style={{ ...inp, resize:'vertical', marginBottom:14 }}
            rows={4}
            value={editForm.description}
            maxLength={2000}
            onChange={e => setEditForm(f => ({...f, description:e.target.value}))}
            placeholder="What you do, materials you handle, capacity..."
          />
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div>
              <label style={lb}>Phone</label>
              <input style={inp} value={editForm.phone} maxLength={30} onChange={e => setEditForm(f=>({...f,phone:e.target.value}))} placeholder="0121 ..." type="tel" />
            </div>
            <div>
              <label style={lb}>Website</label>
              <input style={inp} value={editForm.website} maxLength={200} onChange={e => setEditForm(f=>({...f,website:e.target.value}))} placeholder="www.yourbusiness.co.uk" />
            </div>
          </div>
          <div style={{ borderTop:'1px solid #F0F2F0', margin:'14px 0', paddingTop:14 }}>
            <div style={{ fontSize:12, fontWeight:600, color:'#888', letterSpacing:'.06em', textTransform:'uppercase', marginBottom:12 }}>Social media & online presence</div>
            {[
              { key:'website',       label:'Website',     icon:'ti-world',          placeholder:'www.yourbusiness.co.uk',          hint:null },
              { key:'youtube_url',   label:'YouTube',     icon:'ti-brand-youtube',  placeholder:'youtube.com/c/YourChannel',        hint:'youtube.com or youtu.be' },
              { key:'linkedin_url',  label:'LinkedIn',    icon:'ti-brand-linkedin', placeholder:'linkedin.com/company/yourcompany', hint:'linkedin.com' },
              { key:'twitter_url',   label:'Twitter / X', icon:'ti-brand-x',        placeholder:'x.com/yourhandle',                hint:'x.com or twitter.com' },
              { key:'instagram_url', label:'Instagram',   icon:'ti-brand-instagram',placeholder:'instagram.com/yourhandle',         hint:'instagram.com' },
              { key:'facebook_url',  label:'Facebook',    icon:'ti-brand-facebook', placeholder:'facebook.com/yourpage',            hint:'facebook.com' },
            ].map(f => (
              <div key={f.key} style={{ marginBottom:10 }}>
                <label style={{ ...lb, display:'flex', alignItems:'center', gap:6 }}>
                  <i className={`ti ${f.icon}`} style={{ fontSize:14, color:'#888' }} />{f.label}
                </label>
                <input
                  style={{ ...inp, marginBottom:0 }}
                  value={editForm[f.key] || ''}
                  onChange={e => setEditForm(fm => ({...fm,[f.key]:e.target.value}))}
                  placeholder={f.placeholder}
                  type="url" maxLength={500}
                />
                {f.hint && <div style={{ fontSize:11, color:'#AAA', marginTop:3 }}>Must be a {f.label} URL ({f.hint})</div>}
              </div>
            ))}
          </div>
          <p style={{ fontSize:12, color:'#888', marginBottom:14 }}>
            To change your business name, category, or location, please <Link href="/contact" style={{ color:'#1B4332' }}>contact support</Link>.
          </p>
          <div style={{ display:'flex', gap:10 }}>
            <button onClick={() => { setEditMode(false); setTab('overview'); setEditError('') }} disabled={editSaving} style={{ background:'#F4F6F4', border:'1px solid #E2EAE2', borderRadius:9, padding:'10px 20px', fontSize:13.5, fontWeight:600, cursor:'pointer' }}>Cancel</button>
            <button onClick={saveEdit} disabled={editSaving} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:9, padding:'10px 22px', fontSize:13.5, fontWeight:600, cursor:'pointer', opacity:editSaving?0.6:1, display:'flex', alignItems:'center', gap:8 }}>
              {editSaving && <i className="ti ti-loader-2" style={{ fontSize:15, animation:'spin 1s linear infinite' }} />}
              {editSaving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </div>
      )}

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export default function Dashboard() {
  return (
    <>
      <SEO title="Dashboard" noIndex={true} />
      <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh', background:'#F4F7F4' }}>
        <Nav />
        <AuthGuard>
          <DashboardContent />
        </AuthGuard>
        <Footer />
      </div>
    </>
  )
}
