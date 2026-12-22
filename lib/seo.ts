import type { Metadata, Viewport } from 'next'
import { absoluteUrl, getRoutePath, SITE_URL, type Locale, type RouteKey } from '@/lib/site'

const siteDescription: Record<Locale, string> = {
  en: 'A development-led digital studio building modern websites and custom web apps, supported by strategy and design.',
  it: 'Uno studio digitale guidato dallo sviluppo che realizza siti moderni e app web su misura, con il supporto di strategia e design.'
}

export function rootMetadata(locale: Locale): Metadata {
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: 'Nivello', template: '%s | Nivello' },
    description: siteDescription[locale],
    icons: {
      icon: [
        { url: '/nivello-icon.png', type: 'image/png', sizes: '256x256' },
        { url: '/favicon.ico', sizes: '64x64' }
      ],
      shortcut: '/favicon.ico',
      apple: '/nivello-icon.png'
    },
    manifest: '/site.webmanifest'
  }
}

export const siteViewport: Viewport = {
  themeColor: '#020618'
}

export function localeAlternates(paths: Record<Locale, string>, locale: Locale): Metadata['alternates'] {
  return {
    canonical: paths[locale],
    languages: { en: paths.en, it: paths.it, 'x-default': paths.it }
  }
}

type PageMetadata = {
  /** Page title without the " | Nivello" suffix. */
  title: string
  description: string
  paths: Record<Locale, string>
  locale: Locale
  ogSlug: string
  type?: 'website' | 'article'
  /** The root layout's title template does not reach a page in the same segment (the Italian home), so home uses an absolute title. */
  absoluteTitle?: boolean
}

export function pageMetadata({ title, description, paths, locale, ogSlug, type = 'website', absoluteTitle }: PageMetadata): Metadata {
  const fullTitle = `${title} | Nivello`
  const image = `/og/${ogSlug}`
  return {
    title: absoluteTitle ? { absolute: fullTitle } : title,
    description,
    alternates: localeAlternates(paths, locale),
    openGraph: {
      title: fullTitle,
      description,
      url: absoluteUrl(paths[locale]),
      siteName: 'Nivello',
      type,
      locale: locale === 'it' ? 'it_IT' : 'en_US',
      images: [{ url: image, width: 1200, height: 630, alt: title }]
    },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: [image] }
  }
}

function makeMetadata({ title, description, route, ogSlug, locale = 'en' }: { title: string; description: string; route: RouteKey; ogSlug: string; locale?: Locale }): Metadata {
  return pageMetadata({
    title,
    description,
    paths: { en: getRoutePath(route, 'en'), it: getRoutePath(route, 'it') },
    locale,
    ogSlug,
    absoluteTitle: route === 'home'
  })
}

