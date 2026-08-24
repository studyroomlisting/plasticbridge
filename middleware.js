// middleware.js
// Next.js Edge Middleware — runs before every request.
// Protects /dashboard, /profile, /shortlist from unauthenticated access.
// NOTE: /admin/* pages use their own key-based unlock — NOT protected by this middleware
// (admin pages are client-gated, not Supabase-auth-gated).
//
// Supabase v2 stores the session in a cookie named:
//   sb-<project-ref>-auth-token (base64 encoded JSON)
// We check for ANY cookie starting with "sb-" and ending with "-auth-token".
// Note: middleware cannot verify JWT — it only checks cookie presence.
// Real auth verification happens in each API route via supabase.auth.getUser(token).

import { NextResponse } from 'next/server'

// Only user-auth protected routes — NOT /admin (admin uses its own key gate)
const PROTECTED = ['/dashboard', '/profile', '/shortlist']

export function middleware(request) {
  const { pathname } = request.nextUrl

  const isProtected = PROTECTED.some(r => pathname === r || pathname.startsWith(r + '/'))

  if (isProtected) {
    const cookies = request.cookies.getAll()
    const hasAuthCookie = cookies.some(c =>
      (c.name.startsWith('sb-') && c.name.endsWith('-auth-token')) ||
      c.name === 'sb-access-token' ||
      c.name === 'supabase-auth-token'
    )

    if (!hasAuthCookie) {
      const signInUrl = new URL('/auth/signin', request.url)
      signInUrl.searchParams.set('redirect', pathname)
      return NextResponse.redirect(signInUrl)
    }
  }

  // Security headers on every response
  const response = NextResponse.next()
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  return response
}

export const config = {
  matcher: [
    '/dashboard',
    '/dashboard/:path*',
    '/profile',
    '/profile/:path*',
    '/shortlist',
    '/shortlist/:path*',
    // /admin/* intentionally NOT here — admin uses its own key-based unlock
  ]
}
