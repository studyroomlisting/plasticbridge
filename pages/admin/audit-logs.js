// pages/admin/audit-logs.js
// Admin audit log viewer — shows all admin actions with details.
// Admin key passed as x-admin-key header.
import Head from 'next/head'
import { useState } from 'react'
import Nav from '../../components/Nav'

// Must match action strings written by API routes
const AC = {
  // Claims
  'claim.submitted':     { bg:'#E6F1FB', color:'#185FA5' },
  'claim.auto_approved': { bg:'#EAF3DE', color:'#27500A' },
  'claim.admin_approved':{ bg:'#EAF3DE', color:'#27500A' },
  'claim.rejected':      { bg:'#FCEBEB', color:'#A32D2D' },
  // Reviews
  'review.submitted':    { bg:'#F0F2F0', color:'#555' },
  'review.approved':     { bg:'#EAF3DE', color:'#27500A' },
  'review.rejected':     { bg:'#FCEBEB', color:'#A32D2D' },
  'review.flagged':      { bg:'#FAEEDA', color:'#854F0B' },
  // Listings
  'listing.approved':    { bg:'#EAF3DE', color:'#27500A' },
  'listing.rejected':    { bg:'#FCEBEB', color:'#A32D2D' },
  'listing.suspended':   { bg:'#FAEEDA', color:'#854F0B' },
  'listing.archived':    { bg:'#F0F2F0', color:'#888' },
}

const ACTION_FILTERS = [
  { label:'All', value:'' },
  { label:'Claims', value:'claim' },
  { label:'Reviews', value:'review' },
  { label:'Listings', value:'listing' },
]