export const pageSeo = {
  home: makeMetadata({
    title: 'Websites & Custom Web Applications',
    description: 'Nivello is a web development studio building fast, maintainable React and Next.js websites and web apps, supported by strategy, design, and marketing.',
    route: 'home',
    ogSlug: 'home'
  }),
  homeIt: makeMetadata({
    title: 'Siti web e applicazioni web su misura',
    description: 'Nivello è uno studio di sviluppo web: siti e applicazioni web in React e Next.js veloci e facili da mantenere, con strategia, design e marketing.',
    route: 'home',
    ogSlug: 'home-it',
    locale: 'it'
  }),
  services: makeMetadata({
    title: 'Services',
    description: 'Web development for modern websites and digital products, with strategy, marketing, and design available as supporting services.',
    route: 'services',
    ogSlug: 'services'
  }),
  servicesIt: makeMetadata({
    title: 'Servizi',
    description: 'Sviluppo web per siti e prodotti digitali moderni, con strategia, marketing e design come servizi di supporto.',
    route: 'services',
    ogSlug: 'services-it',
    locale: 'it'
  }),
  work: makeMetadata({
    title: 'Work',
    description: 'Selected Nivello websites, landing pages, and custom web apps for hospitality, construction, local services, publishing, and consulting brands.',
    route: 'work',
    ogSlug: 'work'
  }),
  workIt: makeMetadata({
    title: 'Lavori',
    description: 'Siti, landing page e app web custom realizzati da Nivello per hospitality, edilizia, servizi locali, editoria e consulenza.',
    route: 'work',
    ogSlug: 'work-it',
    locale: 'it'
  }),
  process: makeMetadata({
    title: 'How We Work',
    description: 'A clear five-step process from discovery and scope to design, build, launch, and refinement.',
    route: 'process',
    ogSlug: 'process'
  }),
  processIt: makeMetadata({
    title: 'Metodo',
    description: 'Un processo chiaro in cinque fasi: analisi, proposta, design, sviluppo, lancio e miglioramento.',
    route: 'process',
    ogSlug: 'process-it',
    locale: 'it'
  }),
  contact: makeMetadata({
    title: 'Contact',
    description: 'Tell Nivello about the website, web app, or software you need developed. We usually reply within one business day.',
    route: 'contact',
    ogSlug: 'contact'
  }),
  contactIt: makeMetadata({
    title: 'Contatti',
    description: 'Raccontaci il sito, la web app o il software che vuoi sviluppare. Di solito rispondiamo entro un giorno lavorativo.',
    route: 'contact',
    ogSlug: 'contact-it',
    locale: 'it'
  }),
  about: makeMetadata({
    title: 'About',
    description: 'Nivello is a development-led studio for modern websites and web apps, supported by strategy, marketing, and design.',
    route: 'about',
    ogSlug: 'about'
  }),
  aboutIt: makeMetadata({
    title: 'Chi siamo',
    description: 'Nivello è uno studio digitale guidato dallo sviluppo: siti e app web moderni, con il supporto di strategia, marketing e design.',
    route: 'about',
    ogSlug: 'about-it',
    locale: 'it'
  }),
  imprint: makeMetadata({
    title: 'Imprint',
    description: 'Legal information and company contact details for Nivello.',
    route: 'imprint',
    ogSlug: 'imprint'
  }),
  imprintIt: makeMetadata({
    title: 'Note legali',
    description: 'Informazioni legali e dettagli di contatto di Nivello.',
    route: 'imprint',
    ogSlug: 'imprint-it',
    locale: 'it'
  }),
  terms: makeMetadata({
    title: 'Terms & Conditions',
    description: 'General terms for Nivello website, web app, and digital project work.',
    route: 'terms',
    ogSlug: 'terms'
  }),
  termsIt: makeMetadata({
    title: 'Termini e condizioni',
    description: 'Condizioni generali per i siti, le app web e i progetti digitali realizzati da Nivello.',
    route: 'terms',
    ogSlug: 'terms-it',
    locale: 'it'
  }),
  privacy: makeMetadata({
    title: 'Privacy Policy',
    description: 'How Nivello handles personal data, contact requests, and website analytics.',
    route: 'privacy',
    ogSlug: 'privacy'
  }),
  privacyIt: makeMetadata({
    title: 'Privacy',
    description: 'Come Nivello gestisce dati personali, richieste di contatto e analytics del sito.',
    route: 'privacy',
    ogSlug: 'privacy-it',
    locale: 'it'
  }),
  cookies: makeMetadata({
    title: 'Cookie Policy',
    description: 'Which cookies and browser storage the Nivello website uses, and why.',
    route: 'cookies',
    ogSlug: 'cookies'
  }),
  cookiesIt: makeMetadata({
    title: 'Cookie policy',
    description: 'Quali cookie e strumenti di memorizzazione usa il sito Nivello, e perché.',
    route: 'cookies',
    ogSlug: 'cookies-it',
    locale: 'it'
  }),
  disclaimer: makeMetadata({
    title: 'Disclaimer',
    description: 'General website disclaimer for Nivello content, links, and services.',
    route: 'disclaimer',
    ogSlug: 'disclaimer'
  }),
  disclaimerIt: makeMetadata({
    title: 'Disclaimer',
    description: 'Disclaimer generale per contenuti, link e servizi del sito Nivello.',
    route: 'disclaimer',
    ogSlug: 'disclaimer-it',
    locale: 'it'
  })
}
