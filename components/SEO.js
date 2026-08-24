import Head from 'next/head'
const SITE = 'PlasticBridge'
const URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://plasticbridge.co.uk'
const DESC = 'The UK plastic circular economy platform — connecting recyclers, mould makers, manufacturers, waste collectors and compliance specialists.'
export default function SEO({ title, description=DESC, canonical, noIndex=false, ogImage=`${URL}/og-image.svg` }) {
  const full = title ? `${title} — ${SITE}` : `${SITE} — UK Plastic Circular Economy Platform`
  const canon = canonical ? `${URL}${canonical}` : null
  return (
    <Head>
      <title>{full}</title>
      <meta name="description" content={description.slice(0,160)} />
      {noIndex && <meta name="robots" content="noindex,nofollow" />}
      {canon && <link rel="canonical" href={canon} />}
      <meta property="og:title" content={full} />
      <meta property="og:description" content={description.slice(0,200)} />
      <meta property="og:image" content={ogImage} />
      {canon && <meta property="og:url" content={canon} />}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={full} />
      <meta name="twitter:description" content={description.slice(0,200)} />
    </Head>
  )
}
