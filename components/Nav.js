// components/Nav.js
// Auth-aware navigation with notification bell, shortlist, search, and sign-in/dashboard links.
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import useSession from '../hooks/useSession'
import { signOut } from '../lib/auth'

const LINKS = [
  { href:'/directory',      label:'Directory' },
  { href:'/collection-map', label:'Collection Map' },
  { href:'/opportunities',  label:'Opportunities' },
  { href:'/intelligence',   label:'AI Intelligence' },
  { href:'/mapper',         label:'Project Mapper' },
  { href:'/pricing',        label:'Pricing' },
]

export default function Nav({ onListClick }) {
  const router = useRouter()
  const { session, loading } = useSession()
  const [unread, setUnread]   = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)

  // Fetch unread notification count when signed in
  useEffect(() => {
    if (!session?.access_token) { setUnread(0); return }
    fetch('/api/notifications', { headers:{ Authorization:`Bearer ${session.access_token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setUnread((d.notifications||[]).filter(n => !n.read).length) })
      .catch(() => {})
  }, [session])

  async function handleSignOut() {
    await signOut()
    setUnread(0)
    router.replace('/auth/signin')
  }

  const initials = session?.user?.email?.slice(0,2).toUpperCase() || '?'
  const active = href => router.pathname === href || router.pathname.startsWith(href + '/')

  const iconBtn = (title, href, icon, badge) => (
    <Link href={href} title={title} style={{ position:'relative', width:34, height:34, borderRadius:'50%', background:'#F4F6F4', border:'1px solid #E2EAE2', display:'flex', alignItems:'center', justifyContent:'center', color:'#888', textDecoration:'none' }}>
      <i className={`ti ${icon}`} style={{ fontSize:16 }} />
      {badge > 0 && (
        <span style={{ position:'absolute', top:-4, right:-4, width:17, height:17, borderRadius:'50%', background:'#E24B4A', color:'#fff', fontSize:10, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', border:'2px solid #fff' }}>
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </Link>
  )

  return (
    <nav style={{ position:'sticky', top:0, zIndex:200, display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 40px', height:68, background:'#fff', borderBottom:'1px solid #E8EDE8', boxShadow:'0 2px 24px rgba(0,0,0,.06)' }}>
      {/* Logo */}
      <Link href="/" style={{ display:'flex', alignItems:'center', gap:10, textDecoration:'none' }}>
        <div style={{ width:38, height:38, borderRadius:11, background:'linear-gradient(135deg,#1B4332,#2D6A4F)', display:'flex', alignItems:'center', justifyContent:'center' }}>
          <i className="ti ti-leaf" style={{ fontSize:18, color:'#fff' }} />
        </div>
        <span style={{ fontFamily:'Syne,sans-serif', fontSize:19, fontWeight:800, color:'#1A1A1A' }}>
          Plastic<em style={{ fontStyle:'normal', color:'#1B4332' }}>Bridge</em>
        </span>
      </Link>

      {/* Nav links */}
      <div style={{ display:'flex', gap:2, background:'#F4F6F4', borderRadius:100, padding:4, border:'1px solid #E2E8E2' }}>
        {LINKS.map(l => (
          <Link key={l.href} href={l.href} style={{
            padding:'7px 16px', borderRadius:100, fontSize:13, textDecoration:'none', display:'inline-block', transition:'all .15s',
            color:      active(l.href) ? '#1A1A1A' : '#888',
            background: active(l.href) ? '#fff'    : 'transparent',
            fontWeight: active(l.href) ? 500        : 400,
            boxShadow:  active(l.href) ? '0 1px 6px rgba(0,0,0,.1)' : 'none',
          }}>{l.label}</Link>
        ))}
      </div>

      {/* Right icons */}
      <div style={{ display:'flex', gap:8, alignItems:'center' }}>
        {iconBtn('My Shortlist', '/shortlist', 'ti-heart', 0)}
        {iconBtn('Search', '/search', 'ti-search', 0)}

        {!loading && (
          session ? (
            <>
              {/* Notification bell */}
              {iconBtn('Notifications', '/profile', 'ti-bell', unread)}

              <Link href="/dashboard">
                <button style={{ background:'transparent', border:'1px solid #D0D8D0', color:'#555', borderRadius:100, padding:'8px 16px', fontSize:13, cursor:'pointer', fontFamily:'inherit' }}>
                  Dashboard
                </button>
              </Link>

              {/* Avatar / sign out */}
              <div style={{ position:'relative' }}>
                <div
                  onClick={() => setMenuOpen(o => !o)}
                  title={`Signed in as ${session.user.email}`}
                  style={{ width:34, height:34, borderRadius:'50%', background:'#1B4332', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:700, cursor:'pointer', userSelect:'none' }}
                >
                  {initials}
                </div>
                {menuOpen && (
                  <div style={{ position:'absolute', right:0, top:42, background:'#fff', border:'1px solid #E2EAE2', borderRadius:12, boxShadow:'0 4px 20px rgba(0,0,0,.12)', padding:'6px', minWidth:180, zIndex:300 }}
                    onMouseLeave={() => setMenuOpen(false)}
                  >
                    <div style={{ fontSize:12, color:'#888', padding:'6px 10px 8px', borderBottom:'1px solid #F0F2F0', marginBottom:4 }}>
                      {session.user.email}
                    </div>
                    {[
                      ['/profile',   'ti-user',      'My Profile'],
                      ['/dashboard', 'ti-layout',    'Dashboard'],
                      ['/shortlist', 'ti-heart',     'My Shortlist'],
                    ].map(([href, icon, label]) => (
                      <Link key={href} href={href} onClick={() => setMenuOpen(false)} style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 10px', borderRadius:8, color:'#3A4A3A', fontSize:13.5, textDecoration:'none' }}
                        onMouseEnter={e => e.currentTarget.style.background='#F4F7F4'}
                        onMouseLeave={e => e.currentTarget.style.background='transparent'}
                      >
                        <i className={`ti ${icon}`} style={{ fontSize:15, color:'#888' }} />{label}
                      </Link>
                    ))}
                    <div style={{ borderTop:'1px solid #F0F2F0', marginTop:4, paddingTop:4 }}>
                      <button onClick={handleSignOut} style={{ width:'100%', display:'flex', alignItems:'center', gap:8, padding:'8px 10px', borderRadius:8, color:'#A32D2D', fontSize:13.5, background:'none', border:'none', cursor:'pointer', textAlign:'left' }}
                        onMouseEnter={e => e.currentTarget.style.background='#FCEBEB'}
                        onMouseLeave={e => e.currentTarget.style.background='transparent'}
                      >
                        <i className="ti ti-logout" style={{ fontSize:15 }} />Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/auth/signin">
                <button style={{ background:'transparent', border:'1px solid #D0D8D0', color:'#555', borderRadius:100, padding:'8px 16px', fontSize:13, cursor:'pointer', fontFamily:'inherit' }}>
                  Sign in
                </button>
              </Link>
              {onListClick && (
                <button onClick={onListClick} style={{ background:'linear-gradient(135deg,#1B4332,#2D6A4F)', color:'#fff', border:'none', borderRadius:100, padding:'9px 20px', fontSize:13, fontWeight:500, boxShadow:'0 4px 18px rgba(27,67,50,.38)', cursor:'pointer', fontFamily:'inherit', display:'flex', alignItems:'center', gap:6 }}>
                  <i className="ti ti-building-store" style={{ fontSize:13 }} />List your business
                </button>
              )}
            </>
          )
        )}
      </div>
    </nav>
  )
}
