// pages/admin/listings.js
// Admin listing approvals — approve, reject, suspend, reinstate, archive.
// Admin key passed as x-admin-key header on all API calls.
import Head from 'next/head'
import { useState } from 'react'
import Nav from '../../components/Nav'

const SS = {
  pending_review: { bg:'#FAEEDA', color:'#854F0B', label:'Pending review' },
  approved:       { bg:'#EAF3DE', color:'#27500A', label:'Approved' },
  rejected:       { bg:'#FCEBEB', color:'#A32D2D', label:'Rejected' },
  suspended:      { bg:'#F0F2F0', color:'#555',    label:'Suspended' },
  archived:       { bg:'#F0F2F0', color:'#888',    label:'Archived' },
}
const CATS = { recycler:'Recycler', mould:'Mould Maker', supplier:'Supplier', '3dprint':'3D Print', waste:'Waste Collector', manufacturer:'Manufacturer' }

export default function AdminListings() {
  const [unlocked, setUnlocked]       = useState(false)
  const [key, setKey]                 = useState('')
  const [listings, setListings]       = useState([])
  const [loading, setLoading]         = useState(false)
  const [loadError, setLoadError]     = useState('')
  const [actionLoading, setActionLoading] = useState(null)
  const [actionError, setActionError] = useState('')
  const [statusFilter, setStatusFilter] = useState('pending_review')
  const [rejectReason, setRejectReason] = useState({})

  function tryUnlock() {
    const exp = process.env.NEXT_PUBLIC_ADMIN_KEY
    if (!exp) { alert('NEXT_PUBLIC_ADMIN_KEY is not set.'); return }
    if (key === exp) { setUnlocked(true); fetchListings('pending_review') }
    else alert('Incorrect admin key.')
  }

  async function fetchListings(s) {
    setStatusFilter(s); setLoading(true); setLoadError(''); setActionError('')
    try {
      const res = await fetch(`/api/admin/listings?status=${s}`, {
        headers: { 'x-admin-key': key }
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || 'Failed to load listings')
      setListings(d.businesses || [])
    } catch(e) {
      setLoadError(e.message)  // was silently swallowed before
    }
    setLoading(false)
  }

  async function updateStatus(id, status, reason) {
    setActionLoading(id); setActionError('')
    try {
      const res = await fetch(`/api/admin/listings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type':'application/json', 'x-admin-key': key },
        body: JSON.stringify({ status, rejection_reason:reason||null })
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || 'Action failed')
      setListings(prev => prev.filter(b => b.id !== id))
      setRejectReason(prev => { const n={...prev}; delete n[id]; return n })
    } catch(e) {
      setActionError(`Failed: ${e.message}`)  // was alert() — now consistent banner
    }
    setActionLoading(null)
  }

  const card = { background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'1.1rem 1.25rem', marginBottom:12 }

  if (!unlocked) return (
    <>
      <Head><title>Admin — Listings</title></Head>
      <Nav />
      <div style={{ maxWidth:380, margin:'80px auto', padding:'0 20px' }}>
        <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:20, fontWeight:800, marginBottom:8 }}>Admin — Listing Approvals</h1>
        <p style={{ fontSize:13, color:'#888', marginBottom:16 }}>Enter the admin key to continue.</p>
        <input type="password" value={key} onChange={e => setKey(e.target.value)} onKeyDown={e => e.key==='Enter'&&tryUnlock()} placeholder="Admin key" style={{ width:'100%', border:'1px solid #D0DEDA', borderRadius:10, padding:'11px 14px', fontSize:14, marginBottom:10, outline:'none' }} autoFocus />
        <button onClick={tryUnlock} style={{ width:'100%', background:'#1B4332', color:'#fff', border:'none', borderRadius:10, padding:11, fontSize:14, fontWeight:600, cursor:'pointer' }}>Unlock</button>
      </div>
    </>
  )

  return (
    <>
      <Head><title>Admin — Listing Approvals — PlasticBridge</title></Head>
      <div style={{ background:'#F4F7F4', minHeight:'100vh' }}>
        <Nav />
        <div style={{ maxWidth:1000, margin:'0 auto', padding:'30px 40px 60px' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20, flexWrap:'wrap', gap:12 }}>
            <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:22, fontWeight:800 }}>Listing Approvals</h1>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              {Object.entries(SS).map(([s,st]) => (
                <button key={s} onClick={() => fetchListings(s)} style={{ padding:'7px 14px', borderRadius:9, fontSize:12.5, fontWeight:statusFilter===s?600:400, background:statusFilter===s?st.bg:'#fff', color:statusFilter===s?st.color:'#888', border:`1px solid ${statusFilter===s?st.color+'44':'#D0DEDA'}`, cursor:'pointer' }}>{st.label}</button>
              ))}
            </div>
          </div>

          {(actionError || loadError) && (
            <div style={{ background:'#FCEBEB', border:'1px solid #F0C4C4', borderRadius:10, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:14, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              {actionError || loadError}
              <button onClick={() => { setActionError(''); setLoadError('') }} style={{ background:'none', border:'none', color:'#A32D2D', cursor:'pointer', marginLeft:12 }}>✕</button>
            </div>
          )}

          {loading ? (
            <div style={{ textAlign:'center', padding:'3rem', color:'#999' }}>Loading...</div>
          ) : listings.length === 0 ? (
            <div style={{ ...card, textAlign:'center', color:'#999' }}>No {SS[statusFilter]?.label.toLowerCase()} listings.</div>
          ) : listings.map(biz => {
            const ss = SS[biz.status] || SS.pending_review
            return (
              <div key={biz.id} style={card}>
                <div style={{ display:'flex', justifyContent:'space-between', gap:14, flexWrap:'wrap' }}>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4, flexWrap:'wrap' }}>
                      <span style={{ fontFamily:'Syne,sans-serif', fontSize:15, fontWeight:700 }}>{biz.name}</span>
                      <span style={{ fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:7, background:ss.bg, color:ss.color }}>{ss.label}</span>
                      {biz.featured && <span style={{ fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:7, background:'#FAEEDA', color:'#854F0B' }}>Featured</span>}
                      {biz.verified && <span style={{ fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:7, background:'#EAF3DE', color:'#27500A' }}>Verified</span>}
                    </div>
                    <div style={{ fontSize:12.5, color:'#888', marginBottom:4 }}>{CATS[biz.category]||biz.category} · {biz.location}</div>
                    <div style={{ fontSize:12.5, color:'#888', marginBottom:6 }}>📧 {biz.email}{biz.phone?` · 📞 ${biz.phone}`:''}</div>
                    {biz.description && <div style={{ fontSize:13, color:'#3A4A3A', lineHeight:1.6, marginBottom:8 }}>{biz.description.slice(0,200)}{biz.description.length>200?'...':''}</div>}
                    <div style={{ fontSize:11.5, color:'#AAA' }}>{new Date(biz.created_at).toLocaleString()}</div>
                    {biz.rejection_reason && <div style={{ fontSize:12.5, color:'#A32D2D', marginTop:6 }}>Rejection reason: {biz.rejection_reason}</div>}
                  </div>
                  <div style={{ display:'flex', flexDirection:'column', gap:8, minWidth:150 }}>
                    {statusFilter === 'pending_review' && <>
                      <button onClick={() => updateStatus(biz.id,'approved')} disabled={actionLoading===biz.id} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:8, padding:'8px 14px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:actionLoading===biz.id?0.6:1 }}>✓ Approve</button>
                      <input placeholder="Rejection reason (optional)..." value={rejectReason[biz.id]||''} onChange={e => setRejectReason(p=>({...p,[biz.id]:e.target.value}))} style={{ border:'1px solid #D0DEDA', borderRadius:8, padding:'6px 10px', fontSize:12, outline:'none' }} />
                      <button onClick={() => updateStatus(biz.id,'rejected',rejectReason[biz.id])} disabled={actionLoading===biz.id} style={{ background:'#fff', color:'#A32D2D', border:'1px solid #F0C4C4', borderRadius:8, padding:'8px 14px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:actionLoading===biz.id?0.6:1 }}>✕ Reject</button>
                    </>}
                    {statusFilter === 'approved' && <button onClick={() => updateStatus(biz.id,'suspended')} disabled={actionLoading===biz.id} style={{ background:'#fff', color:'#854F0B', border:'1px solid #FAEEDA', borderRadius:8, padding:'8px 14px', fontSize:13, fontWeight:600, cursor:'pointer' }}>Suspend</button>}
                    {statusFilter === 'suspended' && <>
                      <button onClick={() => updateStatus(biz.id,'approved')} disabled={actionLoading===biz.id} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:8, padding:'8px 14px', fontSize:13, fontWeight:600, cursor:'pointer' }}>Reinstate</button>
                      <button onClick={() => updateStatus(biz.id,'archived')} disabled={actionLoading===biz.id} style={{ background:'#fff', color:'#888', border:'1px solid #D0DEDA', borderRadius:8, padding:'8px 14px', fontSize:13, cursor:'pointer' }}>Archive</button>
                    </>}
                    <a href={`/business/${biz.slug||biz.id}`} target="_blank" rel="noreferrer" style={{ fontSize:12, color:'#185FA5', textAlign:'center' }}>View public →</a>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
