import type { CSSProperties } from 'react'
import { DEMO_TABS, type DemoTab, type RealityCopy } from './copy'

const thumbs = ['/home/demo-wheel.webp', '/home/demo-hero.webp', '/home/demo-glaze.webp']
const thumbsByTab: Record<DemoTab, number[]> = { classes: [0, 1, 2], studio: [1, 0, 2], visit: [2, 1, 0] }
const seats = [3, 5, 2]

type SlotProps = { label: string; i: number; className: string; children?: React.ReactNode }

/** A wireframe box and its finished content share one element, so the two can never drift apart. */
function Slot({ label, i, className, children }: SlotProps) {
  return (
    <div className={`pd-slot ${className}`} data-label={label} style={{ '--i': i } as CSSProperties}>
      <div className="pd-fill">{children}</div>
    </div>
  )
}

export type DemoState = { tab: DemoTab; pick: number | null; requested: boolean }

export function ProductScreen({ t, demo, intro }: { t: RealityCopy; demo: DemoState; intro: boolean }) {
  const view = t.demo.views[demo.tab]
  const order = thumbsByTab[demo.tab]
  const notes = t.screen.strataNotes

  return (
    <div className="pd" data-intro={intro ? 'play' : 'skip'}>
      <div className="pd-blueprint" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => <span key={i} style={{ '--c': i } as CSSProperties} />)}
        <i className="pd-reg pd-reg--tl" />
        <i className="pd-reg pd-reg--tr" />
        <i className="pd-reg pd-reg--bl" />
        <i className="pd-reg pd-reg--br" />
      </div>

      <div className="pd-stack">
        <div className="pd-plane pd-plane--delivery">
          <span className="pd-plane-tag"><b>04</b> {t.screen.strata[3]} <em>{notes[3]}</em></span>
          <div className="pd-chips">
            <span>Static export</span><span>Performance</span><span>Accessibility</span><span>SEO</span><span>Launch</span>
          </div>
          <span className="pd-node-dot" />
        </div>

        <div className="pd-plane pd-plane--flows">
          <span className="pd-plane-tag"><b>03</b> {t.screen.strata[2]} <em>{notes[2]}</em></span>
          <div className="pd-flow">
            <span className="pd-flow-node is-hot">{t.demo.book}</span>
            <i />
            <span className="pd-flow-node">{t.demo.requestSeat}</span>
            <i />
            <span className="pd-flow-node">✉</span>
          </div>
          <span className="pd-node-dot" />
        </div>

        <div className="pd-plane pd-plane--content">
          <span className="pd-plane-tag"><b>02</b> {t.screen.strata[1]} <em>{notes[1]}</em></span>
          <div className="pd-copy-cols">
            {['EN', 'IT'].map(lang => (
              <div key={lang}>
                <strong>{lang}</strong>
                <span style={{ width: '82%' }} /><span style={{ width: '64%' }} /><span style={{ width: '90%' }} /><span style={{ width: '48%' }} />
              </div>
            ))}
            <div className="pd-seo"><strong>SEO</strong><span style={{ width: '70%' }} /><span style={{ width: '92%' }} /></div>
          </div>
          <span className="pd-node-dot" />
        </div>

        <div className="pd-plane pd-plane--ui">
          <span className="pd-plane-tag pd-plane-tag--ui"><b>01</b> {t.screen.strata[0]} <em>{notes[0]}</em></span>

          <Slot label="NAV" i={0} className="pd-nav">
            <span className="pd-logo">Fornace</span>
            <span className="pd-links">
              {DEMO_TABS.map((tab, index) => (
                <span key={tab} className={tab === demo.tab ? 'is-on' : ''}>{t.demo.nav[index]}</span>
              ))}
            </span>
            <span className="pd-nav-cta">{t.demo.book}</span>
          </Slot>
          <Slot label="KICKER" i={1} className="pd-kicker"><span>{view.kicker}</span></Slot>
          <Slot label="H1" i={2} className="pd-title"><strong>{view.title}</strong></Slot>
          <Slot label="BODY" i={3} className="pd-body"><p>{view.body}</p></Slot>
          <Slot label="CTA" i={4} className="pd-ctas">
            <span className="pd-btn is-solid">{t.demo.book}</span>
            <span className="pd-btn">{t.demo.nav[0]}</span>
          </Slot>
          <Slot label="IMAGE 3:2" i={5} className="pd-photo">
            <span className="pd-photo-img" data-tab={demo.tab} />
          </Slot>
          {view.cards.map((card, index) => (
            <Slot key={index} label={`CARD ${index + 1}`} i={6 + index} className={`pd-card pd-card--${index}`}>
              <span className={`pd-card-inner ${demo.pick === index ? 'is-picked' : ''}`}>
                <span className="pd-thumb" style={{ backgroundImage: `url(${thumbs[order[index]]})` }} />
                <span className="pd-card-text">
                  <strong>{card.title}</strong>
                  <small>{card.meta}</small>
                  {demo.tab === 'classes' && <em>{seats[index]} {t.demo.seats}</em>}
                </span>
              </span>
            </Slot>
          ))}

          <div className={`pd-booking ${demo.pick !== null ? 'is-open' : ''}`}>
            <strong>{demo.pick !== null ? view.cards[demo.pick].title : ''}</strong>
            <small>{demo.pick !== null ? view.cards[demo.pick].meta : ''}</small>
            <span className={`pd-btn is-solid ${demo.requested ? 'is-done' : ''}`}>
              {demo.requested ? t.demo.requested : t.demo.requestSeat}
            </span>
          </div>
        </div>
        <span className="pd-link-beam" />
      </div>

      <span className="pd-concept">{t.screen.concept}</span>
    </div>
  )
}

export function PhoneScreen({ t, demo }: { t: RealityCopy; demo: DemoState }) {
  const view = t.demo.views[demo.tab]
  const card = view.cards[demo.pick ?? 0]
  return (
    <div className="ph">
      <div className="ph-nav"><span className="pd-logo">Fornace</span><i /><i /></div>
      <span className="ph-photo pd-photo-img" data-tab={demo.tab} />
      <span className="ph-kicker">{view.kicker}</span>
      <strong className="ph-title">{view.title}</strong>
      <div className="ph-tabs">
        {DEMO_TABS.map((tab, index) => <span key={tab} className={tab === demo.tab ? 'is-on' : ''}>{t.demo.nav[index]}</span>)}
      </div>
      <div className={`ph-card ${demo.pick !== null ? 'is-picked' : ''}`}>
        <strong>{card.title}</strong>
        <small>{card.meta}</small>
      </div>
      <span className={`pd-btn is-solid ph-cta ${demo.requested ? 'is-done' : ''}`}>{demo.requested ? '✓' : demo.pick !== null ? t.demo.requestSeat : t.demo.book}</span>
    </div>
  )
}
