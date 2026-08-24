// pages/admin/reviews.js
// Admin review moderation — approve, reject, flag reviews.
// Gated by NEXT_PUBLIC_ADMIN_KEY entered at unlock screen.
// Admin key passed as x-admin-key header on all API calls.
import Head from 'next/head'
import { useState } from 'react'
import Nav from '../../components/Nav'

export default function AdminReviews() {
  const [unlocked, setUnlocked]         = useState(false)
  const [key, setKey]                   = useState('')
  const [reviews, setReviews]           = useState([])
  const [loading, setLoading]           = useState(false)
  const [actionLoading, setActionLoading] = useState(null)
  const [actionError, setActionError]   = useState('')
  const [statusFilter, setStatusFilter] = useState('pending')

  function tryUnlock() {
    const exp = process.env.NEXT_PUBLIC_ADMIN_KEY
    if (!exp) { alert('NEXT_PUBLIC_ADMIN_KEY is not set.'); return }
    if (key === exp) { setUnlocked(true); fetchReviews('pending') }  // was: fetch('pending') — bug fixed
    else alert('Incorrect admin key.')
  }

  async function fetchReviews(s) {
    setStatusFilter(s); setLoading(true); setActionError('')
    try {
      const res = await fetch(`/api/admin/reviews?status=${s}`, {
        headers: { 'x-admin-key': key }
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || 'Failed to load reviews')
      setReviews(d.reviews || [])
    } catch(e) { setActionError(e.message) }
    setLoading(false)
  }

  async function moderate(id, action) {
    setActionLoading(id); setActionError('')
    try {
      const res = await fetch('/api/reviews', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': key   // was missing — caused 401 on all moderation actions
        },
        body: JSON.stringify({ reviewId:id, status:action })
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || `Moderation failed`)
      }
      // Remove from current list (status changed)
      setReviews(prev => prev.filter(r => r.id !== id))
    } catch(e) {
      setActionError(`${action} failed: ${e.message}`)
    }
    setActionLoading(null)
  }

  const card = { background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'1.1rem 1.25rem', marginBottom:12 }
  const STATUS_COLORS = { pending:'#854F0B', approved:'#27500A', rejected:'#A32D2D', flagged:'#534AB7' }
  const STATUS_BG = { pending:'#FAEEDA', approved:'#EAF3DE', rejected:'#FCEBEB', flagged:'#EEEDFE' }

  if (!unlocked) return (
    <>
      <Head><title>Admin — Review Moderation</title></Head>
      <Nav />
      <div style={{ maxWidth:380, margin:'80px auto', padding:'0 20px' }}>
        <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:20, fontWeight:800, marginBottom:8 }}>Admin — Review Moderation</h1>
        <p style={{ fontSize:13, color:'#888', marginBottom:16 }}>Enter the admin key to continue.</p>
        <input type="password" value={key} onChange={e => setKey(e.target.value)} onKeyDown={e => e.key==='Enter'&&tryUnlock()} placeholder="Admin key" style={{ width:'100%', border:'1px solid #D0DEDA', borderRadius:10, padding:'11px 14px', fontSize:14, marginBottom:10, outline:'none' }} autoFocus />
        <button onClick={tryUnlock} style={{ width:'100%', background:'#1B4332', color:'#fff', border:'none', borderRadius:10, padding:11, fontSize:14, fontWeight:600, cursor:'pointer' }}>Unlock</button>
      </div>
    </>
  )

  return (
    <>
      <Head><title>Admin — Review Moderation — PlasticBridge</title></Head>
      <div style={{ background:'#F4F7F4', minHeight:'100vh' }}>
        <Nav />
        <div style={{ maxWidth:900, margin:'0 auto', padding:'30px 40px 60px' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20, flexWrap:'wrap', gap:12 }}>
            <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:22, fontWeight:800 }}>Review Moderation</h1>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              {['pending','approved','rejected','flagged'].map(s => (
                <button key={s} onClick={() => fetchReviews(s)} style={{ padding:'7px 14px', borderRadius:9, fontSize:13, fontWeight:statusFilter===s?600:400, background:statusFilter===s?STATUS_BG[s]:'#fff', color:statusFilter===s?STATUS_COLORS[s]:'#888', border:`1px solid ${statusFilter===s?STATUS_COLORS[s]+'44':'#D0DEDA'}`, cursor:'pointer', textTransform:'capitalize' }}>{s}</button>
              ))}
            </div>
          </div>

          {actionError && (
            <div style={{ background:'#FCEBEB', border:'1px solid #F0C4C4', borderRadius:10, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:14, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              {actionError}
              <button onClick={() => setActionError('')} style={{ background:'none', border:'none', color:'#A32D2D', cursor:'pointer', marginLeft:12 }}>✕</button>
            </div>
          )}

          {loading ? (
            <div style={{ textAlign:'center', padding:'3rem', color:'#999' }}>Loading...</div>
          ) : reviews.length === 0 ? (
            <div style={{ ...card, textAlign:'center', color:'#999' }}>No {statusFilter} reviews.</div>
          ) : reviews.map(r => (
            <div key={r.id} style={card}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:14, flexWrap:'wrap' }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4, flexWrap:'wrap' }}>
                    <span style={{ color:'#D4A843', fontSize:16 }}>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</span>
                    <strong style={{ fontSize:14 }}>{r.reviewer_name}</strong>
                    {r.reviewer_company && <span style={{ fontSize:12.5, color:'#888' }}>— {r.reviewer_company}</span>}
                    <span style={{ fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:7, background:STATUS_BG[r.status]||'#F0F2F0', color:STATUS_COLORS[r.status]||'#555' }}>{r.status}</span>
                  </div>
                  <div style={{ fontSize:12, color:'#888', marginBottom:8 }}>
                    Business: <strong>{r.businesses?.name || r.business_id}</strong> · {new Date(r.created_at).toLocaleString()}
                  </div>
                  <div style={{ fontSize:13.5, color:'#3A4A3A', lineHeight:1.6 }}>{r.body}</div>
                  {(r.tags||[]).length > 0 && (
                    <div style={{ display:'flex', gap:5, flexWrap:'wrap', marginTop:8 }}>
                      {r.tags.map(t => <span key={t} style={{ fontSize:11, background:'#F4F7F4', color:'#3A4A3A', padding:'2px 8px', borderRadius:6 }}>{t}</span>)}
                    </div>
                  )}
                </div>
                {statusFilter === 'pending' && (
                  <div style={{ display:'flex', gap:8, flexShrink:0 }}>
                    <button onClick={() => moderate(r.id,'approved')} disabled={actionLoading===r.id} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:8, padding:'8px 16px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:actionLoading===r.id?0.6:1 }}>{actionLoading===r.id?'...':'Approve'}</button>
                    <button onClick={() => moderate(r.id,'flagged')} disabled={actionLoading===r.id} style={{ background:'#fff', color:'#854F0B', border:'1px solid #FAEEDA', borderRadius:8, padding:'8px 16px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:actionLoading===r.id?0.6:1 }}>Flag</button>
                    <button onClick={() => moderate(r.id,'rejected')} disabled={actionLoading===r.id} style={{ background:'#fff', color:'#A32D2D', border:'1px solid #F0C4C4', borderRadius:8, padding:'8px 16px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:actionLoading===r.id?0.6:1 }}>Reject</button>
                  </div>
                )}
                {statusFilter !== 'pending' && (
                  <div style={{ display:'flex', gap:8, flexShrink:0 }}>
                    {r.status !== 'approved' && <button onClick={() => moderate(r.id,'approved')} disabled={actionLoading===r.id} style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:8, padding:'8px 14px', fontSize:13, fontWeight:600, cursor:'pointer' }}>Approve</button>}
                    {r.status !== 'rejected' && <button onClick={() => moderate(r.id,'rejected')} disabled={actionLoading===r.id} style={{ background:'#fff', color:'#A32D2D', border:'1px solid #F0C4C4', borderRadius:8, padding:'8px 14px', fontSize:13, cursor:'pointer' }}>Reject</button>}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
