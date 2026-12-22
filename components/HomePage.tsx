import RealityStage from '@/components/home-reality/RealityStage'
import { INTRO_KEY } from '@/components/home-reality/constants'
import '@/app/homepage-reality.css'
import type { Locale } from '@/lib/site'

// Marks a repeat visit before first paint, so the drawing intro never flashes or replays.
const introScript = `try{if(sessionStorage.getItem('${INTRO_KEY}')==='1')document.documentElement.dataset.realitySeen='1'}catch(e){}`

// Server-rendered homepage shell; the studio journey is one client island over SSR markup.
export default function HomePage({ locale }: { locale: Locale }) {
  return (
    <main id="main-content" tabIndex={-1} className="rs-main flex-1 outline-none">
      <script dangerouslySetInnerHTML={{ __html: introScript }} />
      <RealityStage locale={locale} />
    </main>
  )
}
