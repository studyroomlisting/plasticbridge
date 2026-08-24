import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import { supabase } from '../../lib/supabase'
import { updatePassword } from '../../lib/auth'

export default function ResetPassword() {
  const router = useRouter()
  const [status, setStatus] = useState('loading')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [general, setGeneral] = useState('')
  const statusRef = useRef('loading')
  function setStatusBoth(s) { statusRef.current = s; setStatus(s) }

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setStatusBoth('ready')
      else if (event === 'SIGNED_IN' && session) setStatusBoth('ready')
    })
    const timeout = setTimeout(() => { if (statusRef.current === 'loading') setStatusBoth('invalid') }, 8000)
    return () => { subscription.unsubscribe(); clearTimeout(timeout) }
  }, [])

  function validate() {
    const e = {}
    if (!password || password.length < 8) e.password = 'Password must be at least 8 characters'
    if (password.length > 128) e.password = 'Password must be 128 characters or fewer'
    if (!/[A-Z]/.test(password)) e.password = 'Password must contain at least one uppercase letter'
    if (!/[0-9]/.test(password)) e.password = 'Password must contain at least one number'
    if (password !== confirm) e.confirm = 'Passwords do not match'
    return e
  }

  async function handleSubmit(e) {
    e?.preventDefault(); setGeneral('')
    const ve = validate()
    if (Object.keys(ve).length) { setErrors(ve); return }
    setSubmitting(true)
    const { error } = await updatePassword(password)
    if (error) setGeneral(error.message || 'Failed to update password. Please try again.')
    else setStatusBoth('success')
    setSubmitting(false)
  }

  const head = <><style>{`@keyframes spin{to{transform:rotate(360deg)}} *{box-sizing:border-box;margin:0;padding:0}`}</style><link href="https://fonts.googleapis.com/css2?family=Syne:wght@800&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet"/><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css"/></>
  const s = { page:{minHeight:'100vh',background:'#F4F7F4',display:'flex',alignItems:'center',justifyContent:'center',padding:'1rem',fontFamily:'DM Sans,sans-serif'}, box:{background:'#fff',borderRadius:18,maxWidth:420,width:'100%',padding:'2rem',boxShadow:'0 4px 40px rgba(0,0,0,.08)'} }
  const logo = <Link href="/" style={{display:'flex',alignItems:'center',gap:10,marginBottom:'1.75rem',justifyContent:'center'}}><div style={{width:38,height:38,borderRadius:11,background:'linear-gradient(135deg,#1B4332,#2D6A4F)',display:'flex',alignItems:'center',justifyContent:'center'}}><i className="ti ti-leaf" style={{fontSize:18,color:'#fff'}}/></div><span style={{fontFamily:'Syne,sans-serif',fontSize:19,fontWeight:800,color:'#1A1A1A'}}>Plastic<em style={{fontStyle:'normal',color:'#1B4332'}}>Bridge</em></span></Link>

  if (status==='loading') return <>{head}<div style={s.page}><div style={s.box}>{logo}<div style={{textAlign:'center'}}><i className="ti ti-loader-2" style={{fontSize:32,color:'#1B4332',animation:'spin 1s linear infinite'}}/><p style={{fontSize:14,color:'#888',marginTop:12}}>Verifying your reset link…</p></div></div></div></>
  if (status==='invalid') return <>{head}<div style={s.page}><div style={{...s.box,textAlign:'center'}}>{logo}<div style={{width:60,height:60,borderRadius:'50%',background:'#FCEBEB',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 1rem'}}><i className="ti ti-alert-circle" style={{fontSize:26,color:'#A32D2D'}}/></div><h2 style={{fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:800,marginBottom:8}}>Link expired</h2><p style={{fontSize:13.5,color:'#888',lineHeight:1.7,marginBottom:20}}>This reset link has expired or has already been used. Please request a new one.</p><Link href="/auth/forgot-password"><button style={{width:'100%',background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:600,cursor:'pointer'}}>Request new reset link</button></Link></div></div></>
  if (status==='success') return <>{head}<div style={s.page}><div style={{...s.box,textAlign:'center'}}>{logo}<div style={{width:60,height:60,borderRadius:'50%',background:'#EAF3DE',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 1rem'}}><i className="ti ti-circle-check" style={{fontSize:26,color:'#27500A'}}/></div><h2 style={{fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:800,marginBottom:8}}>Password updated!</h2><p style={{fontSize:13.5,color:'#888',lineHeight:1.7,marginBottom:20}}>Your password has been set successfully. You can now sign in.</p><Link href="/auth/signin"><button style={{width:'100%',background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:600,cursor:'pointer'}}>Sign in now</button></Link></div></div></>

  return <>{head}<div style={s.page}><div style={s.box}>{logo}
    <h2 style={{fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:800,textAlign:'center',marginBottom:6}}>Set new password</h2>
    <p style={{fontSize:13.5,color:'#888',textAlign:'center',marginBottom:'1.5rem',lineHeight:1.6}}>Choose a strong password for your account.</p>
    {general&&<div style={{background:'#FCEBEB',borderRadius:8,padding:'10px 14px',color:'#A32D2D',fontSize:13,marginBottom:14}}>{general}</div>}
    <form onSubmit={handleSubmit} noValidate>
      <label style={{fontSize:12.5,fontWeight:500,color:'#555',display:'block',marginBottom:6}}>New password *</label>
      <input type="password" value={password} onChange={e=>{setPassword(e.target.value);setErrors(er=>({...er,password:''}))}} style={{width:'100%',border:`1px solid ${errors.password?'#E24B4A':'#D0DEDA'}`,borderRadius:10,padding:'12px 16px',fontSize:14,outline:'none',marginBottom:4}} placeholder="Min 8 chars, 1 uppercase, 1 number" autoFocus maxLength={128}/>
      {errors.password&&<div style={{fontSize:11.5,color:'#E24B4A',marginBottom:8}}>{errors.password}</div>}
      <label style={{fontSize:12.5,fontWeight:500,color:'#555',display:'block',marginBottom:6,marginTop:8}}>Confirm password *</label>
      <input type="password" value={confirm} onChange={e=>{setConfirm(e.target.value);setErrors(er=>({...er,confirm:''}))}} style={{width:'100%',border:`1px solid ${errors.confirm?'#E24B4A':'#D0DEDA'}`,borderRadius:10,padding:'12px 16px',fontSize:14,outline:'none',marginBottom:4}} placeholder="Repeat your new password" maxLength={128}/>
      {errors.confirm&&<div style={{fontSize:11.5,color:'#E24B4A',marginBottom:8}}>{errors.confirm}</div>}
      <div style={{background:'#F4F7F4',borderRadius:8,padding:'10px 12px',marginTop:4,marginBottom:14}}>
        <p style={{fontSize:12,color:'#888',marginBottom:4}}>Password requirements:</p>
        {[['At least 8 characters',password.length>=8],['At least one uppercase letter',/[A-Z]/.test(password)],['At least one number',/[0-9]/.test(password)]].map(([req,met])=>(
          <div key={req} style={{display:'flex',alignItems:'center',gap:6,marginTop:4}}>
            <i className={`ti ti-${met?'check':'x'}`} style={{fontSize:12,color:met?'#27500A':'#AAA'}}/>
            <span style={{fontSize:12,color:met?'#27500A':'#888'}}>{req}</span>
          </div>
        ))}
      </div>
      <button type="submit" disabled={submitting} style={{width:'100%',background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:600,fontFamily:'inherit',opacity:submitting?0.6:1,display:'flex',alignItems:'center',justifyContent:'center',gap:8,cursor:'pointer'}}>
        {submitting&&<i className="ti ti-loader-2" style={{fontSize:15,animation:'spin 1s linear infinite'}}/>}
        {submitting?'Updating...':'Set new password'}
      </button>
    </form>
    <div style={{textAlign:'center',marginTop:16}}><Link href="/auth/signin" style={{fontSize:13,color:'#888'}}>← Back to sign in</Link></div>
  </div></div></>
}
