'use client'

import { useId } from 'react'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import {
  briefCopy,
  buildOptions,
  describeBrief,
  getBriefContactHref,
  stageOptions,
  type BuildOption,
  type ProjectBrief,
  type StageOption
} from '@/lib/projectBrief'
import { track } from '@/lib/analytics'
import { getRoutePath, type Locale } from '@/lib/site'
import type { RealityCopy } from './copy'

function Option({ label, hint, selected, onClick }: { label: string; hint: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className="rs-option">
      <span className="rs-option-check" aria-hidden="true">{selected && <Check strokeWidth={3} />}</span>
      <span>
        <span className="rs-option-label">{label}</span>
        <span className="rs-option-hint">{hint}</span>
      </span>
    </button>
  )
}

export default function LaunchPanel({
  locale,
  t,
  brief,
  setBrief
}: {
  locale: Locale
  t: RealityCopy['start']
  brief: ProjectBrief
  setBrief: (update: (prev: ProjectBrief) => ProjectBrief) => void
}) {
  const labels = briefCopy[locale]
  const headingId = useId()
  const step1Id = useId()
  const step2Id = useId()
  const phase = (brief.build ? 1 : 0) + (brief.stage ? 1 : 0)
  const status = phase === 2 ? `${t.ready} ${describeBrief(brief, locale)}` : phase === 1 ? t.partial : t.idle

  const noteStart = () => {
    if (!brief.build && !brief.stage) track('project_launcher_start')
  }
  const toggleBuild = (value: BuildOption) => {
    noteStart()
    setBrief(prev => ({ ...prev, build: prev.build === value ? null : value }))
  }
  const toggleStage = (value: StageOption) => {
    noteStart()
    setBrief(prev => ({ ...prev, stage: prev.stage === value ? null : value }))
  }

  return (
    <section id="start" data-panel="start" className="rs-panel rs-panel--start" aria-labelledby={headingId}>
      <div className="rs-col">
        <p className="rs-chapter">{t.chapter}</p>
        <p className="rs-eyebrow">{t.eyebrow}</p>
        <h2 id={headingId} className="rs-h2">{t.title}</h2>
        <p className="rs-lede">{t.body}</p>

        <div className="rs-steps" data-progress={phase}>
          <div role="group" aria-labelledby={step1Id} className={`rs-step ${brief.build ? 'is-done' : 'is-active'}`}>
            <p id={step1Id}><span>01</span>{t.step1}</p>
            <div className="rs-options">
              {buildOptions.map(option => (
                <Option key={option} {...labels.build[option]} selected={brief.build === option} onClick={() => toggleBuild(option)} />
              ))}
            </div>
          </div>
          <div role="group" aria-labelledby={step2Id} className={`rs-step ${brief.stage ? 'is-done' : brief.build ? 'is-active' : ''}`}>
            <p id={step2Id}><span>02</span>{t.step2}</p>
            <div className="rs-options">
              {stageOptions.map(option => (
                <Option key={option} {...labels.stage[option]} selected={brief.stage === option} onClick={() => toggleStage(option)} />
              ))}
            </div>
          </div>
        </div>

        <div className="rs-launch">
          <Link
            href={getBriefContactHref(brief, locale)}
            onClick={() => track('project_launcher_complete', brief.build && brief.stage ? `${brief.build}_${brief.stage}` : 'partial')}
            className={`rs-btn rs-btn--solid rs-btn--launch ${phase === 2 ? 'is-ready' : ''}`}
          >
            {t.cta}<ArrowRight aria-hidden="true" />
          </Link>
          <div>
            <p aria-live="polite" className="rs-status">{status}</p>
            <p className="rs-skip">
              {t.note} <Link href={getRoutePath('contact', locale)}>{t.skip}</Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Pre-authored layout variations on the display, one per brief answer. Purely illustrative. */
export function LaunchScreen({ t, brief }: { t: RealityCopy['start']; brief: ProjectBrief }) {
  const build = brief.build ?? 'empty'
  return (
    <div className="ls" data-build={build} data-stage={brief.stage ?? 'none'}>
      <div className="ls-ghost" />
      <div className="ls-frame">
        <div className="ls-empty">
          <strong>{t.screenEmpty}</strong>
          <span>{t.screenHint}</span>
        </div>

        <div className="ls-site">
          <div className="ls-bar"><i /><span /><span /><span /><b /></div>
          <div className="ls-hero">
            <div><span className="ls-line ls-line--xl" /><span className="ls-line ls-line--l" /><span className="ls-line" /><span className="ls-pill" /></div>
            <span className="ls-photo" />
          </div>
          <div className="ls-cards"><span /><span /><span className="ls-up" /></div>
        </div>

        <div className="ls-app">
          <div className="ls-side"><i /><span /><span /><span /><span /></div>
          <div className="ls-main">
            <div className="ls-kpis"><span /><span /><span className="ls-up" /></div>
            <div className="ls-chart">{Array.from({ length: 12 }, (_, i) => <span key={i} style={{ height: `${28 + ((i * 37) % 60)}%` }} />)}</div>
            <div className="ls-rows"><span /><span /><span /></div>
          </div>
        </div>

        <div className="ls-unsure">
          <span className="ls-sketch" />
          <span className="ls-q">?</span>
        </div>
      </div>
      <span className="ls-badge" aria-hidden="true">↑</span>
    </div>
  )
}
