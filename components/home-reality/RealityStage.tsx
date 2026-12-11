'use client'

import { useCallback, useMemo, useRef, useState, type CSSProperties } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, CheckCircle2, Code2, Globe2, Languages, Lock } from 'lucide-react'
import { getProcessStages } from '@/lib/process'
import { getProjects, type Project } from '@/lib/projects'
import type { ProjectBrief } from '@/lib/projectBrief'
import { getRoutePath, type Locale } from '@/lib/site'
import { CHAPTER_IDS, DEMO_TABS, realityCopy, type DemoTab, type RealityCopy } from './copy'
import { PhoneScreen, ProductScreen, type DemoState } from './ProductScreen'
import LaunchPanel, { LaunchScreen } from './LaunchPanel'
import WorkPanel, { getWorkView } from './WorkPanel'
import HeroLogos from './HeroLogos'
import { useStageController } from './useStageController'

const POINT_ICONS = [Languages, CheckCircle2, Code2, Globe2]
const WORK = 4

function domainOf(href: string) {
  try {
    return new URL(href).hostname.replace(/^www\./, '')
  } catch {
    return href
  }
}

/** The display's project surface: real screenshots, one coordinated crossfade per selection. */
function ProjectScreen({ projects, index, showingApp, armed, t }: {
  projects: Project[]
  index: number
  showingApp: boolean
  armed: Set<number>
  t: RealityCopy['work']
}) {
  const project = projects[index]
  return (
    <div className="pj">
      <div className="pj-chrome" aria-hidden="true">
        <i /><i /><i />
        <span className="pj-address">
          {showingApp ? <><Lock />{project.title} · {t.privateWorkspace}</> : domainOf(project.href)}
        </span>
      </div>
      <div className="pj-media">
        {projects.map((item, i) => armed.has(i) && (
          <Image
            key={item.slug}
            src={item.shot}
            alt={t.websiteAlt(item.title)}
            className={i === index && !showingApp ? 'is-on' : ''}
            aria-hidden={i === index && !showingApp ? undefined : true}
            fill
            sizes="(max-width: 1023px) 84vw, 640px"
            draggable={false}
          />
        ))}
        {projects.map((item, i) => item.appShot && armed.has(i) && (
          <Image
            key={`${item.slug}-app`}
            src={item.appShot}
            alt={t.appAlt(item.title)}
            className={i === index && showingApp ? 'is-on' : ''}
            aria-hidden={i === index && showingApp ? undefined : true}
            fill
            sizes="(max-width: 1023px) 84vw, 640px"
            draggable={false}
          />
        ))}
      </div>
    </div>
  )
}

