// components/Footer.js
import Link from 'next/link'

const COLS = [
  { title:'Platform', links:[['Directory','/directory'],['Collection Map','/collection-map'],['Opportunities','/opportunities'],['AI Intelligence','/intelligence'],['Project Mapper','/mapper']] },
  { title:'Account', links:[['Sign in','/auth/signin'],['Register','/auth/register'],['Dashboard','/dashboard'],['My Shortlist','/shortlist']] },
  { title:'Company', links:[['About','/about'],['Pricing','/pricing'],['Contact','/contact'],['Privacy Policy','/privacy'],['Terms of Service','/terms'],['Cookie Policy','/cookies']] },
]

export default function Footer() {
  return (
    <footer style={{ background:'#0F2A1C', color:'rgba(255,255,255,.7)', padding:'3rem 40px 2rem', marginTop:'auto' }}>
      <div style={{ maxWidth:1100, margin:'0 auto' }}>
        {/* Fix: was 2fr 1fr 1fr 1fr (4 cols) but only 3 COLS — now correct */}
        <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr', gap:40, marginBottom:'2.5rem' }}>
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
              <div style={{ width:34, height:34, borderRadius:9, background:'linear-gradient(135deg,#1B4332,#2D6A4F)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                <i className="ti ti-leaf" style={{ fontSize:16, color:'#fff' }} />
              </div>
              <span style={{ fontFamily:'Syne,sans-serif', fontSize:17, fontWeight:800, color:'#fff' }}>Plastic<em style={{ fontStyle:'normal', color:'#40916C' }}>Bridge</em></span>
            </div>
            <p style={{ fontSize:13, lineHeight:1.7, maxWidth:260, color:'rgba(255,255,255,.5)' }}>The UK plastic circular economy platform — connecting the full supply chain from waste producers to manufacturers.</p>
            <div style={{ display:'flex', gap:10, marginTop:16 }}>
              {[['ti-mail','/contact'],['ti-brand-linkedin','https://linkedin.com']].map(([icon,href]) => (
                <a key={icon} href={href} target={href.startsWith('http')?'_blank':undefined} rel="noreferrer" style={{ width:32, height:32, borderRadius:8, background:'rgba(255,255,255,.08)', display:'flex', alignItems:'center', justifyContent:'center', color:'rgba(255,255,255,.5)', fontSize:15 }}>
                  <i className={`ti ${icon}`} />
                </a>
              ))}
            </div>
          </div>
          {COLS.map(col => (
            <div key={col.title}>
              <div style={{ fontSize:11, fontWeight:600, letterSpacing:'.1em', textTransform:'uppercase', color:'rgba(255,255,255,.4)', marginBottom:12 }}>{col.title}</div>
              {col.links.map(([label, href]) => (
                <Link key={label} href={href} style={{ display:'block', fontSize:13.5, color:'rgba(255,255,255,.6)', marginBottom:8, transition:'color .15s' }}
                  onMouseEnter={e => e.target.style.color='rgba(255,255,255,.9)'}
                  onMouseLeave={e => e.target.style.color='rgba(255,255,255,.6)'}
                >{label}</Link>
              ))}
            </div>
          ))}
        </div>
        <div style={{ borderTop:'1px solid rgba(255,255,255,.08)', paddingTop:'1.25rem', display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:8 }}>
          <p style={{ fontSize:12, color:'rgba(255,255,255,.3)' }}>© {new Date().getFullYear()} PlasticBridge Ltd. All rights reserved.</p>
          <p style={{ fontSize:12, color:'rgba(255,255,255,.3)' }}>Built for the UK circular plastics economy</p>
        </div>
      </div>
    </footer>
  )
}
