import { services } from '@/lib/services'
import { SITE_URL, type Locale } from '@/lib/site'

const copy: Record<Locale, { organization: string; website: string; services: string; serviceNames: Record<string, string> }> = {
  en: {
    organization: 'Nivello is a web development studio that designs and builds fast, maintainable websites and web applications with React and Next.js for businesses in Italy and Europe.',
    website: 'Nivello web development studio: websites and web applications built with React and Next.js.',
    services: 'Nivello services',
    serviceNames: {
      development: 'React and Next.js web development',
      strategy: 'Website strategy',
      marketing: 'Marketing pages and messaging',
      design: 'Brand and product design'
    }
  },
  it: {
    organization: 'Nivello è uno studio di sviluppo web che progetta e realizza siti e applicazioni web veloci e facili da mantenere, in React e Next.js, per aziende in Italia e in Europa.',
    website: 'Nivello, studio di sviluppo web: siti e applicazioni web realizzati con React e Next.js.',
    services: 'Servizi Nivello',
    serviceNames: {
      development: 'Sviluppo web React e Next.js',
      strategy: 'Strategia per il sito web',
      marketing: 'Pagine marketing e messaggio',
      design: 'Design di brand e prodotto'
    }
  }
}

export default function StructuredData({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const organizationId = `${SITE_URL}/#organization`
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: 'Nivello',
        alternateName: 'Nivello Soluzioni Digitali',
        description: t.organization,
        // "Nivello" is also a brand of floor-levelling compounds; this tells search and AI systems which Nivello this is
        disambiguatingDescription: 'Web development and digital product studio at nivello.it; not related to Nivello self-levelling floor screeds or other building products.',
        url: SITE_URL,
        logo: `${SITE_URL}/nivello-icon.png`,
        email: 'office@nivello.it',
        contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: 'office@nivello.it', availableLanguage: ['en', 'it'] },
        areaServed: [
          { '@type': 'Country', name: 'Italy' },
          { '@type': 'Place', name: 'Europe' }
        ],
        serviceType: ['web development', 'software development', 'website design', 'marketing strategy'],
        knowsAbout: ['Web development', 'Web applications', 'React', 'Next.js', 'Website design', 'Search engine optimization']
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'Nivello',
        alternateName: 'Nivello Soluzioni Digitali',
        description: t.website,
        publisher: { '@id': organizationId },
        inLanguage: locale
      },
      {
        '@type': 'ItemList',
        '@id': `${SITE_URL}/#services-${locale}`,
        name: t.services,
        // Development is the core offer, so it leads; the supporting services follow.
        itemListElement: [...services].sort((a, b) => Number(b.slug === 'development') - Number(a.slug === 'development')).map((service, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: { '@type': 'Service', name: t.serviceNames[service.slug], description: service.locales[locale].desc, provider: { '@id': organizationId } }
        }))
      }
    ]
  }

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
}
