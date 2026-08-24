import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
const S=[{t:'1. Who we are',b:'PlasticBridge Ltd operates plasticbridge.co.uk. We are the data controller for information collected through this platform.'},{t:'2. What data we collect',b:'Account data: email, name, phone. Business data: company details you provide. Usage data: anonymised page views and search queries. Enquiry data: messages sent between users.'},{t:'3. How we use your data',b:'To operate the platform, match you with relevant businesses, send notifications about enquiries, verify certifications, and improve our AI search. We do not sell your data or use it for advertising.'},{t:'4. Legal basis',b:'Contract performance (to provide services), legitimate interests (platform improvement, fraud prevention), legal obligation (waste transfer regulations), and consent (marketing communications).'},{t:'5. Data sharing',b:'Supabase (database, EU data centres), Anthropic (anonymised search queries only), Resend (email delivery if enabled). We do not share data with any other third parties without your consent.'},{t:'6. Data retention',b:'Data retained while your account is active. Deleted within 30 days of account closure. Waste Transfer Notes retained 2 years as required by UK waste regulations.'},{t:'7. Your rights',b:'Under UK GDPR: access, correct, delete, restrict, port your data, and object to processing. Contact privacy@plasticbridge.co.uk. Response within 30 days.'},{t:'8. Cookies',b:'Essential cookies for sign-in session. Anonymous analytics cookies. See our Cookie Policy for full details.'},{t:'9. Security',b:'TLS encryption in transit, encryption at rest, access controls, regular security reviews.'},{t:'10. Contact',b:'privacy@plasticbridge.co.uk | ICO complaints: ico.org.uk'}]
export default function Privacy(){
  return(
    <>
      <SEO title="Privacy Policy" description="PlasticBridge Privacy Policy." canonical="/privacy"/>
      <div style={{display:'flex',flexDirection:'column',minHeight:'100vh',background:'#F4F7F4'}}>
        <Nav/>
        <div style={{background:'linear-gradient(135deg,#1B4332,#2D6A4F)',padding:'2.5rem 40px',color:'#fff'}}><h1 style={{fontFamily:'Syne,sans-serif',fontSize:28,fontWeight:800,marginBottom:6}}>Privacy Policy</h1><p style={{fontSize:13.5,color:'rgba(255,255,255,.7)'}}>Last updated: 1 July 2026</p></div>
        <div style={{maxWidth:780,margin:'0 auto',padding:'2.5rem 40px 60px',width:'100%'}}>
          {S.map(s=><div key={s.t} style={{marginBottom:28}}><h2 style={{fontFamily:'Syne,sans-serif',fontSize:17,fontWeight:800,marginBottom:10,color:'#1B4332'}}>{s.t}</h2><div style={{fontSize:14,color:'#3A4A3A',lineHeight:1.8}}>{s.b}</div></div>)}
        </div>
        <Footer/>
      </div>
    </>
  )
}
