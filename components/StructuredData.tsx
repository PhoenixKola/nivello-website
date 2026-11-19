import { services } from '@/lib/services'

const serviceDesc = (slug: string) => services.find(service => service.slug === slug)!.locales.en.desc

export default function StructuredData() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': 'https://www.nivello.it/#organization',
        name: 'Nivello',
        url: 'https://www.nivello.it',
        logo: 'https://www.nivello.it/nivello-icon.png',
        email: 'office@nivello.it',
        contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: 'office@nivello.it', availableLanguage: ['en', 'it'] },
        areaServed: [
          { '@type': 'Country', name: 'Italy' },
          { '@type': 'Place', name: 'Europe' }
        ],
        serviceType: ['web development', 'software development', 'website design', 'marketing strategy']
      },
      {
        '@type': 'WebSite',
        '@id': 'https://www.nivello.it/#website',
        url: 'https://www.nivello.it',
        name: 'Nivello',
        publisher: { '@id': 'https://www.nivello.it/#organization' },
        inLanguage: ['en', 'it']
      },
      {
        '@type': 'ItemList',
        '@id': 'https://www.nivello.it/#services',
        name: 'Nivello services',
        itemListElement: [
          { '@type': 'ListItem', position: 1, item: { '@type': 'Service', name: 'React and Next.js web development', description: serviceDesc('development'), provider: { '@id': 'https://www.nivello.it/#organization' } } },
          { '@type': 'ListItem', position: 2, item: { '@type': 'Service', name: 'Website strategy', description: serviceDesc('strategy'), provider: { '@id': 'https://www.nivello.it/#organization' } } },
          { '@type': 'ListItem', position: 3, item: { '@type': 'Service', name: 'Marketing pages and messaging', description: serviceDesc('marketing'), provider: { '@id': 'https://www.nivello.it/#organization' } } },
          { '@type': 'ListItem', position: 4, item: { '@type': 'Service', name: 'Brand and product design', description: serviceDesc('design'), provider: { '@id': 'https://www.nivello.it/#organization' } } }
        ]
      }
    ]
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  )
}
