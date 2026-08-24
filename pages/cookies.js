import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
const COOKIES=[{name:'sb-*-auth-token',type:'Essential',purpose:'Keeps you signed in. Set by Supabase Auth.',duration:'1 hour (auto-refreshed)',opt:'No — required for sign in'},{name:'pb_session',type:'Essential',purpose:'Anonymous session ID for shortlist and search logging.',duration:'Persistent (localStorage)',opt:'No — required for shortlist'},{name:'_vercel_analytics',type:'Analytics',purpose:'Anonymous page view data. No personal data collected.',duration:'30 days',opt:'Yes — via browser settings'}]
export default function Cookies(){
  return(
    <>
      <SEO title="Cookie Policy" description="PlasticBridge Cookie Policy." canonical="/cookies"/>
      <div style={{display:'flex',flexDirection:'column',minHeight:'100vh',background:'#F4F7F4'}}>
        <Nav/>
        <div style={{background:'linear-gradient(135deg,#1B4332,#2D6A4F)',padding:'2.5rem 40px',color:'#fff'}}><h1 style={{fontFamily:'Syne,sans-serif',fontSize:28,fontWeight:800,marginBottom:6}}>Cookie Policy</h1><p style={{fontSize:13.5,color:'rgba(255,255,255,.7)'}}>Last updated: 1 July 2026</p></div>
        <div style={{maxWidth:780,margin:'0 auto',padding:'2.5rem 40px 60px',width:'100%'}}>
          <p style={{fontSize:14,color:'#3A4A3A',lineHeight:1.8,marginBottom:24}}>PlasticBridge uses a small number of cookies and browser storage to operate the platform. We do not use advertising cookies or sell cookie data to third parties.</p>
          <h2 style={{fontFamily:'Syne,sans-serif',fontSize:17,fontWeight:800,marginBottom:16,color:'#1B4332'}}>Cookies we use</h2>
          {COOKIES.map(c=>(
            <div key={c.name} style={{background:'#fff',border:'1px solid #E2EAE2',borderRadius:12,padding:'1.1rem 1.25rem',marginBottom:12}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8,flexWrap:'wrap',gap:8}}>
                <code style={{fontSize:13,background:'#F4F7F4',padding:'3px 10px',borderRadius:6,color:'#1B4332',fontWeight:600}}>{c.name}</code>
                <span style={{fontSize:11,fontWeight:700,padding:'2px 9px',borderRadius:8,background:c.type==='Essential'?'#EAF3DE':'#FAEEDA',color:c.type==='Essential'?'#27500A':'#854F0B'}}>{c.type}</span>
              </div>
              <div style={{fontSize:13.5,color:'#3A4A3A',lineHeight:1.65,marginBottom:6}}>{c.purpose}</div>
              <div style={{fontSize:12.5,color:'#888'}}>Duration: {c.duration} · Opt out: {c.opt}</div>
            </div>
          ))}
          <h2 style={{fontFamily:'Syne,sans-serif',fontSize:17,fontWeight:800,marginBottom:10,marginTop:24,color:'#1B4332'}}>Managing cookies</h2>
          <p style={{fontSize:14,color:'#3A4A3A',lineHeight:1.8}}>You can control cookies through your browser settings. Blocking essential cookies will prevent you from signing in. Questions: privacy@plasticbridge.co.uk</p>
        </div>
        <Footer/>
      </div>
    </>
  )
}
