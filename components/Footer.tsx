import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { buttonClass, Container } from '@/components/ui'
import { footerRoutes, getRoutePath, navRoutes, type Locale } from '@/lib/site'

const footerCopy = {
  en: {
    eyebrow: 'Your next project',
    title: 'Have something worth building?',
    body: 'Tell us where you are now. We will help make the next move clear.',
    cta: 'Start a conversation',
    intro: 'Modern web development, supported by strategy and design, for digital products people understand and businesses can use.',
    explore: 'Explore',
    company: 'Studio',
    contact: 'Contact',
    availability: 'Taking on selected projects',
    location: 'Working across Europe',
    rights: 'All rights reserved.',
    home: 'Nivello home',
    tagline: 'Development · Design · Strategy'
  },
  it: {
    eyebrow: 'Il tuo prossimo progetto',
    title: 'Hai qualcosa che vale la pena costruire?',
    body: 'Raccontaci da dove parti. Ti aiutiamo a rendere chiaro il prossimo passo.',
    cta: 'Iniziamo a parlarne',
    intro: 'Sviluppo web moderno, supportato da strategia e design, per prodotti digitali comprensibili alle persone e utili alle aziende.',
    explore: 'Esplora',
    company: 'Studio',
    contact: 'Contatti',
    availability: 'Disponibili per progetti selezionati',
    location: 'Lavoriamo in tutta Europa',
    rights: 'Tutti i diritti riservati.',
    home: 'Nivello, homepage',
    tagline: 'Sviluppo · Design · Strategia'
  }
}

export default function Footer({ locale }: { locale: Locale }) {
  const content = footerCopy[locale]
  const year = new Date().getFullYear()
  const contactPath = getRoutePath('contact', locale)
  const exploreLinks = navRoutes.map(route => ({ href: route.paths[locale], label: route.labels[locale] }))
  const companyLinks = footerRoutes
    .filter(route => route.key !== 'contact')
    .map(route => ({ href: route.paths[locale], label: route.labels[locale] }))

  return (
    <footer id="site-footer" className="bg-canvas text-slate-900 dark:text-white">
      <Container className="pb-8 md:pb-10">
        {/* The contact page ends with its own form, so globals.css hides this second pitch there. */}
        <div data-footer-cta className="pt-16 md:pt-24">
          <section className="relative overflow-hidden bg-slate-100 px-6 py-8 text-slate-950 sm:px-8 sm:py-10 lg:grid lg:grid-cols-[1fr_auto] lg:items-end lg:gap-16 lg:px-12 lg:py-12 dark:bg-slate-950 dark:text-white">
            <div className="absolute inset-y-0 left-0 flex w-1.5 flex-col" aria-hidden="true">
              <span className="h-1/3 w-full bg-brand-blue" />
              <span className="h-1/3 w-full bg-brand-purple" />
              <span className="h-1/3 w-full bg-brand-gold" />
            </div>
            <div className="relative max-w-3xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-700 dark:text-sky-400">{content.eyebrow}</p>
              <h2 className="mt-4 font-display text-3xl font-medium leading-[1.08] tracking-tight sm:text-4xl lg:text-5xl">
                {content.title}
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">{content.body}</p>
            </div>
            <Link href={contactPath} data-track-cta="footer_start" className={buttonClass('primary', 'relative mt-7 lg:mt-0')}>
              {content.cta}
              <ArrowUpRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </section>
        </div>

        <div className="grid gap-12 py-14 sm:grid-cols-2 lg:grid-cols-[1.45fr_0.65fr_0.65fr_1fr] lg:gap-10 lg:py-16">
          <div className="max-w-sm">
            <Link href={getRoutePath('home', locale)} aria-label={content.home} className="inline-block">
              <Image src="/nivello-logo-text-light.svg" alt="" width={160} height={46} className="block h-auto w-[138px] dark:hidden" />
              <Image src="/nivello-logo-text.svg" alt="" width={160} height={46} className="hidden h-auto w-[138px] dark:block" />
            </Link>
            <p className="mt-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{content.intro}</p>
            <div className="mt-6 flex items-center gap-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span className="h-2 w-2 bg-emerald-500" aria-hidden="true" />
              {content.availability}
            </div>
          </div>

          <nav aria-label={content.explore}>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">{content.explore}</p>
            <ul className="mt-5 space-y-3">
              {exploreLinks.map(link => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm font-medium text-slate-600 transition-colors hover:text-brand-blue dark:text-slate-300 dark:hover:text-sky-400">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={content.company}>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">{content.company}</p>
            <ul className="mt-5 space-y-3">
              {companyLinks.map(link => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm font-medium text-slate-600 transition-colors hover:text-brand-blue dark:text-slate-300 dark:hover:text-sky-400">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">{content.contact}</p>
            <a
              href="mailto:office@nivello.it"
              className="group mt-5 flex items-center justify-between border-b border-slate-300 pb-3 text-sm font-semibold text-slate-900 transition-colors hover:border-brand-blue hover:text-brand-blue dark:border-white/15 dark:text-white dark:hover:border-sky-400 dark:hover:text-sky-400"
            >
              office@nivello.it
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
            <p className="mt-5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{content.location}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:text-slate-400">
          <p>© {year} Nivello. {content.rights}</p>
          <p>{content.tagline}</p>
        </div>
      </Container>
    </footer>
  )
}
