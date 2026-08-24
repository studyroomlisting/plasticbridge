import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import useSession from '../../hooks/useSession'
import { signInWithEmail, signInWithProvider } from '../../lib/auth'

function validateEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e||'').trim()) }

const PROVIDERS = [
  { id:'google',        label:'Continue with Google',   icon:'ti-brand-google',   bg:'#fff',    color:'#3A4A3A', border:'#D0DEDA', name:'Google' },
  { id:'github',        label:'Continue with GitHub',   icon:'ti-brand-github',   bg:'#24292E', color:'#fff',    border:'#24292E', name:'GitHub' },
  { id:'linkedin_oidc', label:'Continue with LinkedIn', icon:'ti-brand-linkedin', bg:'#0A66C2', color:'#fff',    border:'#0A66C2', name:'LinkedIn' },
]

export default function SignIn() {
  const router = useRouter()
  const { session, loading } = useSession()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [socialLoading, setSocialLoading] = useState(null)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [requestCount, setRequestCount] = useState(0)

  useEffect(() => {
    if (!loading && session) {
      const redirect = (router.query.redirect && !router.query.redirect.startsWith('/auth')) ? router.query.redirect : '/dashboard'
      router.replace(redirect)
    }
  }, [session, loading])

  async function handleMagicLink(e) {
    e?.preventDefault()
    setError('')
    if (!email.trim()) { setError('Please enter your email address.'); return }
    if (!validateEmail(email)) { setError('Please enter a valid email address.'); return }
    if (requestCount >= 3) { setError('Too many login requests. Please check your inbox or wait a few minutes.'); return }
    setSubmitting(true)
    const { error: authError } = await signInWithEmail(email.trim().toLowerCase())
    if (authError) {
      if (authError.message?.includes('rate limit')) setError('Too many requests. Please wait a few minutes.')
      else setError('Something went wrong. Please try again.')
    } else { setSent(true); setRequestCount(c => c + 1) }
    setSubmitting(false)
  }

  async function handleSocial(provider) {
    const p = PROVIDERS.find(p => p.id === provider)
    setError(''); setSocialLoading(provider)
    const { error: authError } = await signInWithProvider(provider)
    if (authError) { setError(`${p?.name || 'Social'} sign-in failed. Please try again or use email below.`); setSocialLoading(null) }
  }

  if (loading) return <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#F4F7F4'}}><div style={{width:32,height:32,border:'3px solid #E2EAE2',borderTopColor:'#1B4332',borderRadius:'50%',animation:'spin 1s linear infinite'}}/><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>

  const s = {
    page:{minHeight:'100vh',background:'#F4F7F4',display:'flex',alignItems:'center',justifyContent:'center',padding:'1rem',fontFamily:'DM Sans,sans-serif'},
    box:{background:'#fff',borderRadius:18,maxWidth:420,width:'100%',padding:'2rem',boxShadow:'0 4px 40px rgba(0,0,0,.08)'},
    h1:{fontFamily:'Syne,sans-serif',fontSize:22,fontWeight:800,textAlign:'center',marginBottom:6},
    sub:{fontSize:13.5,color:'#888',textAlign:'center',marginBottom:'1.5rem',lineHeight:1.6},
    inp:{width:'100%',border:'1px solid #D0DEDA',borderRadius:10,padding:'12px 16px',fontSize:14,outline:'none',marginBottom:10},
    err:{background:'#FCEBEB',borderRadius:8,padding:'10px 14px',color:'#A32D2D',fontSize:13,marginBottom:14},
    divider:{display:'flex',alignItems:'center',gap:10,margin:'18px 0',color:'#999',fontSize:12},
  }
  const socialBtn = p => ({width:'100%',background:p.bg,color:p.color,border:`1.5px solid ${p.border}`,borderRadius:10,padding:'11px 16px',fontSize:14,fontWeight:500,cursor:socialLoading?'default':'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:10,marginBottom:8,opacity:socialLoading&&socialLoading!==p.id?0.5:1,transition:'opacity .15s',fontFamily:'inherit'})
  const head = <><style>{`@keyframes spin{to{transform:rotate(360deg)}} *{box-sizing:border-box;margin:0;padding:0}`}</style><link href="https://fonts.googleapis.com/css2?family=Syne:wght@800&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet"/><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css"/></>

  if (sent) return <>{head}<div style={s.page}><div style={{...s.box,textAlign:'center'}}>
    <div style={{width:60,height:60,borderRadius:'50%',background:'#EAF3DE',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 1rem'}}><i className="ti ti-mail-check" style={{fontSize:26,color:'#27500A'}}/></div>
    <h1 style={s.h1}>Check your inbox</h1>
    <p style={s.sub}>We sent a login link to <strong>{email}</strong>.<br/>Click the link to sign in. It expires in 1 hour.</p>
    <p style={{fontSize:12.5,color:'#999',marginBottom:16}}>Can't find it? Check your spam folder.</p>
    <button onClick={()=>{setSent(false);setError('')}} style={{width:'100%',background:'#fff',color:'#1B4332',border:'1.5px solid #1B4332',borderRadius:10,padding:'11px',fontSize:14,fontWeight:600,marginBottom:8,cursor:'pointer'}}>Try a different email</button>
    {requestCount<3&&<button onClick={handleMagicLink} disabled={submitting} style={{width:'100%',background:'none',border:'none',color:'#888',fontSize:13,padding:'8px',cursor:'pointer'}}>Resend login link</button>}
  </div></div></>

  return <>{head}<div style={s.page}><div style={s.box}>
    <Link href="/" style={{display:'flex',alignItems:'center',gap:10,marginBottom:'1.75rem',justifyContent:'center'}}>
      <div style={{width:38,height:38,borderRadius:11,background:'linear-gradient(135deg,#1B4332,#2D6A4F)',display:'flex',alignItems:'center',justifyContent:'center'}}><i className="ti ti-leaf" style={{fontSize:18,color:'#fff'}}/></div>
      <span style={{fontFamily:'Syne,sans-serif',fontSize:19,fontWeight:800,color:'#1A1A1A'}}>Plastic<em style={{fontStyle:'normal',color:'#1B4332'}}>Bridge</em></span>
    </Link>
    <h1 style={s.h1}>Sign in to PlasticBridge</h1>
    <p style={s.sub}>Choose how you'd like to sign in.</p>
    {error&&<div style={s.err}><i className="ti ti-alert-circle" style={{fontSize:14,verticalAlign:-2,marginRight:6}}/>{error}</div>}
    {PROVIDERS.map(p=>(
      <button key={p.id} onClick={()=>handleSocial(p.id)} disabled={!!socialLoading} style={socialBtn(p)}>
        {socialLoading===p.id?<i className="ti ti-loader-2" style={{fontSize:16,animation:'spin 1s linear infinite'}}/>:<i className={`ti ${p.icon}`} style={{fontSize:18}}/>}
        {socialLoading===p.id?`Connecting to ${p.name}...`:p.label}
      </button>
    ))}
    <div style={s.divider}><div style={{flex:1,height:1,background:'#E8EDE8'}}/><span>or sign in with email</span><div style={{flex:1,height:1,background:'#E8EDE8'}}/></div>
    <form onSubmit={handleMagicLink} noValidate>
      <input type="email" value={email} onChange={e=>{setEmail(e.target.value);setError('')}} placeholder="you@business.co.uk" style={s.inp} autoComplete="email" disabled={submitting||!!socialLoading}/>
      <button type="submit" disabled={submitting||!!socialLoading} style={{width:'100%',background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:600,fontFamily:'inherit',opacity:(submitting||!!socialLoading)?0.6:1,display:'flex',alignItems:'center',justifyContent:'center',gap:8,cursor:'pointer'}}>
        {submitting&&<i className="ti ti-loader-2" style={{fontSize:15,animation:'spin 1s linear infinite'}}/>}
        {submitting?'Sending link...':'Send login link'}
      </button>
    </form>
    <div style={{textAlign:'center',marginTop:12}}><Link href="/auth/forgot-password" style={{fontSize:13,color:'#888'}}>Forgot password? Reset it →</Link></div>
    <div style={{borderTop:'1px solid #F0F2F0',marginTop:18,paddingTop:16,textAlign:'center'}}>
      <span style={{fontSize:13,color:'#999'}}>New to PlasticBridge? </span>
      <Link href="/auth/register" style={{fontSize:13,color:'#1B4332',fontWeight:600}}>Create an account free</Link>
    </div>
    <p style={{textAlign:'center',fontSize:11.5,color:'#BBB',marginTop:14}}>
      By signing in you agree to our <Link href="/terms" style={{color:'#888'}}>Terms</Link> and <Link href="/privacy" style={{color:'#888'}}>Privacy Policy</Link>.
    </p>
  </div></div></>
}
