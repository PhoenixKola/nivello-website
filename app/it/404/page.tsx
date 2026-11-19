import type { Metadata } from 'next'
import NotFoundIt from '@/app/it/not-found'

// Served by Apache as the 404 error document for every missing /it/* URL (see public/it/.htaccess); never a real route.
export const metadata: Metadata = {
  title: { absolute: 'Pagina non trovata | Nivello' },
  robots: { index: false }
}

export default function ItalianErrorPage() {
  return <NotFoundIt />
}
