'use client'

import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import type { Locale } from '@/lib/site'

const labels: Record<Locale, { toLight: string; toDark: string }> = {
  en: { toLight: 'Switch to light mode', toDark: 'Switch to dark mode' },
  it: { toLight: 'Passa al tema chiaro', toDark: 'Passa al tema scuro' }
}

const shape = 'flex h-10 w-10 items-center justify-center rounded-full border md:h-9 md:w-9'

export default function ThemeToggle({ locale = 'en' }: { locale?: Locale }) {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  // The theme is only known on the client; a placeholder of the same size avoids a hydration mismatch and layout shift.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  if (!mounted) return <div className={`${shape} border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800`} />

  const isDark = resolvedTheme === 'dark'
  const Icon = isDark ? Moon : Sun

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? labels[locale].toLight : labels[locale].toDark}
      className={`${shape} cursor-pointer border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200`}
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
    </button>
  )
}
