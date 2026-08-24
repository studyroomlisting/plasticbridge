import { useState } from 'react'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'

export default function Intelligence() {
  const [insights, setInsights] = useState(null)
  const [bizCount, setBizCount] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [askLoading, setAskLoading] = useState(false)

  async function runScan() {
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/intelligence', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ action:'scan' }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error||'Scan failed')
      setInsights(data.insights); setBizCount(data.businessCount)
    } catch(e) { setError(e.message) }
    setLoading(false)
  }

  async function askQuestion() {
    if (!question.trim()) return; setAskLoading(true); setAnswer('')
    try {
      const res = await fetch('/api/intelligence', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ action:'ask', question }) })
      const data = await res.json()
      setAnswer(data.answer||'Could not get an answer.')
    } catch(e) { setAnswer('Question failed — please try again.') }
    setAskLoading(false)
  }

  const card = { background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'1.1rem 1.25rem', marginBottom:10 }
  const SECTIONS = [
    { key:'matches', title:'Bridge Matches', sub:'Connections between businesses', icon:'link', color:'#27500A', bg:'#EAF3DE' },
    { key:'gaps', title:'Market Gaps', sub:"What's missing or underrepresented", icon:'puzzle', color:'#854F0B', bg:'#FAEEDA' },
    { key:'opportunities', title:'Opportunities', sub:'Intelligence relevant to listed businesses', icon:'bulb', color:'#534AB7', bg:'#EEEDFE' },
  ]

  return (
    <>
      <SEO title="AI Intelligence" description="AI-powered market intelligence for the UK plastic industry." canonical="/intelligence" />
      <div style={{display:'flex',flexDirection:'column',minHeight:'100vh',background:'#F4F7F4'}}>
        <Nav/>
        <div style={{background:'linear-gradient(135deg,#1B4332,#2D6A4F)',padding:'2.5rem 40px',color:'#fff'}}>
          <h1 style={{fontFamily:'Syne,sans-serif',fontSize:28,fontWeight:800,marginBottom:6}}>AI Intelligence</h1>
          <p style={{fontSize:14,color:'rgba(255,255,255,.7)',maxWidth:640}}>Claude analyses the live directory to surface connections, gaps, and opportunities — generated from real business data and recent buyer searches.</p>
        </div>
        <div style={{maxWidth:1000,margin:'0 auto',padding:'24px 40px 60px',width:'100%'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,background:'#fff',border:'1px solid #E2EAE2',borderRadius:14,padding:'1.1rem 1.25rem',marginBottom:20,flexWrap:'wrap'}}>
            <div style={{fontSize:13.5,color:'#3A4A3A'}}>{bizCount!==null?<><strong>{bizCount}</strong> businesses analysed in last scan</>:'No scan run yet'}</div>
            <button onClick={runScan} disabled={loading} style={{background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'11px 22px',fontSize:13.5,fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',gap:8,opacity:loading?.7:1}}>
              <i className={loading?'ti ti-loader-2':'ti ti-sparkles'} style={loading?{animation:'spin 1s linear infinite'}:{}} />{loading?'Analysing...':'Run intelligence scan'}
            </button>
          </div>
          {error&&<div style={{...card,color:'#A32D2D'}}>{error}</div>}
          {!insights&&!loading&&!error&&<div style={{textAlign:'center',padding:'2.5rem',color:'#999',background:'#fff',border:'1px solid #E2EAE2',borderRadius:14}}><i className="ti ti-brain" style={{fontSize:32,display:'block',marginBottom:10,color:'#C0CCC0'}}/>Run a scan to generate bridge matches, market gaps, and opportunity signals.</div>}
          {insights&&SECTIONS.map(s=>{
            const items=insights[s.key]||[]; if(!items.length) return null
            return (
              <div key={s.key} style={{marginBottom:24}}>
                <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:'.85rem'}}>
                  <div style={{width:34,height:34,borderRadius:10,background:s.bg,display:'flex',alignItems:'center',justifyContent:'center'}}><i className={`ti ti-${s.icon}`} style={{color:s.color}}/></div>
                  <div><div style={{fontFamily:'Syne,sans-serif',fontSize:16,fontWeight:800}}>{s.title}</div><div style={{fontSize:12.5,color:'#888'}}>{s.sub}</div></div>
                </div>
                {items.map((it,i)=>(
                  <div key={i} style={{...card,borderLeft:`4px solid ${s.color}`}}>
                    <div style={{fontSize:14,fontWeight:600,marginBottom:4}}>{it.title}</div>
                    <div style={{fontSize:13.5,color:'#3A4A3A',lineHeight:1.65}}>{it.body}</div>
                    <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}}>{(it.tags||[]).map(t=><span key={t} style={{fontSize:11,padding:'3px 10px',borderRadius:6,fontWeight:500,background:'#F4F7F4',color:'#3A4A3A'}}>{t}</span>)}</div>
                  </div>
                ))}
              </div>
            )
          })}
          <div style={card}>
            <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
              <div style={{width:34,height:34,borderRadius:10,background:'#EEEDFE',display:'flex',alignItems:'center',justifyContent:'center'}}><i className="ti ti-message-circle-question" style={{color:'#534AB7'}}/></div>
              <div><div style={{fontFamily:'Syne,sans-serif',fontSize:16,fontWeight:800}}>Ask the Intelligence</div><div style={{fontSize:12.5,color:'#888'}}>e.g. "Which regions are underserved?"</div></div>
            </div>
            <div style={{display:'flex',gap:10}}>
              <input value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>e.key==='Enter'&&askQuestion()} placeholder="Ask a question about the directory..." style={{flex:1,border:'1px solid #D0DEDA',borderRadius:10,padding:'12px 16px',fontSize:14,outline:'none'}}/>
              <button onClick={askQuestion} disabled={askLoading} style={{background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'12px 22px',fontSize:13.5,fontWeight:600,cursor:'pointer'}}>{askLoading?'...':'Ask'}</button>
            </div>
            {answer&&<div style={{background:'#F4F7F4',border:'1px solid #D7E5D7',borderRadius:12,padding:'14px 16px',marginTop:12,fontSize:13.5,color:'#3A4A3A',lineHeight:1.7}}>{answer}</div>}
          </div>
        </div>
        <Footer/>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </>
  )
}