export default function AdminAuditLogs() {
  const [unlocked, setUnlocked]   = useState(false)
  const [key, setKey]             = useState('')
  const [logs, setLogs]           = useState([])
  const [loading, setLoading]     = useState(false)
  const [loadError, setLoadError] = useState('')
  const [filter, setFilter]       = useState('')

  function tryUnlock() {
    const exp = process.env.NEXT_PUBLIC_ADMIN_KEY
    if (!exp) { alert('NEXT_PUBLIC_ADMIN_KEY is not set.'); return }
    if (key === exp) { setUnlocked(true); fetchLogs('') }
    else alert('Incorrect admin key.')
  }

  async function fetchLogs(actionPrefix) {
    setFilter(actionPrefix); setLoading(true); setLoadError('')
    try {
      const params = new URLSearchParams({ limit:'100' })
      if (actionPrefix) params.set('actionPrefix', actionPrefix)
      const res = await fetch(`/api/audit-logs?${params}`, {
        headers: { 'x-admin-key': key }
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || 'Failed to load audit logs')
      // Client-side filter by action prefix when server doesn't support it
      const all = d.logs || []
      setLogs(actionPrefix ? all.filter(l => l.action?.startsWith(actionPrefix)) : all)
    } catch(e) {
      setLoadError(e.message)  // was silently swallowed before
    }
    setLoading(false)
  }

  if (!unlocked) return (
    <>
      <Head><title>Admin — Audit Log</title></Head>
      <Nav />
      <div style={{ maxWidth:380, margin:'80px auto', padding:'0 20px' }}>
        <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:20, fontWeight:800, marginBottom:8 }}>Admin — Audit Log</h1>
        <p style={{ fontSize:13, color:'#888', marginBottom:16 }}>Enter the admin key to continue.</p>
        <input type="password" value={key} onChange={e => setKey(e.target.value)} onKeyDown={e => e.key==='Enter'&&tryUnlock()} placeholder="Admin key" style={{ width:'100%', border:'1px solid #D0DEDA', borderRadius:10, padding:'11px 14px', fontSize:14, marginBottom:10, outline:'none' }} autoFocus />
        <button onClick={tryUnlock} style={{ width:'100%', background:'#1B4332', color:'#fff', border:'none', borderRadius:10, padding:11, fontSize:14, fontWeight:600, cursor:'pointer' }}>Unlock</button>
      </div>
    </>
  )

  return (
    <>
      <Head><title>Admin — Audit Log — PlasticBridge</title></Head>
      <div style={{ background:'#F4F7F4', minHeight:'100vh' }}>
        <Nav />
        <div style={{ maxWidth:1100, margin:'0 auto', padding:'30px 40px 60px' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20, flexWrap:'wrap', gap:12 }}>
            <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:22, fontWeight:800 }}>Audit Log</h1>
            <div style={{ display:'flex', gap:8, alignItems:'center' }}>
              <div style={{ display:'flex', gap:4 }}>
                {ACTION_FILTERS.map(f => (
                  <button key={f.value} onClick={() => fetchLogs(f.value)} style={{ padding:'6px 14px', borderRadius:8, fontSize:12.5, fontWeight:filter===f.value?600:400, background:filter===f.value?'#1B4332':'#fff', color:filter===f.value?'#fff':'#888', border:`1px solid ${filter===f.value?'#1B4332':'#D0DEDA'}`, cursor:'pointer' }}>{f.label}</button>
                ))}
              </div>
              <button onClick={() => fetchLogs(filter)} style={{ background:'#fff', border:'1px solid #D0DEDA', borderRadius:9, padding:'7px 14px', fontSize:13, cursor:'pointer' }}>
                <i className="ti ti-refresh" style={{ fontSize:14, verticalAlign:-2 }} />
              </button>
            </div>
          </div>

          {loadError && (
            <div style={{ background:'#FCEBEB', border:'1px solid #F0C4C4', borderRadius:10, padding:'10px 14px', color:'#A32D2D', fontSize:13, marginBottom:14, display:'flex', justifyContent:'space-between' }}>
              {loadError}
              <button onClick={() => setLoadError('')} style={{ background:'none', border:'none', color:'#A32D2D', cursor:'pointer' }}>✕</button>
            </div>
          )}

          <div style={{ fontSize:12.5, color:'#888', marginBottom:12 }}>
            Showing last {logs.length} entries {filter ? `(${filter}.*)` : '(all actions)'}
          </div>

          {loading ? (
            <div style={{ textAlign:'center', padding:'3rem', color:'#999' }}>Loading...</div>
          ) : logs.length === 0 ? (
            <div style={{ background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, padding:'2rem', textAlign:'center', color:'#999' }}>
              No audit log entries found.
            </div>
          ) : (
            <div style={{ background:'#fff', border:'1px solid #E2EAE2', borderRadius:14, overflow:'hidden' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
                <thead>
                  <tr style={{ borderBottom:'1px solid #E2EAE2', background:'#F4F7F4' }}>
                    {['Action','Target','Actor','Date / Time','Details'].map(h => (
                      <th key={h} style={{ padding:'10px 14px', textAlign:'left', fontSize:11.5, fontWeight:600, color:'#888', letterSpacing:'.06em', textTransform:'uppercase' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => {
                    const ac = AC[log.action] || { bg:'#F0F2F0', color:'#555' }
                    return (
                      <tr key={log.id} style={{ borderBottom:'1px solid #F0F2F0' }}>
                        <td style={{ padding:'10px 14px' }}>
                          <span style={{ fontSize:11, fontWeight:700, padding:'2px 9px', borderRadius:7, background:ac.bg, color:ac.color, whiteSpace:'nowrap' }}>{log.action}</span>
                        </td>
                        <td style={{ padding:'10px 14px', color:'#3A4A3A' }}>
                          <div style={{ fontSize:12.5 }}>{log.target_type}</div>
                          <div style={{ fontSize:11, color:'#AAA', fontFamily:'monospace' }}>{log.target_id?.slice(0,8)}...</div>
                        </td>
                        <td style={{ padding:'10px 14px', color:'#888', fontSize:12.5 }}>{log.actor_email || '—'}</td>
                        <td style={{ padding:'10px 14px', color:'#888', fontSize:12, whiteSpace:'nowrap' }}>{new Date(log.created_at).toLocaleString()}</td>
                        <td style={{ padding:'10px 14px' }}>
                          {log.details && (
                            <details style={{ cursor:'pointer' }}>
                              <summary style={{ fontSize:12, color:'#185FA5' }}>View</summary>
                              <pre style={{ fontSize:11, background:'#F4F7F4', padding:8, borderRadius:6, marginTop:4, overflow:'auto', maxWidth:280 }}>
                                {JSON.stringify(log.details, null, 2)}
                              </pre>
                            </details>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
