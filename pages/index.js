import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
import ListingModal from '../components/ListingModal'
import BusinessCard, { CATS } from '../components/BusinessCard'
import useSessionId from '../hooks/useSessionId'

const SLIDES = [
  { cat:'recycler', accent:'#5DCAA5', color:'#1D9E75', title:'The recycler that', em:'closes the loop', sub:'on plastic waste.', desc:'Find certified UK plastic recyclers by material, capacity and location — AI-matched to your feedstock grade.' },
  { cat:'mould',    accent:'#74C69D', color:'#2D6A4F', title:'Precision tooling.', em:'Built to last.', sub:'Made in the UK.', desc:'From prototype aluminium tools to high-volume production moulds — matched to your material and batch size.' },
  { cat:'supplier', accent:'#E8C97A', color:'#D4A843', title:'The right polymer.', em:'Right grade.', sub:'Next-day delivery.', desc:'Virgin and recycled polymer distributors — pricing, minimum orders and delivery lead times.' },
  { cat:'3dprint',  accent:'#AFA9EC', color:'#534AB7', title:'From recycled', em:'plastic waste', sub:'to printed parts.', desc:'UK 3D printing companies using recycled PLA, PETG, and rABS — sustainable prototyping and production.' },
  { cat:'waste',    accent:'#F09595', color:'#A32D2D', title:'Zero to landfill.', em:'Guaranteed.', sub:'Collect anywhere.', desc:'Licensed commercial plastic waste collectors across the UK — same-week collection available.' },
  { cat:'manufacturer', accent:'#85B7EB', color:'#185FA5', title:'UK-made plastic', em:'components.', sub:'Any volume.', desc:'Full-service plastic manufacturers for packaging, automotive, construction — virgin or recycled content.' },
]
const ICONS = { recycler:'♻', mould:'⚙', supplier:'📦', '3dprint':'🖨', waste:'🚛', manufacturer:'🏭' }

