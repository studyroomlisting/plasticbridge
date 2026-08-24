// pages/profile.js
// Auth-required. Profile management + onboarding progress tracker.
// Uses AuthGuard to redirect unauthenticated users.
import { useState, useEffect } from 'react'
import Link from 'next/link'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import AuthGuard from '../components/AuthGuard'
import useSession from '../hooks/useSession'
import { signOut } from '../lib/auth'
import { useRouter } from 'next/router'

const STEPS = [
  { key:'step_profile',  label:'Complete your profile',   desc:'Add your name and contact details',    href:'/profile' },
  { key:'step_listing',  label:'Submit a business listing', desc:'Add your business to the directory',  href:'/' },
  { key:'step_claimed',  label:'Claim your listing',       desc:'Verify your business ownership',       href:'/directory' },
  { key:'step_images',   label:'Upload photos',            desc:'Add images to your listing',           href:'/dashboard' },
  { key:'step_enquiry',  label:'Send or receive an enquiry', desc:'Start a business conversation',      href:'/directory' },
]

function ProfileContent() {
  const { session } = useSession()
  const router = useRouter()
  const [profile, setProfile] = useState(null)
  const [onboarding, setOnboarding] = useState(null)
  const [progress, setProgress] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [errors, setErrors] = useState({})
  const [general, setGeneral] = useState('')
  const [form, setForm] = useState({ full_name:'', phone:'', company_name:'', website_url:'', linkedin_url:'', youtube_url:'', twitter_url:'' })

  const token = session?.access_token

  useEffect(() => { if (token) loadAll() }, [token])

  async function loadAll() {
    setLoading(true)
    try {
      const [pRes, oRes] = await Promise.all([
        fetch('/api/profiles', { headers: { Authorization:`Bearer ${token}` } }),
        fetch('/api/onboarding', { headers: { Authorization:`Bearer ${token}` } })
      ])
      if (pRes.ok) {
        const d = await pRes.json()
        setProfile(d.profile)
        setForm({ full_name:d.profile.full_name||'', phone:d.profile.phone||'', company_name:d.profile.company_name||'', website_url:d.profile.website_url||'', linkedin_url:d.profile.linkedin_url||'', youtube_url:d.profile.youtube_url||'', twitter_url:d.profile.twitter_url||'' })
      }
      if (oRes.ok) {
        const d = await oRes.json()
        setOnboarding(d.onboarding)
        setProgress(d.progress)
      }
    } catch(e) { setGeneral('Failed to load profile. Please refresh.') }
    setLoading(false)
  }

  function clientValidate() {
    const e = {}
    if (form.full_name && form.full_name.trim().length < 2) e.full_name = 'Name must be at least 2 characters'
    if (form.full_name && form.full_name.trim().length > 100) e.full_name = 'Name must be 100 characters or fewer'
    if (form.phone && !/^[\d\s\+\-\(\)]{7,20}$/.test(form.phone.trim())) e.phone = 'Please enter a valid phone number'
    return e
  }

  async function saveProfile() {
    const ce = clientValidate()
    if (Object.keys(ce).length) { setErrors(ce); return }
    setSaving(true); setErrors({}); setGeneral(''); setSaved(false)
    try {
      const res = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}` },
        body: JSON.stringify({ full_name:form.full_name.trim()||null, phone:form.phone.trim()||null, company_name:form.company_name.trim()||null, website_url:form.website_url.trim()||null, linkedin_url:form.linkedin_url.trim()||null, youtube_url:form.youtube_url.trim()||null, twitter_url:form.twitter_url.trim()||null })
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.details) { const se={}; data.details.forEach(d=>{ const [f,...r]=d.split(': '); se[f]=r.join(': ') }); setErrors(se) }
        else setGeneral(data.error || 'Save failed. Please try again.')
      } else {
        setProfile(data.profile)
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
        // Refresh onboarding state
        const oRes = await fetch('/api/onboarding', { headers: { Authorization:`Bearer ${token}` } })
        if (oRes.ok) { const d = await oRes.json(); setOnboarding(d.onboarding); setProgress(d.progress) }
      }
    } catch(e) { setGeneral('Network error. Please try again.') }
    setSaving(false)
  }

  async function handleSignOut() {
    await signOut()
    router.replace('/auth/signin')
  }

  const inp = k => ({ width:'100%', border:`1px solid ${errors[k]?'#E24B4A':'#D0DEDA'}`, borderRadius:9, padding:'10px 14px', fontSize:14, outline:'none', background:'#fff' })
  const lb = { fontSize:12.5, fontWeight:500, color:'#555', display:'block', marginBottom:6 }
  const card = { background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'1.5rem', marginBottom:16 }
  const errTxt = { fontSize:11.5, color:'#E24B4A', marginTop:4 }

  if (loading) return (
    <div style={{ textAlign:'center', padding:'4rem', color:'#888' }}>
      <i className="ti ti-loader-2" style={{ fontSize:28, display:'block', marginBottom:10, animation:'spin 1s linear infinite' }} />
      Loading your profile...
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  return (
    <div style={{ maxWidth:720, margin:'0 auto', padding:'2rem 40px 60px' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24, flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:24, fontWeight:800 }}>My Profile</h1>
          <p style={{ fontSize:13.5, color:'#888', marginTop:4 }}>{session?.user?.email}</p>
        </div>
        <button onClick={handleSignOut} style={{ background:'#FCEBEB', color:'#A32D2D', border:'none', borderRadius:9, padding:'9px 18px', fontSize:13.5, fontWeight:600, cursor:'pointer' }}>
          Sign out
        </button>
      </div>

      {/* Onboarding progress */}
      {progress && !progress.allDone && (
        <div style={{ ...card, background:'linear-gradient(135deg,#1B4332,#2D6A4F)', color:'#fff', marginBottom:20 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <div style={{ fontFamily:'Syne,sans-serif', fontSize:16, fontWeight:800 }}>Getting started</div>
            <div style={{ fontSize:13, color:'rgba(255,255,255,.7)' }}>{progress.completed}/{progress.total} steps done</div>
          </div>
          <div style={{ background:'rgba(255,255,255,.15)', borderRadius:100, height:6, marginBottom:16, overflow:'hidden' }}>
            <div style={{ width:`${(progress.completed/progress.total)*100}%`, height:'100%', background:'#D4A843', borderRadius:100, transition:'width .4s' }} />
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
            {STEPS.map(step => (
              <Link key={step.key} href={step.href} style={{ display:'flex', alignItems:'center', gap:10, background:'rgba(255,255,255,.08)', borderRadius:10, padding:'10px 12px', textDecoration:'none' }}>
                <div style={{ width:22, height:22, borderRadius:'50%', background:onboarding?.[step.key]?'#D4A843':'rgba(255,255,255,.2)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  {onboarding?.[step.key]
                    ? <i className="ti ti-check" style={{ fontSize:12, color:'#1A1A1A' }} />
                    : <i className="ti ti-circle" style={{ fontSize:12, color:'rgba(255,255,255,.5)' }} />}
                </div>
                <div>
                  <div style={{ fontSize:12.5, fontWeight:600, color:'#fff', lineHeight:1.3 }}>{step.label}</div>
                  <div style={{ fontSize:11, color:'rgba(255,255,255,.6)' }}>{step.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {progress?.allDone && (
        <div style={{ ...card, background:'#EAF3DE', border:'1px solid #9FCCB2', marginBottom:20 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <i className="ti ti-circle-check" style={{ fontSize:22, color:'#27500A' }} />
            <div>
              <div style={{ fontFamily:'Syne,sans-serif', fontSize:15, fontWeight:700, color:'#1B4332' }}>Setup complete!</div>
              <div style={{ fontSize:13, color:'#27500A', marginTop:2 }}>Your profile and listing are fully set up.</div>
            </div>
          </div>
        </div>
      )}

      {/* Profile form */}
      <div style={card}>
        <div style={{ fontFamily:'Syne,sans-serif', fontSize:16, fontWeight:700, marginBottom:16 }}>Personal details</div>
        {general && <div style={{ background:'#FCEBEB', borderRadius:8, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:14 }}>{general}</div>}
        {saved && <div style={{ background:'#EAF3DE', borderRadius:8, padding:'10px 14px', color:'#27500A', fontSize:13, marginBottom:14 }}>✓ Profile saved successfully</div>}

        <div style={{ marginBottom:14 }}>
          <label style={lb}>Full name</label>
          <input style={inp('full_name')} value={form.full_name} onChange={e=>{setForm(f=>({...f,full_name:e.target.value}));setErrors(er=>({...er,full_name:''}))}} placeholder="James Smith" maxLength={100} />
          {errors.full_name && <div style={errTxt}>{errors.full_name}</div>}
        </div>
        <div style={{ marginBottom:14 }}>
          <label style={lb}>Email address <span style={{ color:'#999', fontWeight:400 }}>(cannot be changed)</span></label>
          <input value={session?.user?.email||''} disabled style={{ ...inp('email'), background:'#F4F6F4', color:'#888', cursor:'not-allowed' }} />
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:14 }}>
          <div>
            <label style={lb}>Phone</label>
            <input style={inp('phone')} value={form.phone} onChange={e=>{setForm(f=>({...f,phone:e.target.value}));setErrors(er=>({...er,phone:''}))}} placeholder="0121 ..." type="tel" />
            {errors.phone && <div style={errTxt}>{errors.phone}</div>}
          </div>
          <div>
            <label style={lb}>Company name</label>
            <input style={inp('company_name')} value={form.company_name} onChange={e=>setForm(f=>({...f,company_name:e.target.value}))} placeholder="Greenline Recycling Ltd" maxLength={200} />
          </div>
        </div>

        {/* Social / online presence */}
        <div style={{ borderTop:'1px solid #F0F2F0', paddingTop:14, marginBottom:14 }}>
          <div style={{ fontSize:12, fontWeight:600, color:'#888', letterSpacing:'.06em', textTransform:'uppercase', marginBottom:12 }}>Online presence</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            {[
              { key:'website_url',  label:'Website',     icon:'ti-world',          placeholder:'www.yourbusiness.co.uk' },
              { key:'linkedin_url', label:'LinkedIn',    icon:'ti-brand-linkedin', placeholder:'linkedin.com/in/yourname' },
              { key:'youtube_url',  label:'YouTube',     icon:'ti-brand-youtube',  placeholder:'youtube.com/c/YourChannel' },
              { key:'twitter_url',  label:'Twitter / X', icon:'ti-brand-x',        placeholder:'x.com/yourhandle' },
            ].map(f => (
              <div key={f.key}>
                <label style={{ ...lb, display:'flex', alignItems:'center', gap:5 }}>
                  <i className={`ti ${f.icon}`} style={{ fontSize:13, color:'#888' }} />{f.label}
                </label>
                <input style={inp(f.key)} value={form[f.key]} onChange={e=>setForm(fm=>({...fm,[f.key]:e.target.value}))} placeholder={f.placeholder} type="url" maxLength={500} />
              </div>
            ))}
          </div>
        </div>

        <button onClick={saveProfile} disabled={saving} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:9, padding:'11px 24px', fontSize:14, fontWeight:600, cursor:'pointer', opacity:saving?0.6:1, display:'flex', alignItems:'center', gap:8 }}>
          {saving && <i className="ti ti-loader-2" style={{ fontSize:15, animation:'spin 1s linear infinite' }} />}
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </div>

      {/* Account links */}
      <div style={card}>
        <div style={{ fontFamily:'Syne,sans-serif', fontSize:16, fontWeight:700, marginBottom:14 }}>Your account</div>
        <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
          <Link href="/dashboard"><button style={{ background:'#EAF3DE', color:'#1B4332', border:'none', borderRadius:9, padding:'9px 18px', fontSize:13.5, fontWeight:600, cursor:'pointer' }}>My Dashboard</button></Link>
          <Link href="/shortlist"><button style={{ background:'#F4F6F4', color:'#3A4A3A', border:'1px solid #E2EAE2', borderRadius:9, padding:'9px 18px', fontSize:13.5, cursor:'pointer' }}>My Shortlist</button></Link>
          <Link href="/pricing"><button style={{ background:'#F4F6F4', color:'#3A4A3A', border:'1px solid #E2EAE2', borderRadius:9, padding:'9px 18px', fontSize:13.5, cursor:'pointer' }}>Upgrade plan</button></Link>
        </div>
      </div>

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export default function Profile() {
  return (
    <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh', background:'#F4F7F4' }}>
      <Nav />
      <AuthGuard>
        <ProfileContent />
      </AuthGuard>
      <Footer />
    </div>
  )
}
