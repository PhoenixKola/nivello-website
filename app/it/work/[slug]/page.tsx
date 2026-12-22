import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import CaseStudyPage from '@/components/CaseStudyPage'
import { pageMetadata } from '@/lib/seo'
import { getProject, getProjectPath, getProjects } from '@/lib/projects'

const locale = 'it'

export function generateStaticParams() {
  return getProjects(locale).map(project => ({ slug: project.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const project = getProject((await params).slug, locale)
  if (!project) return {}
  return pageMetadata({
    title: `Case study ${project.title}`,
    description: project.metaDesc ?? project.desc,
    paths: { en: getProjectPath(project.slug, 'en'), it: getProjectPath(project.slug, 'it') },
    locale,
    ogSlug: `work-${project.slug}-it`,
    type: 'article'
  })
}

export default async function ProjectItPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!getProject(slug, locale)) notFound()
  return <CaseStudyPage slug={slug} locale={locale} />
}
