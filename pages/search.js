import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
import BusinessCard from '../components/BusinessCard'
import ListingModal from '../components/ListingModal'
import useSessionId from '../hooks/useSessionId'

export default function SearchPage() {
  const router = useRouter()
  const sessionId = useSessionId()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [aiResponse, setAiResponse] = useState('')
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [shortlisted, setShortlisted] = useState(new Set())
  const [showListing, setShowListing] = useState(false)

  useEffect(() => {
    if (!router.isReady) return
    const q = router.query.q
    if (q) { setQuery(q); runSearch(q) }
  }, [router.isReady, router.query.q])

  async function runSearch(q) {
    const sq = q||query; if(!sq.trim()) return
    setLoading(true); setResults([]); setAiResponse(''); setSearched(true)
    router.replace({ pathname:'/search', query:{ q:sq } }, undefined, { shallow:true })
    try {
      const res = await fetch('/api/search', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ query:sq, sessionId }) })
      const data = await res.json()
      setAiResponse(data.aiResponse||''); setResults(data.businesses||[])
    } catch(e) { setAiResponse('Search temporarily unavailable.') }
    setLoading(false)
  }

  async function toggleShortlist(bizId) {
    const next = new Set(shortlisted)
    if (next.has(bizId)) { next.delete(bizId); await fetch('/api/shortlists',{method:'DELETE',headers:{'Content-Type':'application/json','x-session-id':sessionId},body:JSON.stringify({businessId:bizId})}) }
    else { next.add(bizId); await fetch('/api/shortlists',{method:'POST',headers:{'Content-Type':'application/json','x-session-id':sessionId},body:JSON.stringify({businessId:bizId})}) }
    setShortlisted(next)
  }

  return (
    <>
      <SEO title={query?`Search: ${query}`:'Search'} noIndex={!query} />
      <div style={{display:'flex',flexDirection:'column',minHeight:'100vh',background:'#F4F7F4'}}>
        <Nav onListClick={()=>setShowListing(true)} />
        <div style={{background:'linear-gradient(135deg,#1B4332,#2D6A4F)',padding:'2rem 40px'}}>
          <div style={{maxWidth:800,margin:'0 auto'}}>
            <h1 style={{fontFamily:'Syne,sans-serif',fontSize:22,fontWeight:800,color:'#fff',marginBottom:14}}>{query?`Results for "${query}"`:'Search the directory'}</h1>
            <div style={{display:'flex',gap:10}}>
              <input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==='Enter'&&runSearch()} placeholder="Describe what you need…" style={{flex:1,border:'none',borderRadius:12,padding:'13px 18px',fontSize:14,outline:'none'}} autoFocus={!query} />
              <button onClick={()=>runSearch()} disabled={loading} style={{background:'#D4A843',color:'#1A1A1A',border:'none',borderRadius:12,padding:'13px 22px',fontSize:14,fontWeight:600,cursor:'pointer',opacity:loading?.7:1}}>
                <i className={loading?'ti ti-loader-2':'ti ti-sparkles'} style={loading?{animation:'spin 1s linear infinite'}:{}} /> {loading?'Searching...':'Search'}
              </button>
            </div>
          </div>
        </div>
        <div style={{maxWidth:1100,margin:'0 auto',padding:'24px 40px 60px',flex:1,width:'100%'}}>
          {aiResponse&&<div style={{background:'#fff',border:'1px solid #D0DEDA',borderRadius:14,padding:'14px 18px',marginBottom:16}}><p style={{fontSize:14,color:'#3A4A3A',lineHeight:1.7}}>{aiResponse}</p></div>}
          {searched&&!loading&&<div style={{fontSize:14,marginBottom:16}}><strong>{results.length}</strong> {results.length===1?'business':'businesses'} matched</div>}
          {results.length>0
            ? <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:14}}>{results.map(b=><BusinessCard key={b.id} business={b} onShortlist={toggleShortlist} isShortlisted={shortlisted.has(b.id)}/>)}</div>
            : searched&&!loading&&<div style={{background:'#fff',border:'1px solid #E2EAE2',borderRadius:16,padding:'3rem',textAlign:'center'}}><i className="ti ti-search-off" style={{fontSize:36,color:'#C0CCC0',display:'block',marginBottom:12}}/><h2 style={{fontFamily:'Syne,sans-serif',fontSize:18,fontWeight:700,marginBottom:8}}>No results found</h2><Link href="/directory"><button style={{background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'11px 24px',fontSize:14,fontWeight:600,cursor:'pointer'}}>Browse directory</button></Link></div>}
        </div>
        <Footer />
      </div>
      {showListing&&<ListingModal onClose={()=>setShowListing(false)}/>}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </>
  )
}
