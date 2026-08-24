import { getAdminClient } from '../../lib/supabase'
const URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://plasticbridge.co.uk'
const STATIC = [
  { url:'/', priority:'1.0', freq:'daily' },
  { url:'/directory', priority:'0.9', freq:'daily' },
  { url:'/intelligence', priority:'0.8', freq:'weekly' },
  { url:'/mapper', priority:'0.8', freq:'weekly' },
  { url:'/opportunities', priority:'0.8', freq:'daily' },
  { url:'/collection-map', priority:'0.7', freq:'weekly' },
  { url:'/pricing', priority:'0.8', freq:'monthly' },
  { url:'/about', priority:'0.6', freq:'monthly' },
  { url:'/contact', priority:'0.6', freq:'monthly' },
]
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const { data: businesses } = await getAdminClient().from('businesses').select('slug,updated_at').eq('status','approved').order('updated_at', { ascending:false })
  const staticUrls = STATIC.map(p=>`<url><loc>${URL}${p.url}</loc><changefreq>${p.freq}</changefreq><priority>${p.priority}</priority></url>`).join('\n')
  const bizUrls = (businesses||[]).map(b=>`<url><loc>${URL}/business/${b.slug}</loc><lastmod>${b.updated_at?.split('T')[0]}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`).join('\n')
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${staticUrls}${bizUrls}</urlset>`
  res.setHeader('Content-Type','application/xml')
  res.setHeader('Cache-Control','s-maxage=3600, stale-while-revalidate')
  return res.status(200).send(xml)
}
