import { useState, type CSSProperties } from 'react'
import Image from 'next/image'
import { Pause, Play } from 'lucide-react'
import Link from 'next/link'
import { getProjectPath, getProjects } from '@/lib/projects'
import type { Locale } from '@/lib/site'

type LogoAsset = { src: string; width: number; height: number; size: number }

// `size` is the rendered height in px, tuned so marks read at equal weight.
// `dark` swaps in a version drawn for dark backgrounds; `contrast` inverts a one-colour logo in the theme where it would vanish.
const LOGOS: Record<string, LogoAsset & { contrast?: 'dark-logo' | 'light-logo'; dark?: LogoAsset }> = {
  progreen: { src: '/client-logos/progreen.webp', width: 400, height: 151, size: 40 },
  'rombo-nord': { src: '/client-logos/rombo-nord.webp', width: 448, height: 438, size: 54 },
  'le-camelie': {
    src: '/client-logos/le-camelie.webp',
    width: 228,
    height: 237,
    size: 58,
    dark: { src: '/client-logos/le-camelie-dark.webp', width: 313, height: 320, size: 52 }
  },
  'gjergj-jozef-kola': { src: '/client-logos/gjergj-jozef-kola.png', width: 305, height: 57, size: 22, contrast: 'dark-logo' },
  consteam: { src: '/client-logos/consteam.webp', width: 400, height: 190, size: 44, contrast: 'light-logo' },
  'your-assist-in-italy': { src: '/client-logos/your-assist-in-italy.svg', width: 130, height: 49, size: 46 }
}

type Props = { locale: Locale; label: string; viewLabel: string; pauseLabel: string; playLabel: string }

export default function HeroLogos({ locale, label, viewLabel, pauseLabel, playLabel }: Props) {
  // Moving content that runs for more than five seconds needs a way to stop it (WCAG 2.2.2).
  const [paused, setPaused] = useState(false)
  const projects = getProjects(locale)
    .filter(project => LOGOS[project.slug])
    .sort((a, b) => Number(b.slug === 'progreen') - Number(a.slug === 'progreen'))

  // the extra copies only close the loop of the carousel, so they are hidden from assistive tech and the tab order
  const row = (copy: boolean) => (
    <ul className="rs-trust-row" aria-hidden={copy || undefined}>
      {projects.map(project => {
        const logo = LOGOS[project.slug]
        return (
          <li key={project.slug}>
            <Link
              href={getProjectPath(project.slug, locale)}
              aria-label={`${viewLabel}: ${project.title}`}
              prefetch={false}
              tabIndex={copy ? -1 : undefined}
            >
              <Image
                src={logo.src}
                alt=""
                width={logo.width}
                height={logo.height}
                className={`${logo.dark ? 'rs-logo--light-only' : ''} ${logo.contrast ? `rs-logo--${logo.contrast}` : ''}`}
                style={{ '--h': logo.size } as CSSProperties}
              />
              {logo.dark && (
                <Image
                  src={logo.dark.src}
                  alt=""
                  width={logo.dark.width}
                  height={logo.dark.height}
                  className="rs-logo--dark-only"
                  style={{ '--h': logo.dark.size } as CSSProperties}
                />
              )}
              <span className="rs-trust-tip" aria-hidden="true">{project.title}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )

  return (
    <div className="rs-trust" data-paused={paused || undefined}>
      <div className="rs-trust-head">
        <p className="rs-trust-label">{label}</p>
        <button type="button" className="rs-trust-toggle" aria-pressed={paused} aria-label={paused ? playLabel : pauseLabel} onClick={() => setPaused(value => !value)}>
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
      </div>
      <div className="rs-trust-viewport">
        <div className="rs-trust-track">
          {row(false)}
          {row(true)}
          {row(true)}
        </div>
      </div>
    </div>
  )
}