export default function Home() {
  const sessionId = useSessionId()
  const [cur, setCur] = useState(0)
  const [prog, setProg] = useState(0)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [aiResponse, setAiResponse] = useState('')
  const [results, setResults] = useState([])
  const [showListing, setShowListing] = useState(false)
  const timerRef = useRef(); const progRef = useRef()

  function startAuto() {
    clearInterval(timerRef.current); clearInterval(progRef.current)
    timerRef.current = setInterval(() => setCur(c => (c+1)%6), 7000)
    let p = 0; progRef.current = setInterval(() => { p += 100/(7000/80); setProg(Math.min(p,100)); if(p>=100) p=0 }, 80)
  }
  useEffect(() => { startAuto(); return () => { clearInterval(timerRef.current); clearInterval(progRef.current) } }, [])
  function goSlide(i) { setCur(((i%6)+6)%6); setProg(0); startAuto() }

  async function doSearch(q) {
    const sq = q||query; if(!sq.trim()) return
    setLoading(true); setAiResponse(''); setResults([])
    try {
      const res = await fetch('/api/search', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ query:sq, sessionId }) })
      const data = await res.json()
      setAiResponse(data.aiResponse||''); setResults(data.businesses||[])
    } catch(e) { setAiResponse('Search temporarily unavailable.') }
    setLoading(false)
    document.getElementById('results')?.scrollIntoView({ behavior:'smooth', block:'start' })
  }

  const sl = SLIDES[cur]
  return (
    <>
      <SEO title="PlasticBridge — UK Plastic Circular Economy Platform" description="Connect with recyclers, mould makers, suppliers, 3D printers, waste collectors and manufacturers across the UK plastic industry." canonical="/" />
      <Nav onListClick={() => setShowListing(true)} />
      <div style={{ position:'relative', width:'100%', height:'100vh', minHeight:680, overflow:'hidden', background:'#0a1a0f' }}>
        <div style={{ position:'absolute', inset:0, backgroundImage:`url(https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=1920&q=60&auto=format)`, backgroundSize:'cover', backgroundPosition:'center', transition:'opacity .6s' }} />
        <div style={{ position:'absolute', inset:0, background:'linear-gradient(to right,rgba(4,8,6,.92) 0%,rgba(4,8,6,.48) 42%,transparent 68%),linear-gradient(to top,rgba(4,8,6,.95) 0%,rgba(4,8,6,.38) 28%,transparent 55%)' }} />
        <div style={{ position:'absolute', bottom:80, left:58, maxWidth:640 }}>
          <div style={{ display:'inline-flex', alignItems:'center', gap:8, background:'rgba(255,255,255,.1)', border:'1px solid rgba(255,255,255,.18)', borderRadius:100, padding:'6px 16px', backdropFilter:'blur(12px)', marginBottom:14 }}>
            <div style={{ width:7, height:7, borderRadius:'50%', background:sl.color }} />
            <span style={{ fontSize:12, color:'rgba(255,255,255,.85)', fontWeight:500 }}>{CATS[sl.cat]?.label}</span>
          </div>
          <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:'clamp(38px,5.8vw,74px)', fontWeight:800, color:'#fff', lineHeight:1.05, letterSpacing:-2, marginBottom:14 }}>
            {sl.title}<br/><em style={{ fontStyle:'normal', color:sl.accent }}>{sl.em}</em><br/>{sl.sub}
          </h1>
          <p style={{ fontSize:15, color:'rgba(255,255,255,.62)', lineHeight:1.72, maxWidth:420, marginBottom:22 }}>{sl.desc}</p>
          <div style={{ display:'flex', gap:10 }}>
            <Link href={`/directory?category=${sl.cat}`}><button style={{ background:`linear-gradient(135deg,${sl.color},${sl.accent})`, color:sl.cat==='supplier'?'#1A1A1A':'#fff', border:'none', borderRadius:13, padding:'13px 26px', fontSize:14, fontWeight:500, cursor:'pointer' }}>Find a {CATS[sl.cat]?.label.toLowerCase()}</button></Link>
            <button onClick={() => setShowListing(true)} style={{ background:'rgba(255,255,255,.1)', color:'#fff', border:'1px solid rgba(255,255,255,.22)', borderRadius:13, padding:'13px 22px', fontSize:14, cursor:'pointer', backdropFilter:'blur(12px)' }}>List your business</button>
          </div>
        </div>
        <div style={{ position:'absolute', bottom:34, left:58, display:'flex', gap:8, alignItems:'center' }}>
          {SLIDES.map((_,i) => <div key={i} onClick={() => goSlide(i)} style={{ height:3, width:cur===i?36:14, borderRadius:100, background:cur===i?'#fff':'rgba(255,255,255,.3)', cursor:'pointer', transition:'all .45s' }} />)}
        </div>
        <div style={{ position:'absolute', bottom:0, left:0, height:3, width:`${prog}%`, background:sl.color, transition:'width .1s linear' }} />
      </div>

      <div style={{ background:'#fff', borderTop:'1px solid #EBF0EB', padding:'22px 40px 0' }}>
        <div style={{ display:'flex', alignItems:'center', border:'2px solid #1B4332', borderRadius:14, overflow:'hidden', boxShadow:'0 4px 24px rgba(27,67,50,.12)', maxWidth:800 }}>
          <div style={{ background:'#1B4332', color:'#fff', fontSize:12, fontWeight:500, padding:'0 18px', height:56, display:'flex', alignItems:'center', gap:6, flexShrink:0 }}><i className="ti ti-sparkles" style={{ fontSize:14 }} /> AI Search</div>
          <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key==='Enter'&&doSearch()} placeholder="e.g. I need a mould maker for HDPE containers in the Midlands…" style={{ flex:1, border:'none', outline:'none', fontSize:14, padding:'16px 20px', background:'transparent' }} />
          <button onClick={() => doSearch()} disabled={loading} style={{ background:'#1B4332', border:'none', color:'#fff', width:56, height:56, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, cursor:'pointer' }}>
            <i className={loading?'ti ti-loader-2':'ti ti-arrow-right'} style={loading?{animation:'spin 1s linear infinite'}:{}} />
          </button>
        </div>
        <div style={{ display:'flex', gap:7, flexWrap:'wrap', padding:'12px 0 18px' }}>
          {['HDPE recycler bulk Midlands','Mould maker small batch PP','Recycled PETG 3D printing','Waste collection London','Next-day ABS supplier Manchester'].map(c => (
            <button key={c} onClick={() => { setQuery(c); doSearch(c) }} style={{ fontSize:12, fontWeight:500, padding:'7px 16px', borderRadius:100, border:'1.5px solid #9FCCB2', background:'#EAF3DE', color:'#27500A', cursor:'pointer' }}>{c}</button>
          ))}
        </div>
      </div>

      <div id="results" style={{ maxWidth:1100, margin:'0 auto', padding:'0 40px' }}>
        {loading && <div style={{ padding:'14px 18px', background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, margin:'14px 0', fontSize:13, color:'#5A7A5A' }}>AI is searching the directory...</div>}
        {aiResponse && <div style={{ background:'#fff', border:'1px solid #D0DEDA', borderRadius:14, padding:'14px 18px', margin:'14px 0' }}><p style={{ fontSize:14, color:'#3A4A3A', lineHeight:1.7 }}>{aiResponse}</p></div>}
        {results.length > 0 && <><div style={{ fontSize:14, marginBottom:12 }}><strong>{results.length}</strong> businesses matched</div><div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))', gap:14, marginBottom:24 }}>{results.map(b => <BusinessCard key={b.id} business={b} />)}</div></>}
      </div>

      <div style={{ background:'#F4F7F4', borderTop:'1px solid #E2EAE2', padding:'28px 40px 48px' }}>
        <div style={{ fontSize:11, fontWeight:500, letterSpacing:'.12em', textTransform:'uppercase', color:'#2D6A4F', marginBottom:16 }}>6 industry categories · one platform</div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(6,1fr)', gap:10, maxWidth:1100 }}>
          {Object.entries(CATS).map(([cat, c]) => (
            <Link key={cat} href={`/directory?category=${cat}`}>
              <div style={{ background:'#fff', border:'1px solid #E2EAE2', borderRadius:16, padding:'18px 12px', textAlign:'center', cursor:'pointer' }}>
                <span style={{ fontSize:26, display:'block', marginBottom:10 }}>{ICONS[cat]}</span>
                <div style={{ fontFamily:'Syne,sans-serif', fontSize:13, fontWeight:700 }}>{c.label}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <Footer />
      {showListing && <ListingModal onClose={() => setShowListing(false)} />}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </>
  )
}
