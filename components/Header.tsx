'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import { Menu, X } from 'lucide-react'
import ThemeToggle from '@/components/ThemeToggle'
import { Container } from '@/components/ui'
import { getLocalizedPath, getRoutePath, navRoutes, normalizePath, type Locale } from '@/lib/site'

const copy: Record<Locale, { cta: string; nav: string; language: string; home: string; open: string; close: string }> = {
  en: { cta: 'Book a call', nav: 'Main navigation', language: 'Language', home: 'Nivello home', open: 'Open menu', close: 'Close menu' },
  it: { cta: 'Prenota una call', nav: 'Navigazione principale', language: 'Lingua', home: 'Nivello, homepage', open: 'Apri menu', close: 'Chiudi menu' }
}

function LocaleMark({ label }: { label: 'EN' | 'IT' }) {
  return (
    <span className="block h-3 w-[18px] overflow-hidden rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.08)]">
      {label === 'IT' ? (
        <svg viewBox="0 0 3 2" className="h-full w-full" aria-hidden="true">
          <rect width="1" height="2" x="0" fill="#009246" />
          <rect width="1" height="2" x="1" fill="#fff" />
          <rect width="1" height="2" x="2" fill="#ce2b37" />
        </svg>
      ) : (
        <svg viewBox="0 0 60 30" className="h-full w-full" aria-hidden="true">
          <rect width="60" height="30" fill="#012169" />
          <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
          <path d="M0,0 L60,30 M60,0 L0,30" stroke="#c8102e" strokeWidth="4" />
          <path d="M30,0 V30 M0,15 H60" stroke="#fff" strokeWidth="10" />
          <path d="M30,0 V30 M0,15 H60" stroke="#c8102e" strokeWidth="6" />
        </svg>
      )}
    </span>
  )
}

function LanguageSwitch({ locale, currentPath, label, onNavigate, className }: { locale: Locale; currentPath: string; label: string; onNavigate?: () => void; className: string }) {
  const options = [
    { code: 'en' as const, mark: 'EN' as const, name: 'English' },
    { code: 'it' as const, mark: 'IT' as const, name: 'Italiano' }
  ]
  return (
    <div role="group" aria-label={label} className={`items-center rounded-full border border-slate-200 bg-slate-100/80 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-900/80 ${className}`}>
      {options.map(option => {
        const current = option.code === locale
        return (
          <Link
            key={option.code}
            href={getLocalizedPath(currentPath, option.code)}
            hrefLang={option.code}
            lang={option.code}
            aria-label={option.name}
            aria-current={current ? 'true' : undefined}
            onClick={onNavigate}
            className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 transition-colors ${
              current
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <LocaleMark label={option.mark} />
            {option.mark}
          </Link>
        )
      })}
    </div>
  )
}

const ctaClass =
  'inline-flex min-h-9 items-center rounded-full border border-brand-gold/70 bg-brand-gold/12 px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-brand-gold/25 dark:border-brand-gold/45 dark:bg-brand-gold/10 dark:text-brand-gold dark:hover:bg-brand-gold/20'

export default function Header({ locale }: { locale: Locale }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const currentPath = normalizePath(usePathname() || '/')
  const t = copy[locale]
  const navItems = navRoutes.map(item => ({ key: item.key, href: item.paths[locale], label: item.labels[locale] }))
  const ctaHref = getRoutePath('contact', locale)
  const isActive = (href: string) => normalizePath(href) === currentPath
  const close = () => setMenuOpen(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      menuButton.current?.focus()
    }
    // The menu is mobile-only; widening the window past md would leave it open but invisible.
    const desktop = window.matchMedia('(min-width: 768px)')
    const onResize = () => desktop.matches && setMenuOpen(false)
    document.addEventListener('keydown', onKey)
    desktop.addEventListener('change', onResize)
    return () => {
      document.removeEventListener('keydown', onKey)
      desktop.removeEventListener('change', onResize)
    }
  }, [menuOpen])

  return (
    <header data-site-header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-md">
      <Container className="flex items-center justify-between py-3 md:py-3.5">
        <Link href={getRoutePath('home', locale)} className="flex shrink-0 items-center" aria-label={t.home}>
          <Image src="/nivello-logo-text-light.svg" alt="" width={160} height={46} priority className="block h-auto w-[120px] dark:hidden md:w-[130px]" />
          <Image src="/nivello-logo-text.svg" alt="" width={160} height={46} priority className="hidden h-auto w-[120px] dark:block md:w-[130px]" />
        </Link>

        <nav aria-label={t.nav} className="hidden items-center gap-0.5 rounded-full border border-slate-200 bg-slate-100/80 p-1 text-sm md:flex dark:border-slate-800 dark:bg-slate-900/70">
          {navItems.map(item => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                isActive(item.href)
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitch locale={locale} currentPath={currentPath} label={t.language} className="hidden md:flex" />
          <ThemeToggle locale={locale} />
          <Link href={ctaHref} data-track-cta="header_book_call" className={`${ctaClass} hidden md:inline-flex`}>
            {t.cta}
          </Link>
          <button
            ref={menuButton}
            type="button"
            onClick={() => setMenuOpen(open => !open)}
            aria-label={menuOpen ? t.close : t.open}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 md:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {menuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </Container>

      {/* grid-rows 0fr→1fr animates to the content's natural height; inert keeps the closed menu out of the tab order. */}
      <div
        id="mobile-menu"
        inert={!menuOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-in-out md:hidden ${menuOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
      >
        <div className="overflow-hidden">
          <Container className="py-4">
            <nav aria-label={t.nav} className="mb-4 flex flex-col gap-0.5">
              {navItems.map(item => (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  onClick={close}
                  className={`rounded-xl px-3 py-3 text-base font-medium transition-colors ${
                    isActive(item.href)
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/80 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="flex items-center justify-between gap-3 pt-3">
              <LanguageSwitch locale={locale} currentPath={currentPath} label={t.language} onNavigate={close} className="flex" />
              <Link href={ctaHref} data-track-cta="header_book_call" onClick={close} className={ctaClass}>
                {t.cta}
              </Link>
            </div>
          </Container>
        </div>
      </div>
    </header>
  )
}
