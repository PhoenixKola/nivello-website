import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import ServiceDetailPage from '@/components/ServiceDetailPage'
import { pageMetadata } from '@/lib/seo'
import { getService, getServicePath, services, type ServiceSlug } from '@/lib/services'

const locale = 'it'

export function generateStaticParams() {
  return services.map(service => ({ slug: service.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const service = getService((await params).slug, locale)
  if (!service) return {}
  return pageMetadata({
    title: service.title,
    description: service.intro,
    paths: { en: getServicePath(service.slug, 'en'), it: getServicePath(service.slug, 'it') },
    locale,
    ogSlug: 'services-it'
  })
}

export default async function ServiceItPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!getService(slug, locale)) notFound()
  return <ServiceDetailPage slug={slug as ServiceSlug} locale={locale} />
}
