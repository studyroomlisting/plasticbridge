import { useState, useEffect } from 'react'
import Link from 'next/link'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
import BusinessCard from '../components/BusinessCard'
import ListingModal from '../components/ListingModal'
import useSessionId from '../hooks/useSessionId'

export default function Shortlist() {
  const sessionId = useSessionId()
  const [shortlist, setShortlist] = useState([])
  const [loading, setLoading] = useState(true)
  const [showListing, setShowListing] = useState(false)

  useEffect(() => { if (sessionId) fetch('/api/shortlists',{headers:{'x-session-id':sessionId}}).then(r=>r.json()).then(d=>setShortlist(d.shortlist||[])).finally(()=>setLoading(false)) }, [sessionId])

  async function remove(bizId) {
    await fetch('/api/shortlists',{method:'DELETE',headers:{'Content-Type':'application/json','x-session-id':sessionId},body:JSON.stringify({businessId:bizId})})
    setShortlist(prev=>prev.filter(s=>s.business_id!==bizId))
  }

  const businesses = shortlist.map(s=>s.businesses).filter(Boolean)

  return (
    <>
      <SEO title="My Shortlist" noIndex={true} />
      <div style={{display:'flex',flexDirection:'column',minHeight:'100vh',background:'#F4F7F4'}}>
        <Nav onListClick={()=>setShowListing(true)} />
        <div style={{maxWidth:1100,margin:'0 auto',padding:'2rem 40px 60px',flex:1,width:'100%'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:24,flexWrap:'wrap',gap:12}}>
            <div><h1 style={{fontFamily:'Syne,sans-serif',fontSize:26,fontWeight:800}}>My Shortlist</h1><p style={{fontSize:13.5,color:'#888',marginTop:4}}>{businesses.length} saved</p></div>
            <Link href="/directory"><button style={{background:'#1B4332',color:'#fff',border:'none',borderRadius:100,padding:'10px 22px',fontSize:13.5,fontWeight:600,cursor:'pointer'}}>Browse directory</button></Link>
          </div>
          {loading ? <div style={{textAlign:'center',padding:'4rem',color:'#999'}}>Loading...</div>
            : businesses.length===0 ? (
              <div style={{background:'#fff',border:'1px solid #E2EAE2',borderRadius:16,padding:'4rem',textAlign:'center'}}>
                <i className="ti ti-heart" style={{fontSize:40,color:'#D0DEDA',display:'block',marginBottom:12}}/>
                <h2 style={{fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:700,marginBottom:8}}>Your shortlist is empty</h2>
                <p style={{color:'#888',fontSize:13.5,marginBottom:20}}>Click the ♡ icon on any business card to save it here.</p>
                <Link href="/directory"><button style={{background:'#1B4332',color:'#fff',border:'none',borderRadius:10,padding:'11px 24px',fontSize:14,fontWeight:600,cursor:'pointer'}}>Browse the directory</button></Link>
              </div>
            ) : <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:14}}>{businesses.map(b=><BusinessCard key={b.id} business={b} onShortlist={remove} isShortlisted={true}/>)}</div>}
        </div>
        <Footer />
      </div>
      {showListing&&<ListingModal onClose={()=>setShowListing(false)}/>}
    </>
  )
}
