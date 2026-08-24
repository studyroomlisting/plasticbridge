import { useState, useEffect } from 'react'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'

const TYPES=[{value:'',label:'All updates',icon:'list'},{value:'tender',label:'Tenders',icon:'gavel'},{value:'grant',label:'Grants',icon:'coin'},{value:'event',label:'Events',icon:'calendar-event'},{value:'news',label:'Industry news',icon:'news'}]
const TS={tender:{bg:'#FAEEDA',color:'#854F0B',icon:'gavel'},grant:{bg:'#E6F1FB',color:'#185FA5',icon:'coin'},event:{bg:'#EEEDFE',color:'#534AB7',icon:'calendar-event'},news:{bg:'#FCEBEB',color:'#A32D2D',icon:'news'}}

export default function Opportunities() {
  const [items,setItems]=useState([])
  const [loading,setLoading]=useState(true)
  const [type,setType]=useState('')

  useEffect(()=>{ fetch(`/api/opportunities${type?`?type=${type}`:''}`).then(r=>r.json()).then(d=>setItems(d.opportunities||[])).finally(()=>setLoading(false)) },[type])

  function daysLeft(d){if(!d)return null;const diff=Math.ceil((new Date(d)-new Date())/(1000*60*60*24));return diff}

  return (
    <>
      <SEO title="Opportunities & Events" description="UK plastic industry tenders, grants, events and news." canonical="/opportunities"/>
      <div style={{display:'flex',flexDirection:'column',minHeight:'100vh',background:'#F4F7F4'}}>
        <Nav/>
        <div style={{background:'linear-gradient(135deg,#1B4332,#2D6A4F)',padding:'2.5rem 40px',color:'#fff'}}>
          <h1 style={{fontFamily:'Syne,sans-serif',fontSize:28,fontWeight:800,marginBottom:6}}>Opportunities & Industry Intelligence</h1>
          <p style={{fontSize:14,color:'rgba(255,255,255,.7)',maxWidth:640}}>Live tenders, grants, events, and trends across the UK plastic and recycling industry.</p>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'200px 1fr',gap:24,maxWidth:1200,margin:'0 auto',padding:'24px 40px 60px',width:'100%'}}>
          <div>
            {TYPES.map(t=><div key={t.value} onClick={()=>setType(t.value)} style={{padding:'9px 14px',borderRadius:9,fontSize:13.5,color:type===t.value?'#1B4332':'#3A4A3A',cursor:'pointer',display:'flex',alignItems:'center',gap:8,background:type===t.value?'#fff':'transparent',fontWeight:type===t.value?600:400,boxShadow:type===t.value?'0 1px 6px rgba(0,0,0,.06)':'none',marginBottom:2}}>
              <i className={`ti ti-${t.icon}`} style={{fontSize:15}}/>{t.label}
            </div>)}
          </div>
          <div style={{display:'flex',flexDirection:'column',gap:12}}>
            {loading?<div style={{textAlign:'center',padding:'3rem',color:'#999'}}>Loading...</div>
              :items.length===0?<div style={{textAlign:'center',padding:'3rem',color:'#999',background:'#fff',border:'1px solid #E2EAE2',borderRadius:14}}>No opportunities posted yet.</div>
              :items.map(item=>{
                const ts=TS[item.type]||TS.news
                const dl=daysLeft(item.deadline)
                return (
                  <div key={item.id} style={{background:'#fff',border:'1px solid #E2EAE2',borderRadius:14,padding:'1.1rem 1.25rem',display:'flex',gap:14}}>
                    <div style={{width:42,height:42,borderRadius:10,background:ts.bg,color:ts.color,display:'flex',alignItems:'center',justifyContent:'center',fontSize:19,flexShrink:0}}><i className={`ti ti-${ts.icon}`}/></div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:'flex',justifyContent:'space-between',gap:10,marginBottom:4}}>
                        <div><div style={{fontSize:14.5,fontWeight:600}}>{item.title}</div><div style={{fontSize:12,color:'#888',marginTop:2}}>{item.source||'PlasticBridge'} · {new Date(item.published_at).toLocaleDateString()}{item.value?` · ${item.value}`:''}</div></div>
                        {dl!==null&&dl>=0&&<span style={{fontSize:11.5,fontWeight:600,padding:'4px 10px',borderRadius:8,background:'#FAEEDA',color:'#854F0B',whiteSpace:'nowrap',height:'fit-content'}}>{dl} days left</span>}
                      </div>
                      {item.body&&<div style={{fontSize:13,color:'#3A4A3A',lineHeight:1.6,marginTop:6}}>{item.body}</div>}
                      <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}}>
                        <span style={{fontSize:10.5,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',padding:'3px 9px',borderRadius:6,background:ts.bg,color:ts.color}}>{item.type}</span>
                        {item.region&&<span style={{fontSize:11,padding:'3px 9px',borderRadius:6,background:'#F0F2F0',color:'#3A4A3A'}}>{item.region}</span>}
                      </div>
                      {item.url&&<a href={item.url} target="_blank" rel="noreferrer" style={{fontSize:12.5,color:'#185FA5',marginTop:8,display:'inline-block'}}>View source →</a>}
                    </div>
                  </div>
                )
              })}
          </div>
        </div>
        <Footer/>
      </div>
    </>
  )
}
