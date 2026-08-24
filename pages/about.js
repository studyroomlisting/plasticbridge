import Link from 'next/link'
import { useState } from 'react'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
import ListingModal from '../components/ListingModal'

export default function About() {
  const [showListing, setShowListing] = useState(false)
  return (
    <>
      <SEO title="About PlasticBridge" description="PlasticBridge connects the UK plastic circular economy." canonical="/about" />
      <div style={{display:'flex',flexDirection:'column',minHeight:'100vh',background:'#F4F7F4'}}>
        <Nav onListClick={()=>setShowListing(true)} />
        <div style={{background:'linear-gradient(135deg,#1B4332,#2D6A4F)',padding:'4rem 40px',textAlign:'center',color:'#fff'}}>
          <h1 style={{fontFamily:'Syne,sans-serif',fontSize:36,fontWeight:800,marginBottom:14}}>The UK plastic circular economy platform</h1>
          <p style={{fontSize:15.5,color:'rgba(255,255,255,.75)',maxWidth:600,margin:'0 auto',lineHeight:1.75}}>PlasticBridge connects waste producers, collectors, recyclers, processors, manufacturers, and compliance specialists across the UK.</p>
        </div>
        <div style={{maxWidth:860,margin:'0 auto',padding:'3rem 40px 60px',width:'100%'}}>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:40,alignItems:'center',marginBottom:48}}>
            <div>
              <h2 style={{fontFamily:'Syne,sans-serif',fontSize:26,fontWeight:800,marginBottom:14}}>Why PlasticBridge exists</h2>
              <p style={{fontSize:14.5,color:'#3A4A3A',lineHeight:1.8,marginBottom:14}}>The UK plastic industry is fragmented. Recyclers can't find consistent feedstock. Manufacturers struggle to source verified recycled content. Waste producers don't know who to trust.</p>
              <p style={{fontSize:14.5,color:'#3A4A3A',lineHeight:1.8}}>PlasticBridge connects all 15 actor types in the plastics supply chain with AI-powered matching, verified credentials, and built-in compliance tools.</p>
            </div>
            <div style={{background:'#EAF3DE',borderRadius:18,padding:'2rem',textAlign:'center'}}>
              <i className="ti ti-recycle" style={{fontSize:48,color:'#1B4332',display:'block',marginBottom:14}}/>
              <div style={{fontFamily:'Syne,sans-serif',fontSize:18,fontWeight:800,color:'#1B4332',marginBottom:8}}>Our mission</div>
              <p style={{fontSize:14,color:'#27500A',lineHeight:1.7}}>Make the UK circular plastics economy work more efficiently, transparently, and profitably for every organisation in the supply chain.</p>
            </div>
          </div>
          <div style={{background:'#1B4332',borderRadius:18,padding:'2.5rem',textAlign:'center'}}>
            <h2 style={{fontFamily:'Syne,sans-serif',fontSize:24,fontWeight:800,color:'#fff',marginBottom:10}}>Join the platform</h2>
            <p style={{fontSize:14,color:'rgba(255,255,255,.7)',marginBottom:20}}>Free to list. Start receiving enquiries from buyers across the UK plastic industry.</p>
            <div style={{display:'flex',gap:12,justifyContent:'center',flexWrap:'wrap'}}>
              <Link href="/auth/register"><button style={{background:'#D4A843',color:'#1A1A1A',border:'none',borderRadius:10,padding:'12px 26px',fontSize:14,fontWeight:600,cursor:'pointer'}}>List your business free</button></Link>
              <Link href="/directory"><button style={{background:'rgba(255,255,255,.1)',color:'#fff',border:'1px solid rgba(255,255,255,.2)',borderRadius:10,padding:'12px 26px',fontSize:14,cursor:'pointer'}}>Browse the directory</button></Link>
            </div>
          </div>
        </div>
        <Footer />
      </div>
      {showListing&&<ListingModal onClose={()=>setShowListing(false)}/>}
    </>
  )
}
