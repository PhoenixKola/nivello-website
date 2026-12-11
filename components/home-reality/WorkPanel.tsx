'use client'

import { useId, useRef } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, ExternalLink, Globe2, LayoutDashboard } from 'lucide-react'
import { getProjectPath, type Project } from '@/lib/projects'
import { getRoutePath, type Locale } from '@/lib/site'
import type { RealityCopy } from './copy'
import { proofQuotes } from './proof'

export type WorkState = {
  index: number
  appMode: boolean
}

export function getWorkView(project: Project, appMode: boolean, t: RealityCopy['work']) {
  const hasApp = project.kinds.includes('app') && Boolean(project.app && project.appShot)
  const showingApp = appMode && hasApp
  return {
    hasApp,
    showingApp,
    category: hasApp ? (showingApp ? t.appCategory : t.websiteCategory) : project.category,
    body: showingApp ? project.app!.description : project.website?.description ?? project.websiteSummary ?? project.desc,
    bullets: showingApp ? project.app!.details : project.website?.details ?? project.details,
    result: showingApp ? project.app!.result : project.website?.result ?? project.result
  }
}

export default function WorkPanel({
  locale,
  t,
  projects,
  state,
  select,
  setAppMode
}: {
  locale: Locale
  t: RealityCopy['work']
  projects: Project[]
  state: WorkState
  select: (index: number) => void
  setAppMode: (value: boolean) => void
}) {
  const baseId = useId()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const project = projects[state.index]
  const view = getWorkView(project, state.appMode, t)
  const quote = proofQuotes[locale].find(item => item.slug === project.slug)
  const count = projects.length

  const go = (index: number, focus = false) => {
    const next = (index + count) % count
    select(next)
    if (focus) tabRefs.current[next]?.focus()
  }

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const keys: Record<string, number> = {
      ArrowRight: state.index + 1,
      ArrowDown: state.index + 1,
      ArrowLeft: state.index - 1,
      ArrowUp: state.index - 1,
      Home: 0,
      End: count - 1
    }
    if (event.key in keys) {
      event.preventDefault()
      go(keys[event.key], true)
    }
  }

  return (
    <section id="work" data-panel="work" className="rs-panel rs-panel--work" aria-labelledby={`${baseId}-heading`}>
      <div className="rs-col">
        <p className="rs-chapter">{t.chapter}</p>
        <div className="rs-head-row">
          <div>
            <p className="rs-eyebrow">{t.eyebrow}</p>
            <h2 id={`${baseId}-heading`} className="rs-h2">{t.title}</h2>
          </div>
        </div>
        <p className="rs-lede">{t.intro}</p>

        <div role="tablist" aria-label={t.indexLabel} className="rs-tabs">
          {projects.map((item, index) => (
            <button
              key={item.slug}
              ref={node => {
                tabRefs.current[index] = node
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${item.slug}`}
              aria-selected={index === state.index}
              aria-controls={`${baseId}-panel`}
              tabIndex={index === state.index ? 0 : -1}
              onClick={() => go(index)}
              onKeyDown={onTabKeyDown}
              className="rs-tab"
            >
              <span className="rs-tab-dot" style={{ backgroundColor: item.color }} aria-hidden="true" />
              {item.title}
            </button>
          ))}
        </div>

        <div className="rs-work-controls">
          {view.hasApp ? (
            <div role="group" aria-label={t.surfaceLabel} className="rs-switch" data-on={view.showingApp ? 'app' : 'site'}>
              <span className="rs-switch-thumb" aria-hidden="true" />
              <button type="button" aria-pressed={!view.showingApp} onClick={() => setAppMode(false)}>
                <Globe2 aria-hidden="true" />{t.website}
              </button>
              <button type="button" aria-pressed={view.showingApp} onClick={() => setAppMode(true)}>
                <LayoutDashboard aria-hidden="true" />{t.app}
              </button>
            </div>
          ) : (
            <span className="rs-switch-spacer" />
          )}
          <div className="rs-stepper">
            <span>{String(state.index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}</span>
            <button type="button" onClick={() => go(state.index - 1)} aria-label={t.previous}><ArrowLeft aria-hidden="true" /></button>
            <button type="button" onClick={() => go(state.index + 1)} aria-label={t.next}><ArrowRight aria-hidden="true" /></button>
          </div>
        </div>

        <div id={`${baseId}-panel`} role="tabpanel" aria-labelledby={`${baseId}-tab-${project.slug}`} className="rs-project" key={`${project.slug}-${view.showingApp}`}>
          <p className="rs-project-category">
            <span style={{ backgroundColor: project.color }} aria-hidden="true" />
            {view.category}
          </p>
          <h3 className="rs-h3">{project.title}</h3>
          <p className="rs-project-body">{view.body}</p>
          <ul className="rs-bullets">
            {view.bullets.map(detail => <li key={detail}>{detail}</li>)}
          </ul>
          {view.result && (
            <div className="rs-result">
              <p>{t.result}</p>
              <p>{view.result}</p>
            </div>
          )}
          {quote && (
            <figure className="rs-quote">
              <figcaption className="sr-only">{t.feedback}</figcaption>
              <blockquote>“{quote.quote}”</blockquote>
              <p><strong>{quote.name}</strong> · {quote.role}</p>
            </figure>
          )}
          <div className="rs-actions">
            <Link href={getProjectPath(project.slug, locale)} className="rs-btn rs-btn--solid">
              {t.caseStudy}<ArrowRight aria-hidden="true" />
            </Link>
            {!view.showingApp && (
              <a href={project.href} target="_blank" rel="noopener noreferrer" className="rs-btn">
                {t.liveSite}<ExternalLink aria-hidden="true" />
              </a>
            )}
          </div>
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element -- next/image cannot render inside noscript */}
            <img src={project.shot} alt={t.websiteAlt(project.title)} className="rs-noscript-shot" />
          </noscript>
          <p className="rs-fineprint">{t.worldNote}</p>
        </div>

        <Link href={getRoutePath('work', locale)} className="rs-textlink">
          {t.allWork}<ArrowUpRight aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
