// pages/collection-map.js
// Plastic collection point finder — filter by material and type.
// Data from /api/collection-points — public, no auth required.
import { useState, useEffect } from 'react'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'

const MATERIALS = ['HDPE','PP','PET bottles','Plastic film','Polystyrene','Commercial bulk']
const VALID_TYPES = ['recycling_centre','retail_dropoff','commercial','specialist']
const TYPE_LABELS = { recycling_centre:'Recycling Centre', retail_dropoff:'Retail Drop-off', commercial:'Commercial Collection', specialist:'Specialist' }
const SS = { active:{ bg:'#EAF3DE', color:'#27500A', label:'Accepting now' }, paused:{ bg:'#FAEEDA', color:'#854F0B', label:'Temporarily paused' }, closed:{ bg:'#F0F2F0', color:'#888', label:'Closed' } }
const TC = { recycling_centre:'#1D9E75', retail_dropoff:'#185FA5', commercial:'#A32D2D', specialist:'#534AB7' }
const TI = { recycling_centre:'recycle', retail_dropoff:'building-store', commercial:'truck', specialist:'flask' }

export default function CollectionMap() {
  const [points, setPoints]     = useState([])
  const [loading, setLoading]   = useState(true)
  const [loadError, setLoadError] = useState('')
  const [material, setMaterial] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    loadPoints()
  }, [material, typeFilter])

  async function loadPoints() {
    setLoading(true); setLoadError('')
    try {
      const params = new URLSearchParams()
      if (material) params.set('material', material)
      if (typeFilter) params.set('type', typeFilter)
      params.set('limit', '100')
      const res = await fetch(`/api/collection-points?${params}`)
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || 'Failed to load collection points')
      }
      const d = await res.json()
      setPoints(d.points || [])
    } catch(e) {
      setLoadError(e.message)
      setPoints([])
    }
    setLoading(false)
  }

  return (
    <>
      <SEO title="Plastic Collection Map" description="Find plastic collection points across the UK." canonical="/collection-map" />
      <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh', background:'#F4F7F4' }}>
        <Nav />
        <div style={{ background:'linear-gradient(135deg,#1B4332,#2D6A4F)', padding:'2rem 40px', color:'#fff' }}>
          <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:28, fontWeight:800, marginBottom:6 }}>Plastic Collection Point Map</h1>
          <p style={{ fontSize:14, color:'rgba(255,255,255,.7)', maxWidth:600 }}>Find consumer drop-off points, commercial collection services, and specialist material collectors across the UK.</p>
        </div>

        {/* Filters */}
        <div style={{ background:'#fff', borderBottom:'1px solid #E2EAE2', padding:'14px 40px', display:'flex', gap:10, flexWrap:'wrap', alignItems:'center' }}>
          <div style={{ fontSize:12.5, fontWeight:600, color:'#888', marginRight:4 }}>Material:</div>
          <button onClick={() => setMaterial('')} style={{ fontSize:12, fontWeight:500, padding:'6px 12px', borderRadius:100, border:`1.5px solid ${!material?'#1B4332':'#D0DEDA'}`, background:!material?'#1B4332':'#fff', color:!material?'#fff':'#3A4A3A', cursor:'pointer' }}>All</button>
          {MATERIALS.map(m => <button key={m} onClick={() => setMaterial(m)} style={{ fontSize:12, fontWeight:500, padding:'6px 12px', borderRadius:100, border:`1.5px solid ${material===m?'#1B4332':'#D0DEDA'}`, background:material===m?'#1B4332':'#fff', color:material===m?'#fff':'#3A4A3A', cursor:'pointer' }}>{m}</button>)}
          <div style={{ borderLeft:'1px solid #E2EAE2', height:20, margin:'0 4px' }} />
          <div style={{ fontSize:12.5, fontWeight:600, color:'#888', marginRight:4 }}>Type:</div>
          <button onClick={() => setTypeFilter('')} style={{ fontSize:12, fontWeight:500, padding:'6px 12px', borderRadius:100, border:`1.5px solid ${!typeFilter?'#2D6A4F':'#D0DEDA'}`, background:!typeFilter?'#2D6A4F':'#fff', color:!typeFilter?'#fff':'#3A4A3A', cursor:'pointer' }}>All</button>
          {VALID_TYPES.map(t => <button key={t} onClick={() => setTypeFilter(t)} style={{ fontSize:12, fontWeight:500, padding:'6px 12px', borderRadius:100, border:`1.5px solid ${typeFilter===t?'#2D6A4F':'#D0DEDA'}`, background:typeFilter===t?'#2D6A4F':'#fff', color:typeFilter===t?'#fff':'#3A4A3A', cursor:'pointer' }}>{TYPE_LABELS[t]}</button>)}
        </div>

        {loadError && (
          <div style={{ background:'#FCEBEB', border:'1px solid #F0C4C4', padding:'12px 40px', color:'#A32D2D', fontSize:13, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            {loadError}
            <button onClick={() => setLoadError('')} style={{ background:'none', border:'none', color:'#A32D2D', cursor:'pointer', marginLeft:12 }}>✕</button>
          </div>
        )}

        <div style={{ display:'grid', gridTemplateColumns:'1.3fr 400px', flex:1 }}>
          {/* Map placeholder */}
          <div style={{ background:'#E8EFE8', display:'flex', alignItems:'center', justifyContent:'center', minHeight:480, position:'relative', borderRight:'1px solid #E2EAE2' }}>
            {selected ? (
              <div style={{ textAlign:'center', color:'#3A4A3A', padding:20 }}>
                <i className={`ti ti-${TI[selected.type]||'map-pin'}`} style={{ fontSize:44, color:TC[selected.type]||'#1B4332', display:'block', marginBottom:12 }} />
                <div style={{ fontFamily:'Syne,sans-serif', fontSize:16, fontWeight:700, marginBottom:4 }}>{selected.name}</div>
                <div style={{ fontSize:13.5, color:'#888', marginBottom:4 }}>{selected.location}</div>
                {selected.postcode && <div style={{ fontSize:12.5, color:'#AAA' }}>{selected.postcode}</div>}
                {selected.operator && <div style={{ fontSize:12.5, color:'#666', marginTop:6 }}>Operated by: {selected.operator}</div>}
              </div>
            ) : (
              <div style={{ textAlign:'center', color:'#5A7A5A', padding:20 }}>
                <i className="ti ti-map-2" style={{ fontSize:44, display:'block', marginBottom:10 }} />
                <div style={{ fontSize:14, fontWeight:500 }}>{loading ? 'Loading...' : `${points.length} collection points found`}</div>
                <div style={{ fontSize:12.5, marginTop:4, color:'#888' }}>Select a point from the list to see details</div>
                <div style={{ fontSize:11.5, marginTop:8, color:'#AAA' }}>Map integration available in a future release</div>
              </div>
            )}
          </div>

          {/* Points list */}
          <div style={{ background:'#fff', maxHeight:'calc(100vh - 260px)', overflowY:'auto', padding:'1.25rem' }}>
            <div style={{ fontSize:14, fontWeight:600, marginBottom:12, color:'#3A4A3A' }}>
              {loading ? 'Loading...' : `${points.length} collection point${points.length !== 1 ? 's' : ''}`}
              {(material || typeFilter) && <span style={{ fontSize:12, color:'#888', fontWeight:400 }}> (filtered)</span>}
            </div>

            {!loading && points.length === 0 && !loadError && (
              <div style={{ textAlign:'center', color:'#999', fontSize:13.5, padding:'2rem 0' }}>
                <i className="ti ti-map-pin-off" style={{ fontSize:28, display:'block', marginBottom:8, color:'#C0CCC0' }} />
                No collection points match your filters.
                <br />
                <button onClick={() => { setMaterial(''); setTypeFilter('') }} style={{ fontSize:12.5, color:'#1B4332', background:'none', border:'none', cursor:'pointer', marginTop:8, fontWeight:600 }}>Clear filters</button>
              </div>
            )}

            {points.map(p => {
              const st = SS[p.status] || SS.active
              return (
                <div key={p.id} onClick={() => setSelected(p)} style={{ border:`1px solid ${selected?.id===p.id?'#9FCCB2':'#E2EAE2'}`, background:selected?.id===p.id?'#F4F7F4':'#fff', borderRadius:12, padding:14, marginBottom:10, cursor:'pointer', transition:'all .15s' }}>
                  <div style={{ display:'flex', gap:10, alignItems:'flex-start', marginBottom:6 }}>
                    <div style={{ width:34, height:34, borderRadius:9, background:TC[p.type]||'#888', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                      <i className={`ti ti-${TI[p.type]||'map-pin'}`} style={{ fontSize:15 }} />
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:13.5, fontWeight:600 }}>{p.name}</div>
                      <div style={{ fontSize:11.5, color:'#888', marginTop:1 }}>{p.location}{p.operator ? ` · ${p.operator}` : ''}</div>
                    </div>
                  </div>
                  <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                    <span style={{ display:'inline-flex', alignItems:'center', gap:4, fontSize:11, fontWeight:600, padding:'2px 8px', borderRadius:6, background:st.bg, color:st.color }}>{st.label}</span>
                    <span style={{ fontSize:11, color:'#888' }}>{TYPE_LABELS[p.type]||p.type}</span>
                  </div>
                  {(p.materials||[]).length > 0 && (
                    <div style={{ display:'flex', flexWrap:'wrap', gap:4, marginTop:8 }}>
                      {p.materials.map(m => <span key={m} style={{ fontSize:10.5, background:'#F0F2F0', color:'#3A4A3A', padding:'2px 8px', borderRadius:6 }}>{m}</span>)}
                    </div>
                  )}
                  {p.opening_hours && (
                    <div style={{ fontSize:12, color:'#1B4332', marginTop:8 }}>
                      <i className="ti ti-clock" style={{ fontSize:12, verticalAlign:-2 }} /> {p.opening_hours}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <Footer />
      </div>
    </>
  )
}
