// pages/mapper.js
// AI Project Mapper — breaks a plastic project into supply chain stages
// and matches the best businesses in the directory to each stage.
import { useState } from 'react'
import Link from 'next/link'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
import { CATS } from '../components/BusinessCard'

const EXAMPLES = [
  'Mould for HDPE container + 3D printed prototypes first',
  'Recycled PETG filament source + 3D printing service',
  'Small batch ABS mould + recycled material supplier Midlands'
]
const MAX_REQUIREMENT = 2000

export default function Mapper() {
  const [requirement, setRequirement] = useState('')
  const [plan, setPlan]               = useState(null)
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState('')
  const [warning, setWarning]         = useState('')

  async function run(text) {
    const t = (text || requirement).trim()
    if (!t) return
    if (t.length > MAX_REQUIREMENT) {
      setError(`Requirement must be ${MAX_REQUIREMENT.toLocaleString()} characters or fewer.`)
      return
    }
    setLoading(true); setError(''); setWarning(''); setPlan(null)
    try {
      const res = await fetch('/api/mapper', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({ requirement: t })
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Mapping failed. Please try again.')
      } else {
        setPlan(data.plan)
        if (data.warning) setWarning(data.warning)
        // Graceful: plan with no stages still renders with summary
      }
    } catch(e) {
      setError('Network error. Please check your connection and try again.')
    }
    setLoading(false)
  }

  function useExample(ex) {
    setRequirement(ex)
    run(ex)
  }

  return (
    <>
      <SEO title="Project Mapper" description="AI maps your plastic project across mould makers, 3D printers, and material suppliers." canonical="/mapper" />
      <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh', background:'#F4F7F4' }}>
        <Nav />
        <div style={{ background:'linear-gradient(135deg,#1B4332,#2D6A4F)', padding:'2.5rem 40px', color:'#fff' }}>
          <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:28, fontWeight:800, marginBottom:6 }}>From idea to finished part</h1>
          <p style={{ fontSize:14, color:'rgba(255,255,255,.7)', maxWidth:660 }}>Describe what you're trying to make. The AI maps your project across the supply chain — showing which businesses fit each stage and why.</p>
        </div>

        <div style={{ maxWidth:1000, margin:'0 auto', padding:'24px 40px 60px', width:'100%' }}>
          {/* Input */}
          <div style={{ background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'1.25rem', marginBottom:20 }}>
            <label style={{ fontSize:12.5, fontWeight:600, color:'#555', display:'block', marginBottom:8 }}>Describe your project</label>
            <div style={{ display:'flex', gap:10 }}>
              <div style={{ flex:1 }}>
                <textarea
                  value={requirement}
                  onChange={e => setRequirement(e.target.value.slice(0, MAX_REQUIREMENT))}
                  rows={2}
                  maxLength={MAX_REQUIREMENT}
                  placeholder="e.g. I need an injection mould for a 500ml HDPE bottle, plus 3D printed prototypes in recycled PETG before committing to the tool..."
                  style={{ width:'100%', border:'1px solid #D0DEDA', borderRadius:10, padding:'12px 16px', fontSize:14, resize:'vertical', outline:'none' }}
                />
                <div style={{ display:'flex', justifyContent:'flex-end', marginTop:3 }}>
                  <span style={{ fontSize:11, color:requirement.length > MAX_REQUIREMENT * 0.9 ? '#D4A843' : '#AAA' }}>{requirement.length}/{MAX_REQUIREMENT.toLocaleString()}</span>
                </div>
              </div>
              <button onClick={() => run()} disabled={loading || !requirement.trim()} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:10, padding:'0 24px', fontSize:13.5, fontWeight:600, cursor:'pointer', display:'flex', alignItems:'center', gap:8, whiteSpace:'nowrap', opacity:(loading || !requirement.trim())?0.6:1, alignSelf:'flex-start', height:50 }}>
                <i className={loading?'ti ti-loader-2':'ti ti-route'} style={loading?{animation:'spin 1s linear infinite'}:{}} />
                {loading ? 'Mapping...' : 'Map my project'}
              </button>
            </div>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:10 }}>
              <span style={{ fontSize:12, color:'#888', alignSelf:'center' }}>Try:</span>
              {EXAMPLES.map(ex => (
                <button key={ex} onClick={() => useExample(ex)} style={{ fontSize:12, padding:'6px 14px', borderRadius:100, border:'1.5px solid #D0DEDA', background:'#F4F7F4', color:'#3A4A3A', cursor:'pointer' }}>{ex}</button>
              ))}
            </div>
          </div>

          {/* Error */}
          {error && (
            <div style={{ background:'#FCEBEB', border:'1px solid #F0C4C4', borderRadius:12, padding:'12px 16px', color:'#A32D2D', marginBottom:16, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              {error}
              <button onClick={() => setError('')} style={{ background:'none', border:'none', color:'#A32D2D', cursor:'pointer', marginLeft:12 }}>✕</button>
            </div>
          )}

          {/* Warning */}
          {warning && (
            <div style={{ background:'#FAEEDA', border:'1px solid #E8D09A', borderRadius:12, padding:'12px 16px', color:'#854F0B', marginBottom:16, fontSize:13 }}>
              {warning}
            </div>
          )}

          {/* Placeholder */}
          {!plan && !loading && !error && (
            <div style={{ textAlign:'center', padding:'2.5rem', color:'#999', background:'#fff', border:'1px solid #E2EAE2', borderRadius:14 }}>
              <i className="ti ti-route" style={{ fontSize:32, display:'block', marginBottom:10, color:'#C0CCC0' }} />
              Describe your project above and the AI will map each stage to the right businesses in the directory.
            </div>
          )}

          {/* Results */}
          {plan && (
            <>
              {plan.summary && (
                <div style={{ background:'#fff', border:'1px solid #D0DEDA', borderRadius:14, padding:'1.1rem 1.25rem', marginBottom:20 }}>
                  <p style={{ fontSize:14, color:'#3A4A3A', lineHeight:1.7 }}>{plan.summary}</p>
                </div>
              )}

              {(plan.stages||[]).length === 0 ? (
                <div style={{ textAlign:'center', padding:'2rem', color:'#999', background:'#fff', border:'1px solid #E2EAE2', borderRadius:14 }}>
                  <i className="ti ti-search-off" style={{ fontSize:28, display:'block', marginBottom:8, color:'#C0CCC0' }} />
                  No matching businesses found for this project. Try browsing the <Link href="/directory" style={{ color:'#1B4332' }}>directory directly</Link>.
                </div>
              ) : (
                <div style={{ display:'flex', gap:14, overflowX:'auto', paddingBottom:10 }}>
                  {(plan.stages||[]).map((stage, i) => {
                    const c = CATS[stage.category] || CATS.manufacturer
                    return (
                      <div key={i} style={{ flex:'0 0 290px', background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'1.1rem' }}>
                        <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:10 }}>
                          <div style={{ width:26, height:26, borderRadius:'50%', background:'#1B4332', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, flexShrink:0 }}>{i+1}</div>
                          <div style={{ fontFamily:'Syne,sans-serif', fontSize:14, fontWeight:700 }}>{stage.title}</div>
                        </div>
                        <span style={{ display:'inline-block', fontSize:10.5, fontWeight:600, letterSpacing:'.05em', textTransform:'uppercase', padding:'2px 8px', borderRadius:6, background:`${c.color}18`, color:c.color, marginBottom:8 }}>{c.label}</span>
                        <div style={{ fontSize:12.5, color:'#666', lineHeight:1.6, marginBottom:10 }}>{stage.description}</div>
                        {(stage.matches||[]).length === 0 ? (
                          <div style={{ fontSize:12, color:'#999', textAlign:'center', padding:'10px 0', background:'#F4F7F4', borderRadius:8 }}>
                            No matching business in directory for this stage yet.
                          </div>
                        ) : (stage.matches||[]).map((m, j) => (
                          <Link key={j} href={`/business/${m.business.slug||m.business.id}`}>
                            <div style={{ background:'#F4F7F4', borderRadius:10, padding:'10px 12px', marginBottom:6, cursor:'pointer' }}>
                              <div style={{ fontSize:13, fontWeight:600 }}>{m.business.name}</div>
                              <div style={{ fontSize:11.5, color:'#888', marginTop:1 }}>
                                <i className="ti ti-map-pin" style={{ fontSize:11 }} /> {m.business.location}
                                {m.business.rating > 0 && <span style={{ marginLeft:6 }}>{m.business.rating.toFixed(1)}★</span>}
                              </div>
                              <div style={{ fontSize:11.5, color:'#3A4A3A', marginTop:5, lineHeight:1.5 }}>{m.reason}</div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
        <Footer />
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </>
  )
}
