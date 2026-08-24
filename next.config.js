/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,

  async redirects() {
    return [
      { source:'/sitemap.xml', destination:'/api/sitemap', permanent:false }
    ]
  },

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key:'X-Frame-Options',           value:'DENY' },
          { key:'X-Content-Type-Options',    value:'nosniff' },
          { key:'Referrer-Policy',           value:'strict-origin-when-cross-origin' },
          { key:'X-XSS-Protection',          value:'1; mode=block' },
          { key:'Permissions-Policy',        value:'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",  // unsafe-eval required by Next.js dev
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
              "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net",
              "img-src 'self' data: blob: https://images.unsplash.com https://*.supabase.co",
              "connect-src 'self' https://*.supabase.co https://api.anthropic.com https://api.resend.com",
              "frame-ancestors 'none'",
            ].join('; ')
          },
        ]
      },
      {
        source: '/_next/static/(.*)',
        headers: [
          { key:'Cache-Control', value:'public, max-age=31536000, immutable' }
        ]
      },
      {
        source: '/api/(.*)',
        headers: [
          { key:'Cache-Control', value:'no-store, no-cache, must-revalidate' }
        ]
      }
    ]
  },

  images: {
    domains: ['images.unsplash.com'],
    formats: ['image/avif', 'image/webp']
  }
}

module.exports = nextConfig
