// pages/admin/claims.js
// Admin screen to review, approve, and reject business ownership claim requests.
// Gated by NEXT_PUBLIC_ADMIN_KEY — replace with proper RBAC before production scale.
import Head from 'next/head'
import { useState } from 'react'
import Nav from '../../components/Nav'

export default function AdminClaims() {
  const [unlocked, setUnlocked] = useState(false)
  const [key, setKey] = useState('')
  const [claims, setClaims] = useState([])
  const [loading, setLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(null)
  const [actionError, setActionError] = useState('')
  const adminKey = typeof window !== 'undefined' ? process.env.NEXT_PUBLIC_ADMIN_KEY || '' : ''

  function tryUnlock() {
    const exp = process.env.NEXT_PUBLIC_ADMIN_KEY
    if (!exp) { alert('NEXT_PUBLIC_ADMIN_KEY is not set in environment variables.'); return }
    if (key === exp) { setUnlocked(true); fetchClaims() }
    else alert('Incorrect admin key.')
  }

  async function fetchClaims() {
    setLoading(true); setActionError('')
    try {
      const res = await fetch('/api/admin/claims?status=pending', {
        headers: { 'x-admin-key': key || adminKey }
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error)
      setClaims(d.claims || [])
    } catch(e) { setActionError(e.message) }
    setLoading(false)
  }

  async function approve(claimId) {
    setActionLoading(claimId); setActionError('')
    try {
      const res = await fetch('/api/claim/approve', {
        method: 'POST',
        headers: { 'Content-Type':'application/json', 'x-admin-key': key || adminKey },
        body: JSON.stringify({ claimId, force:true })
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error)
      alert(d.message)
      fetchClaims()
    } catch(e) { setActionError(`Approval failed: ${e.message}`) }
    setActionLoading(null)
  }

  async function reject(claimId, businessName) {
    const reason = prompt(`Reason for rejecting claim on "${businessName}" (optional):`)
    if (reason === null) return // user cancelled
    setActionLoading(claimId); setActionError('')
    try {
      const res = await fetch('/api/admin/claims-reject', {
        method: 'POST',
        headers: { 'Content-Type':'application/json', 'x-admin-key': key || adminKey },
        body: JSON.stringify({ claimId, reason: reason || undefined })
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error)
      fetchClaims()
    } catch(e) { setActionError(`Rejection failed: ${e.message}`) }
    setActionLoading(null)
  }

  const card = { background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'1.1rem 1.25rem', marginBottom:12 }

  if (!unlocked) return (
    <>
      <Head><title>Admin — Claim Requests</title></Head>
      <Nav />
      <div style={{ maxWidth:380, margin:'80px auto', padding:'0 20px' }}>
        <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:20, fontWeight:800, marginBottom:8 }}>Admin — Claim Requests</h1>
        <p style={{ fontSize:13, color:'#888', marginBottom:16 }}>Enter the admin key to continue.</p>
        <input type="password" value={key} onChange={e => setKey(e.target.value)} onKeyDown={e => e.key==='Enter'&&tryUnlock()} placeholder="Admin key" style={{ width:'100%', border:'1px solid #D0DEDA', borderRadius:10, padding:'11px 14px', fontSize:14, marginBottom:10, outline:'none' }} />
        <button onClick={tryUnlock} style={{ width:'100%', background:'#1B4332', color:'#fff', border:'none', borderRadius:10, padding:11, fontSize:14, fontWeight:600, cursor:'pointer' }}>Unlock</button>
      </div>
    </>
  )

  return (
    <>
      <Head><title>Admin — Claim Requests — PlasticBridge</title></Head>
      <div style={{ background:'#F4F7F4', minHeight:'100vh' }}>
        <Nav />
        <div style={{ maxWidth:800, margin:'0 auto', padding:'30px 40px 60px' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20, flexWrap:'wrap', gap:12 }}>
            <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:22, fontWeight:800 }}>Pending Claim Requests</h1>
            <button onClick={fetchClaims} style={{ background:'#fff', border:'1px solid #D0DEDA', borderRadius:9, padding:'8px 16px', fontSize:13, cursor:'pointer' }}>
              <i className="ti ti-refresh" style={{ fontSize:14, verticalAlign:-2, marginRight:5 }} />Refresh
            </button>
          </div>

          {actionError && (
            <div style={{ background:'#FCEBEB', border:'1px solid #F0C4C4', borderRadius:10, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:14, display:'flex', justifyContent:'space-between' }}>
              {actionError}
              <button onClick={() => setActionError('')} style={{ background:'none', border:'none', color:'#A32D2D', cursor:'pointer' }}>✕</button>
            </div>
          )}

          <div style={{ background:'#FCEBEB', border:'1px solid #F0C4C4', borderRadius:12, padding:'12px 16px', marginBottom:20, fontSize:12.5, color:'#A32D2D' }}>
            ⚠️ This page is gated by a shared secret. Replace with role-based authentication before production scale.
          </div>

          {loading ? (
            <div style={{ textAlign:'center', padding:'3rem', color:'#999' }}>Loading...</div>
          ) : claims.length === 0 ? (
            <div style={{ ...card, textAlign:'center', color:'#999' }}>No pending claim requests.</div>
          ) : claims.map(c => (
            <div key={c.id} style={card}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:14, flexWrap:'wrap' }}>
                <div>
                  <div style={{ fontSize:14.5, fontWeight:600 }}>{c.businesses?.name || 'Unknown business'}</div>
                  <div style={{ fontSize:12.5, color:'#888', marginTop:2 }}>{c.businesses?.location} · {c.businesses?.category}</div>
                  <div style={{ fontSize:12.5, color:'#888', marginTop:6 }}>Listed email: <strong>{c.businesses?.email || 'none'}</strong></div>
                  <div style={{ fontSize:12.5, color:'#888' }}>Requester: <strong>{c.requester_name}</strong> ({c.requester_email}){c.requester_role ? ` — ${c.requester_role}` : ''}</div>
                  {c.requester_email === c.businesses?.email
                    ? <span style={{ display:'inline-flex', alignItems:'center', gap:4, fontSize:11, fontWeight:700, padding:'2px 9px', borderRadius:7, background:'#EAF3DE', color:'#27500A', marginTop:6 }}>
                        <i className="ti ti-circle-check" style={{ fontSize:12 }} />Email matches listing — safe to approve
                      </span>
                    : <span style={{ display:'inline-flex', alignItems:'center', gap:4, fontSize:11, fontWeight:700, padding:'2px 9px', borderRadius:7, background:'#FAEEDA', color:'#854F0B', marginTop:6 }}>
                        <i className="ti ti-alert-circle" style={{ fontSize:12 }} />Email does not match — verify before approving
                      </span>
                  }
                  <div style={{ fontSize:11.5, color:'#AAA', marginTop:6 }}>Submitted {new Date(c.created_at).toLocaleString()}</div>
                </div>
                <div style={{ display:'flex', gap:8, flexShrink:0 }}>
                  <button
                    onClick={() => approve(c.id)}
                    disabled={actionLoading === c.id}
                    style={{ background:'#1B4332', color:'#fff', border:'none', borderRadius:8, padding:'8px 16px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:actionLoading===c.id?0.6:1 }}
                  >
                    {actionLoading === c.id ? '...' : 'Approve'}
                  </button>
                  <button
                    onClick={() => reject(c.id, c.businesses?.name)}
                    disabled={actionLoading === c.id}
                    style={{ background:'#fff', color:'#A32D2D', border:'1px solid #F0C4C4', borderRadius:8, padding:'8px 16px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:actionLoading===c.id?0.6:1 }}
                  >
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