export default function RealityStage({ locale }: { locale: Locale }) {
  const t = realityCopy[locale]
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [chapter, setChapter] = useState(0)
  const [designView, setDesignView] = useState<'visual' | 'wire'>('visual')
  const [demo, setDemo] = useState<DemoState>({ tab: 'classes', pick: null, requested: false })
  const [work, setWork] = useState({ index: 0, appMode: false })
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]))
  const [brief, setBriefState] = useState<ProjectBrief>({ build: null, stage: null })
  const swipe = useRef<{ x: number; y: number } | null>(null)

  const projects = useMemo(() => {
    const all = getProjects(locale)
    const proGreen = all.find(item => item.slug === 'progreen')
    return proGreen ? [proGreen, ...all.filter(item => item.slug !== 'progreen')] : all
  }, [locale])
  const stages = getProcessStages(locale)

  const onChapter = useCallback((next: number) => setChapter(next), [])
  useStageController(rootRef, stageRef, onChapter)

  // Worlds and screenshots load only as the visitor approaches the work chapter: current, its neighbours, and anything already seen.
  const worldsNear = chapter >= WORK - 1
  const armed = useMemo(() => {
    if (!worldsNear) return new Set<number>()
    const n = projects.length
    return new Set([...visited, (work.index + 1) % n, (work.index - 1 + n) % n])
  }, [worldsNear, visited, work.index, projects.length])

  const selectProject = useCallback((index: number) => {
    setWork({ index, appMode: false })
    setVisited(prev => (prev.has(index) ? prev : new Set(prev).add(index)))
  }, [])
  const setAppMode = useCallback((appMode: boolean) => setWork(prev => ({ ...prev, appMode })), [])
  const setBrief = useCallback((update: (prev: ProjectBrief) => ProjectBrief) => setBriefState(update), [])

  const project = projects[work.index]
  const view = getWorkView(project, work.appMode, t.work)
  const design = chapter === 1 ? designView : chapter === 0 ? 'wire' : 'visual'

  const pickTab = (tab: DemoTab) => setDemo({ tab, pick: null, requested: false })
  const pickCard = (pick: number) => setDemo(prev => ({ ...prev, pick: prev.pick === pick ? null : pick, requested: false }))

  const onPointerDown = (event: React.PointerEvent) => {
    if (chapter === WORK && event.pointerType !== 'mouse') swipe.current = { x: event.clientX, y: event.clientY }
  }
  const onPointerUp = (event: React.PointerEvent) => {
    const start = swipe.current
    swipe.current = null
    if (!start) return
    const dx = event.clientX - start.x
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(event.clientY - start.y) * 1.4) {
      selectProject((work.index + (dx < 0 ? 1 : -1) + projects.length) % projects.length)
    }
  }

  const style = { '--accent': project.color } as CSSProperties

  return (
    <div
      ref={rootRef}
      className="rs"
      data-chapter={chapter}
      data-design={design}
      data-app={view.showingApp ? 'true' : 'false'}
      data-picked={demo.pick !== null ? 'true' : 'false'}
      style={style}
    >
      <div ref={stageRef} className="rs-stage" data-chapter={chapter}>
        <div className="rs-frame" data-stage-frame>
          <div className="rs-room" aria-hidden="true" />
          <div className="rs-worlds" aria-hidden="true">
            {projects.map((item, i) => (
              <div
                key={item.slug}
                className={`rs-world ${i === work.index ? 'is-on' : ''}`}
                data-slug={item.slug}
                data-armed={armed.has(i) ? 'true' : 'false'}
              />
            ))}
          </div>
          <div className="rs-light" aria-hidden="true" />
          <div className="rs-scrim" aria-hidden="true" />

          <div className="rs-object" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
            <div className="rs-object-img" aria-hidden="true" />
            <div className="rs-spill" aria-hidden="true" />
            <div className="rs-screen" data-screen-fit="1100">
              <div className="rs-screen-inner">
                <div className="rs-layer rs-layer--product" aria-hidden="true">
                  <ProductScreen t={t} demo={demo} intro />
                </div>
                <div className="rs-layer rs-layer--project">
                  <ProjectScreen projects={projects} index={work.index} showingApp={view.showingApp} armed={armed} t={t.work} />
                </div>
                <div className="rs-layer rs-layer--launch" aria-hidden="true">
                  <LaunchScreen t={t.start} brief={brief} />
                </div>
              </div>
              <span className="rs-glass" aria-hidden="true" />
            </div>
            <div className="rs-phone" aria-hidden="true">
              <div className="rs-phone-screen" data-screen-fit="360">
                <div className="rs-phone-inner">
                  <PhoneScreen t={t} demo={demo} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <a href="#design" className="rs-scroll" aria-label={`${t.idea.scroll}: ${t.design.chapter}`}>
          <span className="rs-scroll-mouse" aria-hidden="true" />
          {t.idea.scroll}
        </a>
        <nav className="rs-rail" aria-label={t.rail.label}>
          <ol>
            {CHAPTER_IDS.map((id, index) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={index === chapter ? 'step' : undefined}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <em>{t.rail.items[index]}</em>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div className="rs-panels">
        <section id="idea" data-panel="idea" className="rs-panel rs-panel--idea" aria-labelledby="home-hero-heading">
          <div className="rs-col">
            <p className="rs-eyebrow rs-eyebrow--lead"><span aria-hidden="true" />{t.idea.eyebrow}</p>
            <h1 id="home-hero-heading" className="rs-h1">
              <span>{t.idea.titleStart} </span>
              <em>{t.idea.titleEnd}</em>
            </h1>
            <p className="rs-lede rs-lede--hero">{t.idea.body}</p>
            <div className="rs-actions">
              <Link href={getRoutePath('work', locale)} data-track-cta="hero_view_work" className="rs-btn rs-btn--solid">
                {t.idea.primary}<ArrowRight aria-hidden="true" />
              </Link>
              <Link href={getRoutePath('contact', locale)} data-track-cta="hero_book_call" className="rs-btn">
                {t.idea.secondary}
              </Link>
            </div>
            <ul className="rs-points">
              {t.idea.points.map((label, index) => {
                const Icon = POINT_ICONS[index]
                return <li key={label}><Icon aria-hidden="true" />{label}</li>
              })}
            </ul>
            <HeroLogos locale={locale} label={t.idea.trustedBy} viewLabel={t.idea.viewProject} />
          </div>
        </section>

        <section id="design" data-panel="design" className="rs-panel" aria-labelledby="rs-design-heading">
          <div className="rs-col">
            <p className="rs-chapter">{t.design.chapter}</p>
            <h2 id="rs-design-heading" className="rs-h2">{t.design.title}</h2>
            <p className="rs-lede">{t.design.body}</p>
            <div role="group" aria-label={t.design.toggleLabel} className="rs-switch rs-switch--design" data-on={designView === 'wire' ? 'site' : 'app'}>
              <span className="rs-switch-thumb" aria-hidden="true" />
              <button type="button" aria-pressed={designView === 'wire'} onClick={() => setDesignView('wire')}>{t.design.wireframe}</button>
              <button type="button" aria-pressed={designView === 'visual'} onClick={() => setDesignView('visual')}>{t.design.visual}</button>
            </div>
            <p className="rs-subhead">{t.design.processTitle}</p>
            <ol className="rs-process">
              {stages.map((stage, index) => (
                <li key={stage.id}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <strong>{stage.title}</strong>
                  <small>{stage.duration}</small>
                </li>
              ))}
            </ol>
            <Link href={getRoutePath('process', locale)} className="rs-textlink">
              {t.design.processLink}<ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section id="engineering" data-panel="engineering" className="rs-panel" aria-labelledby="rs-eng-heading">
          <div className="rs-col">
            <p className="rs-chapter">{t.engineering.chapter}</p>
            <h2 id="rs-eng-heading" className="rs-h2">{t.engineering.title}</h2>
            <p className="rs-lede">{t.engineering.body}</p>
            <ol className="rs-strata">
              {t.engineering.strata.map((layer, index) => (
                <li key={layer.name}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <strong>{layer.name}</strong>
                  <small>{layer.text}</small>
                </li>
              ))}
            </ol>
            <p className="rs-fineprint">{t.engineering.note}</p>
          </div>
        </section>

        <section id="product" data-panel="product" className="rs-panel" aria-labelledby="rs-product-heading">
          <div className="rs-col">
            <p className="rs-chapter">{t.product.chapter}</p>
            <h2 id="rs-product-heading" className="rs-h2">{t.product.title}</h2>
            <p className="rs-lede">{t.product.body}</p>
            <div className="rs-demo">
              <p className="rs-demo-label">{t.product.demoLabel}</p>
              <div role="group" aria-label={t.product.tabsLabel} className="rs-segment">
                {DEMO_TABS.map((tab, index) => (
                  <button key={tab} type="button" aria-pressed={demo.tab === tab} onClick={() => pickTab(tab)}>
                    {t.demo.nav[index]}
                  </button>
                ))}
              </div>
              <p className="rs-demo-sub">{t.product.pick}</p>
              <div className="rs-demo-cards">
                {t.demo.views[demo.tab].cards.map((card, index) => (
                  <button key={card.title} type="button" aria-pressed={demo.pick === index} onClick={() => pickCard(index)}>
                    <strong>{card.title}</strong>
                    <small>{card.meta}</small>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="rs-btn rs-btn--small"
                disabled={demo.pick === null || demo.requested}
                onClick={() => setDemo(prev => ({ ...prev, requested: true }))}
              >
                {demo.requested ? t.demo.requested : t.demo.requestSeat}
              </button>
              <p className="sr-only" aria-live="polite">{demo.requested ? t.demo.requested : ''}</p>
            </div>
            <Link href={getRoutePath('services', locale)} className="rs-textlink">
              {t.product.services}<ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </section>

        <WorkPanel locale={locale} t={t.work} projects={projects} state={work} select={selectProject} setAppMode={setAppMode} />

        <LaunchPanel locale={locale} t={t.start} brief={brief} setBrief={setBrief} />
      </div>
    </div>
  )
}
