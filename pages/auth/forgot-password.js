import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import useSession from '../../hooks/useSession'
import { sendPasswordReset, signInWithEmail } from '../../lib/auth'

function validateEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e||'').trim()) }

export default function ForgotPassword() {
  const router = useRouter()
  const { session, loading } = useSession()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => { if (!loading && session) router.replace('/dashboard') }, [session, loading])

  async function handleReset(e) {
    e?.preventDefault()
    setError('')
    if (!email.trim()) { setError('Please enter your email address.'); return }
    if (!validateEmail(email)) { setError('Please enter a valid email address.'); return }
    setSubmitting(true)
    const { error: authError } = await sendPasswordReset(email.trim().toLowerCase())
    if (authError?.message?.includes('rate limit')) { setError('Too many requests. Please wait a few minutes.'); setSubmitting(false); return }
    setSent('reset')
    setSubmitting(false)
  }

  async function handleMagicLink() {
    setError('')
    if (!email.trim() || !validateEmail(email)) { setError('Please enter a valid email address above.'); return }
    setSubmitting(true)
    const { error: authError } = await signInWithEmail(email.trim().toLowerCase())
    if (authError) { setError('Failed to send login link. Please try again.'); setSubmitting(false); return }
    setSent('magic')
    setSubmitting(false)
  }

  if (loading) return null

  const head = <><style>{`@keyframes spin{to{transform:rotate(360deg)}} *{box-sizing:border-box;margin:0;padding:0}`}</style><link href="https://fonts.googleapis.com/css2?family=Syne:wght@800&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet"/><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css"/></>
  const s = {
    page:{minHeight:'100vh',background:'#F4F7F4',display:'flex',alignItems:'center',justifyContent:'center',padding:'1rem',fontFamily:'DM Sans,sans-serif'},
    box:{background:'#fff',borderRadius:18,maxWidth:420,width:'100%',padding:'2rem',boxShadow:'0 4px 40px rgba(0,0,0,.08)'},
    h1:{fontFamily:'Syne,sans-serif',fontSize:22,fontWeight:800,textAlign:'center',marginBottom:6},
    sub:{fontSize:13.5,color:'#888',textAlign:'center',marginBottom:'1.5rem',lineHeight:1.6},
    inp:{width:'100%',border:'1px solid #D0DEDA',borderRadius:10,padding:'12px 16px',fontSize:14,outline:'none',marginBottom:10},
  }
  const logo = <Link href="/" style={{display:'flex',alignItems:'center',gap:10,marginBottom:'1.75rem',justifyContent:'center'}}><div style={{width:38,height:38,borderRadius:11,background:'linear-gradient(135deg,#1B4332,#2D6A4F)',display:'flex',alignItems:'center',justifyContent:'center'}}><i className="ti ti-leaf" style={{fontSize:18,color:'#fff'}}/></div><span style={{fontFamily:'Syne,sans-serif',fontSize:19,fontWeight:800,color:'#1A1A1A'}}>Plastic<em style={{fontStyle:'normal',color:'#1B4332'}}>Bridge</em></span></Link>

  if (sent) return <>{head}<div style={s.page}><div style={{...s.box,textAlign:'center'}}>{logo}
    <div style={{width:60,height:60,borderRadius:'50%',background:'#EAF3DE',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 1rem'}}><i className={`ti ${sent==='reset'?'ti-mail-check':'ti-mail'}`} style={{fontSize:26,color:'#27500A'}}/></div>
    <h1 style={s.h1}>{sent==='reset'?'Check your inbox':'Login link sent'}</h1>
    <p style={s.sub}>{sent==='reset'?<>We've sent a password reset link to <strong>{email}</strong>.<br/>Click the link to set a new password. It expires in 1 hour.</>:<>We've sent a magic login link to <strong>{email}</strong>.<br/>Click it to sign straight in — no password needed.</>}</p>
    <p style={{fontSize:12.5,color:'#999',marginBottom:20}}>Didn't receive it? Check your spam folder.</p>
    <Link href="/auth/signin"><button style={{width:'100%',background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:600,cursor:'pointer'}}>Back to sign in</button></Link>
  </div></div></>

  return <>{head}<div style={s.page}><div style={s.box}>{logo}
    <h1 style={s.h1}>Reset your password</h1>
    <p style={s.sub}>Enter your email and we'll send a reset link.</p>
    {error&&<div style={{background:'#FCEBEB',borderRadius:8,padding:'10px 14px',color:'#A32D2D',fontSize:13,marginBottom:14}}><i className="ti ti-alert-circle" style={{fontSize:14,verticalAlign:-2,marginRight:6}}/>{error}</div>}
    <form onSubmit={handleReset} noValidate>
      <input type="email" value={email} onChange={e=>{setEmail(e.target.value);setError('')}} placeholder="you@business.co.uk" style={s.inp} autoFocus autoComplete="email"/>
      <button type="submit" disabled={submitting} style={{width:'100%',background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:600,fontFamily:'inherit',opacity:submitting?0.6:1,display:'flex',alignItems:'center',justifyContent:'center',gap:8,marginBottom:10,cursor:'pointer'}}>
        {submitting&&<i className="ti ti-loader-2" style={{fontSize:15,animation:'spin 1s linear infinite'}}/>}
        {submitting?'Sending...':'Send reset link'}
      </button>
    </form>
    <div style={{background:'#F4F7F4',borderRadius:10,padding:'12px 14px',marginBottom:16}}>
      <p style={{fontSize:13,color:'#555',marginBottom:8}}><strong>Prefer no password?</strong> We'll email you a one-click login link instead.</p>
      <button onClick={handleMagicLink} disabled={submitting} style={{width:'100%',background:'#fff',color:'#1B4332',border:'1.5px solid #1B4332',borderRadius:8,padding:'9px',fontSize:13.5,fontWeight:600,cursor:'pointer',fontFamily:'inherit'}}>Send magic login link</button>
    </div>
    <div style={{textAlign:'center'}}><Link href="/auth/signin" style={{fontSize:13,color:'#888'}}>← Back to sign in</Link></div>
  </div></div></>
}
