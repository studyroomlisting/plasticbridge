import Link from 'next/link'
import { useState } from 'react'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
import ListingModal from '../components/ListingModal'

const TIERS = [
  { name:'Free', price:'£0', period:'/month', cta:'List your business free', href:'/auth/register', highlight:false, desc:'Get discovered by buyers across the UK plastic industry.', features:['Directory listing','Receive up to 5 enquiries/month','Post 2 material listings','Search appearances tracking'] },
  { name:'Verified', price:'£79', period:'/month', cta:'Get started', href:'/auth/register', highlight:true, desc:'For active traders who want to grow their pipeline.', features:['Everything in Free','Verified badge','Unlimited enquiries','Unlimited material listings','Waste Transfer Note generator','Team access (3 users)','Priority in search results','EA licence verification'] },
  { name:'Pro', price:'£199', period:'/month', cta:'Get started', href:'/auth/register', highlight:false, desc:'For manufacturers and recyclers with compliance obligations.', features:['Everything in Verified','Recycled content certificates','PPT reporting (HMRC-ready)','Price index access','AI demand signals','10 team members','API access'] },
]

export default function Pricing() {
  const [showListing, setShowListing] = useState(false)
  return (
    <>
      <SEO title="Pricing" description="PlasticBridge pricing — free to list, Verified at £79/month, Pro at £199/month." canonical="/pricing" />
      <div style={{display:'flex',flexDirection:'column',minHeight:'100vh',background:'#F4F7F4'}}>
        <Nav onListClick={()=>setShowListing(true)} />
        <div style={{background:'linear-gradient(135deg,#1B4332,#2D6A4F)',padding:'3rem 40px',textAlign:'center',color:'#fff'}}>
          <h1 style={{fontFamily:'Syne,sans-serif',fontSize:32,fontWeight:800,marginBottom:10}}>Simple, transparent pricing</h1>
          <p style={{fontSize:15,color:'rgba(255,255,255,.7)',maxWidth:520,margin:'0 auto'}}>Free to list. Upgrade when you're ready to grow.</p>
        </div>
        <div style={{maxWidth:1000,margin:'0 auto',padding:'3rem 40px 60px',width:'100%'}}>
          <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:16,alignItems:'start'}}>
            {TIERS.map(tier=>(
              <div key={tier.name} style={{background:'#fff',border:`${tier.highlight?'2px':'1px'} solid ${tier.highlight?'#1B4332':'#E2EAE2'}`,borderRadius:18,padding:'1.75rem',position:'relative'}}>
                {tier.highlight&&<div style={{position:'absolute',top:-12,left:'50%',transform:'translateX(-50%)',background:'#1B4332',color:'#fff',fontSize:11,fontWeight:700,padding:'3px 14px',borderRadius:100,whiteSpace:'nowrap'}}>MOST POPULAR</div>}
                <div style={{fontFamily:'Syne,sans-serif',fontSize:18,fontWeight:800,marginBottom:4}}>{tier.name}</div>
                <div style={{display:'flex',alignItems:'baseline',gap:2,marginBottom:8}}><span style={{fontFamily:'Syne,sans-serif',fontSize:34,fontWeight:800,color:tier.highlight?'#1B4332':'#1A1A1A'}}>{tier.price}</span><span style={{fontSize:13.5,color:'#888'}}>{tier.period}</span></div>
                <p style={{fontSize:13.5,color:'#888',marginBottom:'1.25rem',lineHeight:1.6}}>{tier.desc}</p>
                <Link href={tier.href}><button style={{width:'100%',background:tier.highlight?'#1B4332':'#fff',color:tier.highlight?'#fff':'#1B4332',border:`1.5px solid #1B4332`,borderRadius:10,padding:'11px',fontSize:14,fontWeight:600,cursor:'pointer',marginBottom:'1.25rem'}}>{tier.cta}</button></Link>
                <div style={{borderTop:'1px solid #F0F2F0',paddingTop:'1.25rem'}}>
                  {tier.features.map(f=><div key={f} style={{display:'flex',alignItems:'flex-start',gap:8,marginBottom:8}}><i className="ti ti-check" style={{fontSize:14,color:'#1B4332',flexShrink:0,marginTop:2}}/><span style={{fontSize:13.5,color:'#3A4A3A',lineHeight:1.4}}>{f}</span></div>)}
                </div>
              </div>
            ))}
          </div>
          <div style={{background:'#1B4332',borderRadius:16,padding:'1.75rem 2rem',marginTop:20,display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:16}}>
            <div><div style={{fontFamily:'Syne,sans-serif',fontSize:18,fontWeight:800,color:'#fff',marginBottom:4}}>Enterprise</div><p style={{fontSize:13.5,color:'rgba(255,255,255,.7)',maxWidth:500}}>Custom integrations, ERP connections, white-label compliance tools, unlimited team.</p></div>
            <Link href="/contact"><button style={{background:'#fff',color:'#1B4332',border:'none',borderRadius:10,padding:'11px 24px',fontSize:14,fontWeight:600,cursor:'pointer',whiteSpace:'nowrap'}}>Contact us</button></Link>
          </div>
        </div>
        <Footer />
      </div>
      {showListing&&<ListingModal onClose={()=>setShowListing(false)}/>}
    </>
  )
}
