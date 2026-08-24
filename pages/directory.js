// pages/directory.js
// Directory browse + AI search.
// Filter logic:
//   - category, region, verified: sent to API (server-side, DB-level)
//   - tags/materials: client-side filter on returned results (documented limitation)
//   - sort: client-side sort on returned results
// Pagination: not implemented — returns up to 48 results (frozen scope)
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/router'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
import BusinessCard from '../components/BusinessCard'
import ListingModal from '../components/ListingModal'
import useSessionId from '../hooks/useSessionId'
import { VALID_CATEGORIES, CATEGORY_LABELS } from '../lib/validate'

const REGIONS = ['London','Midlands','North West','Yorkshire','Scotland','South West','North East','Wales']
const MATERIALS = ['HDPE','PP','PET','LDPE','ABS','rPLA','rPETG','Injection','Zero landfill','Next-day delivery']

export default function Directory() {
  const router = useRouter()
  const sessionId = useSessionId()
  const [allBusinesses, setAllBusinesses] = useState([])  // raw from API
  const [displayed, setDisplayed] = useState([])           // after client-side filters
  const [loading, setLoading] = useState(true)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiResponse, setAiResponse] = useState('')
  const [isAi, setIsAi] = useState(false)
  const [showListing, setShowListing] = useState(false)
  const [shortlisted, setShortlisted] = useState(new Set())
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [region, setRegion] = useState('')
  const [activeTags, setActiveTags] = useState([])
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [sort, setSort] = useState('rating')
  const routerReady = useRef(false)

  // Initial load — read URL params, then fetch
  useEffect(() => {
    if (!router.isReady || routerReady.current) return
    routerReady.current = true
    const { category:c, q } = router.query
    const initCat = (c && c !== 'all' && VALID_CATEGORIES.includes(c)) ? c : 'all'
    if (initCat !== 'all') setCategory(initCat)
    if (q && String(q).trim()) {
      const cleanQ = String(q).trim().slice(0, 500)
      setSearch(cleanQ)
      runAiSearch(cleanQ)
    } else {
      fetchBusinesses(initCat === 'all' ? '' : initCat, region, verifiedOnly)
    }
  }, [router.isReady])

  // Re-fetch when server-side filters change (after initial load)
  useEffect(() => {
    if (!routerReady.current || isAi) return
    fetchBusinesses(category === 'all' ? '' : category, region, verifiedOnly)
  }, [category, region, verifiedOnly])

  // Re-apply client-side filters when sort or tags change (no new fetch needed)
  useEffect(() => {
    applyClientFilters(allBusinesses)
  }, [sort, activeTags, allBusinesses])

  function applyClientFilters(list) {
    let filtered = [...(list||[])]
    // Tag filter: client-side on returned results
    if (activeTags.length) {
      filtered = filtered.filter(b => activeTags.some(t => (b.tags||[]).map(x=>x.toLowerCase()).includes(t.toLowerCase())))
    }
    // Sort
    if (sort === 'rating') filtered.sort((a,b) => (b.rating||0) - (a.rating||0))
    if (sort === 'name') filtered.sort((a,b) => a.name.localeCompare(b.name))
    if (sort === 'reviews') filtered.sort((a,b) => (b.review_count||0) - (a.review_count||0))
    setDisplayed(filtered)
  }

  async function fetchBusinesses(cat, reg, verified) {
    setLoading(true); setIsAi(false); setAiResponse(''); setAiError('')
    const params = new URLSearchParams()
    if (cat) params.set('category', cat)
    if (reg) params.set('region', reg)
    if (verified) params.set('verified', 'true')
    params.set('limit', '48')
    try {
      const res = await fetch(`/api/businesses?${params}`)
      if (!res.ok) { const d = await res.json(); throw new Error(d.error||'Failed to load directory') }
      const data = await res.json()
      setAllBusinesses(data.businesses || [])
      // applyClientFilters called via useEffect on allBusinesses change
    } catch(e) {
      console.error('Directory fetch error:', e.message)
      setAllBusinesses([])
    }
    setLoading(false)
  }

  async function runAiSearch(q) {
    const query = (q || search || '').trim()
    if (!query) { fetchBusinesses(category==='all'?'':category, region, verifiedOnly); return }
    if (query.length > 500) { setAiError('Search query is too long. Please use fewer than 500 characters.'); return }
    setAiLoading(true); setIsAi(true); setAiError(''); setAiResponse('')
    setAllBusinesses([]); setDisplayed([])
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({ query, sessionId: sessionId || undefined })
      })
      const data = await res.json()
      if (res.status === 429) {
        setAiError('Too many searches. Please wait a moment before trying again.')
        setIsAi(false)
      } else if (res.status === 400) {
        setAiError(data.error || 'Invalid search query.')
        setIsAi(false)
      } else {
        setAiResponse(data.aiResponse || '')
        setAllBusinesses(data.businesses || [])
        if (data.aiUnavailable) setAiError('AI search is temporarily unavailable — showing all businesses instead.')
      }
    } catch(e) {
      // Network error
      setAiError('Search is temporarily unavailable. Please check your connection and try again.')
      setIsAi(false)
      // Fall back to standard browse
      fetchBusinesses(category==='all'?'':category, region, verifiedOnly)
    }
    setAiLoading(false)
  }

  function reset() {
    setSearch(''); setCategory('all'); setRegion(''); setActiveTags([])
    setVerifiedOnly(false); setIsAi(false); setAiResponse(''); setAiError('')
    routerReady.current = true // prevent double-fetch
    fetchBusinesses('', '', false)
  }

  function toggleTag(t) { setActiveTags(prev => prev.includes(t) ? prev.filter(x=>x!==t) : [...prev,t]) }

  async function toggleShortlist(bizId) {
    if (!sessionId) return
    const next = new Set(shortlisted)
    if (next.has(bizId)) {
      next.delete(bizId)
      fetch('/api/shortlists', { method:'DELETE', headers:{'Content-Type':'application/json','x-session-id':sessionId}, body:JSON.stringify({ businessId:bizId }) }).catch(() => {})
    } else {
      next.add(bizId)
      fetch('/api/shortlists', { method:'POST', headers:{'Content-Type':'application/json','x-session-id':sessionId}, body:JSON.stringify({ businessId:bizId }) }).catch(() => {})
    }
    setShortlisted(next)
  }

  const card = { background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'1.1rem', marginBottom:14 }
  const ft = { fontSize:12, fontWeight:600, letterSpacing:'.08em', textTransform:'uppercase', color:'#888', marginBottom:'.85rem' }

  return (
    <>
      <SEO title="Directory" description="Search 1,200+ UK plastic industry businesses including recyclers, mould makers, material suppliers, 3D printing, waste collectors and manufacturers." canonical="/directory" />
      <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh', background:'#F4F7F4' }}>
        <Nav onListClick={() => setShowListing(true)} />

        <div style={{ background:'linear-gradient(135deg,#1B4332,#2D6A4F)', padding:'2rem 40px', color:'#fff' }}>
          <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:28, fontWeight:800, marginBottom:6 }}>UK Plastic Industry Directory</h1>
          <p style={{ fontSize:13.5, color:'rgba(255,255,255,.7)', marginBottom:'1rem' }}>AI-powered search across 6 categories</p>
          <div style={{ display:'flex', gap:10, maxWidth:700 }}>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && runAiSearch()}
              placeholder="Search by name, material, location, or describe what you need…"
              style={{ flex:1, border:'none', borderRadius:12, padding:'13px 18px', fontSize:14, outline:'none' }}
              maxLength={500}
            />
            <button
              onClick={() => runAiSearch()}
              disabled={aiLoading}
              style={{ background:'#D4A843', color:'#1A1A1A', border:'none', borderRadius:12, padding:'13px 22px', fontSize:14, fontWeight:600, cursor:'pointer', opacity:aiLoading?0.7:1, display:'flex', alignItems:'center', gap:6, whiteSpace:'nowrap' }}
            >
              <i className={aiLoading?'ti ti-loader-2':'ti ti-sparkles'} style={aiLoading?{animation:'spin 1s linear infinite'}:{}} />
              {aiLoading ? 'Searching...' : 'AI Search'}
            </button>
          </div>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'220px 1fr', gap:24, maxWidth:1280, margin:'0 auto', padding:'24px 40px 60px', width:'100%' }}>
          {/* Filters sidebar */}
          <div>
            <div style={card}>
              <div style={ft}>Category</div>
              {['all', ...VALID_CATEGORIES].map(c => (
                <label key={c} style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 0', fontSize:13.5, color:category===c?'#1B4332':'#3A4A3A', fontWeight:category===c?600:400, cursor:'pointer' }}>
                  <input type="radio" name="cat" checked={category===c} onChange={() => setCategory(c)} style={{ accentColor:'#1B4332' }} />
                  {c==='all' ? 'All businesses' : CATEGORY_LABELS[c]}
                </label>
              ))}
            </div>
            <div style={card}>
              <div style={ft}>Region</div>
              {REGIONS.map(r => (
                <label key={r} style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 0', fontSize:13.5, cursor:'pointer' }}>
                  <input type="checkbox" checked={region===r} onChange={() => setRegion(region===r?'':r)} style={{ accentColor:'#1B4332' }} />{r}
                </label>
              ))}
            </div>
            <div style={card}>
              <div style={ft}>Material / Specialisation</div>
              <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                {MATERIALS.map(t => (
                  <button key={t} onClick={() => toggleTag(t)} style={{ fontSize:12, padding:'5px 12px', borderRadius:100, border:`1px solid ${activeTags.includes(t)?'#1B4332':'#D0DEDA'}`, background:activeTags.includes(t)?'#1B4332':'#fff', color:activeTags.includes(t)?'#fff':'#3A4A3A', cursor:'pointer' }}>{t}</button>
                ))}
              </div>
              {activeTags.length > 0 && <div style={{ fontSize:11.5, color:'#888', marginTop:8 }}>Filtering {displayed.length} of {allBusinesses.length} results by material</div>}
            </div>
            <div style={card}>
              <div style={ft}>Status</div>
              <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:13.5, cursor:'pointer' }}>
                <input type="checkbox" checked={verifiedOnly} onChange={e => setVerifiedOnly(e.target.checked)} style={{ accentColor:'#1B4332' }} />✅ Verified only
              </label>
            </div>
            <button onClick={reset} style={{ width:'100%', background:'#fff', border:'1px solid #D0DEDA', borderRadius:100, padding:9, fontSize:13, color:'#888', cursor:'pointer' }}>Clear all filters</button>
          </div>

          {/* Results */}
          <div>
            {/* AI error banner */}
            {aiError && (
              <div style={{ background:'#FCEBEB', border:'1px solid #F0C4C4', borderRadius:12, padding:'12px 16px', marginBottom:14, display:'flex', justifyContent:'space-between', alignItems:'center', gap:10 }}>
                <span style={{ fontSize:13.5, color:'#A32D2D' }}>{aiError}</span>
                <button onClick={() => setAiError('')} style={{ background:'none', border:'none', color:'#A32D2D', cursor:'pointer', fontSize:15, flexShrink:0 }}>✕</button>
              </div>
            )}

            {/* AI response */}
            {aiResponse && (
              <div style={{ background:'#fff', border:'1px solid #D0DEDA', borderRadius:14, padding:'14px 18px', marginBottom:14 }}>
                <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:6 }}>
                  <i className="ti ti-sparkles" style={{ fontSize:14, color:'#2D6A4F' }} />
                  <span style={{ fontSize:11.5, fontWeight:600, color:'#2D6A4F', letterSpacing:'.06em', textTransform:'uppercase' }}>AI Search</span>
                </div>
                <p style={{ fontSize:14, color:'#3A4A3A', lineHeight:1.7 }}>{aiResponse}</p>
                <button onClick={reset} style={{ marginTop:8, fontSize:12, color:'#888', background:'none', border:'none', cursor:'pointer' }}>✕ Clear search — show all</button>
              </div>
            )}

            {/* Results header */}
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1rem', flexWrap:'wrap', gap:10 }}>
              <div style={{ fontSize:14, color:'#3A4A3A' }}>
                <strong>{displayed.length}</strong> {isAi ? 'businesses matched' : 'businesses found'}
                {activeTags.length > 0 && <span style={{ fontSize:12, color:'#888', marginLeft:8 }}>(filtered by material)</span>}
              </div>
              <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                <select value={sort} onChange={e => setSort(e.target.value)} style={{ fontSize:13, border:'1px solid #D0DEDA', borderRadius:8, padding:'6px 10px', cursor:'pointer' }}>
                  <option value="rating">Highest rated</option>
                  <option value="reviews">Most reviewed</option>
                  <option value="name">Name A–Z</option>
                </select>
                <button onClick={() => setShowListing(true)} style={{ background:'#fff', border:'1px solid #1B4332', color:'#1B4332', borderRadius:100, padding:'7px 16px', fontSize:13, fontWeight:600, cursor:'pointer' }}>+ Add yours free</button>
              </div>
            </div>

            {/* Results grid */}
            {loading || aiLoading ? (
              <div style={{ textAlign:'center', padding:'3rem', color:'#999' }}>
                <i className="ti ti-loader-2" style={{ fontSize:28, display:'block', marginBottom:10, animation:'spin 1s linear infinite' }} />
                {aiLoading ? 'AI is searching the directory…' : 'Loading…'}
              </div>
            ) : displayed.length === 0 ? (
              <div style={{ textAlign:'center', padding:'3rem', color:'#999', background:'#fff', border:'1px solid #E2EAE2', borderRadius:14 }}>
                <i className="ti ti-search-off" style={{ fontSize:36, display:'block', marginBottom:12, color:'#C0CCC0' }} />
                <div style={{ fontSize:15, fontWeight:600, marginBottom:6 }}>No businesses found</div>
                <div style={{ fontSize:13.5, marginBottom:16 }}>
                  {isAi ? 'Try different keywords or browse by category.' : 'Try adjusting your filters.'}
                </div>
                <button onClick={reset} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:9, padding:'9px 20px', fontSize:13.5, fontWeight:600, cursor:'pointer' }}>Clear filters</button>
              </div>
            ) : (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))', gap:14 }}>
                {displayed.map(b => (
                  <BusinessCard key={b.id} business={b} onShortlist={toggleShortlist} isShortlisted={shortlisted.has(b.id)} />
                ))}
              </div>
            )}
          </div>
        </div>
        <Footer />
      </div>
      {showListing && <ListingModal onClose={() => setShowListing(false)} />}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </>
  )
}
