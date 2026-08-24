import { useState } from 'react'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'

export default function Contact() {
  const [form, setForm] = useState({ name:'', email:'', subject:'general', message:'' })
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e?.preventDefault()
    if (!form.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) || form.message.trim().length < 10) { setError('Please fill in all fields correctly.'); return }
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/contact', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(form) })
      if (res.ok) setSent(true)
      else { const d = await res.json(); setError(d.error||'Failed to send. Please try again.') }
    } catch(e) { setError('Network error. Please try again.') }
    setLoading(false)
  }

  const inp = { width:'100%', border:'1px solid #D0DEDA', borderRadius:10, padding:'11px 14px', fontSize:14, outline:'none', background:'#fff' }
  const lb = { fontSize:12.5, fontWeight:500, color:'#555', display:'block', marginBottom:6, marginTop:14 }

  return (
    <>
      <SEO title="Contact us" description="Get in touch with the PlasticBridge team." canonical="/contact" />
      <div style={{display:'flex',flexDirection:'column',minHeight:'100vh',background:'#F4F7F4'}}>
        <Nav />
        <div style={{background:'linear-gradient(135deg,#1B4332,#2D6A4F)',padding:'2.5rem 40px',color:'#fff',textAlign:'center'}}>
          <h1 style={{fontFamily:'Syne,sans-serif',fontSize:30,fontWeight:800,marginBottom:8}}>Get in touch</h1>
          <p style={{fontSize:14,color:'rgba(255,255,255,.7)'}}>Questions about listings, partnerships, or compliance?</p>
        </div>
        <div style={{maxWidth:860,margin:'0 auto',padding:'3rem 40px 60px',display:'grid',gridTemplateColumns:'1fr 1.4fr',gap:40,width:'100%'}}>
          <div>
            <h2 style={{fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:800,marginBottom:16}}>Contact details</h2>
            {[['ti-mail','General enquiries','hello@plasticbridge.co.uk'],['ti-shield-check','Listing & verification','verify@plasticbridge.co.uk'],['ti-chart-bar','Partnerships','partnerships@plasticbridge.co.uk'],['ti-clock','Response time','Usually within 1 business day']].map(([icon,label,val])=>(
              <div key={label} style={{display:'flex',gap:12,marginBottom:18}}>
                <div style={{width:38,height:38,borderRadius:10,background:'#EAF3DE',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><i className={`ti ${icon}`} style={{fontSize:17,color:'#1B4332'}}/></div>
                <div><div style={{fontSize:12.5,color:'#888',marginBottom:2}}>{label}</div><div style={{fontSize:14,fontWeight:500}}>{val}</div></div>
              </div>
            ))}
          </div>
          <div style={{background:'#fff',border:'1px solid #E2EAE2',borderRadius:16,padding:'1.75rem'}}>
            {sent ? (
              <div style={{textAlign:'center',padding:'2rem 0'}}>
                <i className="ti ti-circle-check" style={{fontSize:40,color:'#27500A',display:'block',marginBottom:12}}/>
                <h3 style={{fontFamily:'Syne,sans-serif',fontSize:18,fontWeight:700,marginBottom:8}}>Message sent!</h3>
                <p style={{fontSize:13.5,color:'#888'}}>We'll get back to you at {form.email} within 1 business day.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <h3 style={{fontFamily:'Syne,sans-serif',fontSize:18,fontWeight:800,marginBottom:4}}>Send a message</h3>
                {error&&<div style={{background:'#FCEBEB',borderRadius:8,padding:'10px 14px',color:'#A32D2D',fontSize:13,marginBottom:10}}>{error}</div>}
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                  <div><label style={lb}>Your name *</label><input style={inp} value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="James Smith"/></div>
                  <div><label style={lb}>Email *</label><input style={inp} type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="you@company.co.uk"/></div>
                </div>
                <label style={lb}>Subject *</label>
                <select value={form.subject} onChange={e=>setForm(f=>({...f,subject:e.target.value}))} style={{...inp,cursor:'pointer'}}>
                  <option value="general">General enquiry</option>
                  <option value="listing">Listing or verification</option>
                  <option value="partnership">Partnership or data</option>
                  <option value="compliance">Compliance question</option>
                  <option value="technical">Technical issue</option>
                  <option value="billing">Billing or plan</option>
                </select>
                <label style={lb}>Message *</label>
                <textarea value={form.message} onChange={e=>setForm(f=>({...f,message:e.target.value.slice(0,2000)}))} rows={5} placeholder="How can we help?" style={{...inp,resize:'vertical',marginBottom:14}}/>
                <button type="submit" disabled={loading} style={{width:'100%',background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:600,cursor:'pointer',opacity:loading?.6:1}}>{loading?'Sending...':'Send message'}</button>
              </form>
            )}
          </div>
        </div>
        <Footer />
      </div>
    </>
  )
}
