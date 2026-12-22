import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import CaseStudyPage from '@/components/CaseStudyPage'
import { pageMetadata } from '@/lib/seo'
import { getProject, getProjectPath, getProjects } from '@/lib/projects'

const locale = 'en'

export function generateStaticParams() {
  return getProjects(locale).map(project => ({ slug: project.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const project = getProject((await params).slug, locale)
  if (!project) return {}
  return pageMetadata({
    title: `${project.title} case study`,
    description: project.metaDesc ?? project.desc,
    paths: { en: getProjectPath(project.slug, 'en'), it: getProjectPath(project.slug, 'it') },
    locale,
    ogSlug: `work-${project.slug}`,
    type: 'article'
  })
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!getProject(slug, locale)) notFound()
  return <CaseStudyPage slug={slug} locale={locale} />
}
