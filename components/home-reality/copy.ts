import type { Locale } from '@/lib/site'

export const CHAPTER_IDS = ['idea', 'design', 'engineering', 'product', 'work', 'start'] as const
export type ChapterId = (typeof CHAPTER_IDS)[number]

export type DemoTab = 'classes' | 'studio' | 'visit'
export const DEMO_TABS: DemoTab[] = ['classes', 'studio', 'visit']

type DemoCard = { title: string; meta: string }
type DemoView = { kicker: string; title: string; body: string; cards: [DemoCard, DemoCard, DemoCard] }

const en = {
  rail: { label: 'Homepage chapters', items: ['Idea', 'Design', 'Engineering', 'Product', 'Work', 'Your turn'] },
  idea: {
    chapter: '01 · The idea',
    eyebrow: 'We turn ideas into digital products.',
    titleStart: 'Modern web development for',
    titleEnd: 'ambitious brands.',
    body: 'We build fast, maintainable websites and web apps with React and Next.js, with strategy, design, and marketing support where the product needs it.',
    primary: 'View our work',
    secondary: 'Book a call',
    points: ['Italian & English', 'Development to launch', 'React / Next.js', 'EU-friendly'],
    scroll: 'Scroll',
    trustedBy: 'Trusted by',
    viewProject: 'View project',
    pauseLogos: 'Pause the client logos',
    playLogos: 'Play the client logos'
  },
  design: {
    chapter: '02 · Design',
    title: 'Structure first. Then everything that makes it yours.',
    body: 'Layouts, flows and messaging are settled on the wireframe. Type, photography and colour then resolve in exactly the same places, so nothing drifts.',
    toggleLabel: 'Show the demo as',
    wireframe: 'Wireframe',
    visual: 'Visual design',
    processTitle: 'The same five stages behind every project',
    processLink: 'See how we work'
  },
  engineering: {
    chapter: '03 · Engineering',
    title: 'Behind the interface, an architecture that holds.',
    body: 'We build in React and Next.js, with content, flows and delivery organised so the product stays fast and easy to change.',
    note: 'Illustrative architecture. Every project is shaped to its own needs.',
    strata: [
      { name: 'Interface', text: 'Responsive components in React and Next.js' },
      { name: 'Content', text: 'Bilingual pages, structured copy and SEO metadata' },
      { name: 'Flows', text: 'Forms, booking and request paths wired to your channels' },
      { name: 'Delivery', text: 'Performance and accessibility checks, static export, launch support' }
    ]
  },
  product: {
    chapter: '04 · The product',
    title: 'Then it goes live, on every screen.',
    body: 'The finished interface settles and the same product adapts to the phone in your hand. Try it: these controls drive the demo on the display.',
    demoLabel: 'Concept demo: a fictional ceramics studio, not a client project.',
    tabsLabel: 'Demo sections',
    pick: 'Pick a class',
    services: 'Explore our services'
  },
  work: {
    chapter: '05 · Work',
    eyebrow: 'Featured work',
    title: 'Real projects, brought on stage.',
    intro: 'From the website a customer first sees to the tools a team uses every day. Pick a project to bring it into focus.',
    allWork: 'See all work',
    indexLabel: 'Choose a project',
    caseStudy: 'View case study',
    liveSite: 'Visit live site',
    website: 'Website',
    app: 'Web app',
    surfaceLabel: 'Project surface',
    websiteCategory: 'Public website',
    appCategory: 'Operations web app',
    privateWorkspace: 'Private workspace',
    result: 'Result',
    previous: 'Previous project',
    next: 'Next project',
    feedback: 'Client feedback',
    worldNote: 'Scenery is conceptual artwork, not a photo of the client.',
    websiteAlt: (title: string) => `${title} website preview`,
    appAlt: (title: string) => `Anonymised preview of the ${title} web app`
  },
  start: {
    chapter: '06 · Your turn',
    eyebrow: 'Start a project',
    title: 'Two quick answers, and your project is already taking shape.',
    body: 'Pick what you are building and where you are starting from. We carry it straight into the contact form, so you do not have to explain it twice.',
    step1: 'What are we building?',
    step2: 'Where are you starting from?',
    cta: 'Start this project',
    idle: 'Choose both to shape your brief.',
    partial: 'One more answer.',
    ready: 'Brief ready:',
    note: 'Prefer to skip this?',
    skip: 'Go straight to the contact form',
    screenEmpty: 'Your project',
    screenHint: 'Choose what we are building'
  },
  screen: {
    blueprint: 'Wireframe',
    strata: ['Interface', 'Content', 'Flows', 'Delivery'],
    strataNotes: ['Components · responsive layout', 'EN / IT copy · SEO metadata', 'Booking request → your inbox', 'Static export · checks · launch'],
    concept: 'Concept demo'
  },
  demo: {
    nav: ['Classes', 'Studio', 'Visit'],
    book: 'Book a class',
    requestSeat: 'Request a seat',
    requested: 'Requested · demo only, nothing is sent',
    seats: 'seats left',
    views: {
      classes: {
        kicker: 'Ceramics studio',
        title: 'Shape something that lasts.',
        body: 'Small evening and weekend classes on the wheel, by hand and with glaze.',
        cards: [
          { title: 'Wheel throwing', meta: 'Tue & Thu · 2 h' },
          { title: 'Hand building', meta: 'Saturday · 3 h' },
          { title: 'Glazing', meta: 'Sunday · 2 h' }
        ]
      },
      studio: {
        kicker: 'The studio',
        title: 'Six wheels, one kiln, plenty of light.',
        body: 'Open studio hours for members and a weekly firing service for your own pieces.',
        cards: [
          { title: 'Open studio', meta: 'Mon – Fri' },
          { title: 'Firing service', meta: 'Weekly kiln' },
          { title: 'Membership', meta: 'Monthly' }
        ]
      },
      visit: {
        kicker: 'Visit',
        title: 'Come by for a cup of tea.',
        body: 'The shop and gallery are open Wednesday to Sunday, right next to the wheels.',
        cards: [
          { title: 'Opening hours', meta: 'Wed – Sun · 10 – 19' },
          { title: 'Shop', meta: 'Handmade pieces' },
          { title: 'Gallery', meta: 'A new show each month' }
        ]
      }
    } satisfies Record<DemoTab, DemoView>
  }
}

type Copy = typeof en

const it: Copy = {
  rail: { label: 'Capitoli della homepage', items: ['Idea', 'Design', 'Sviluppo', 'Prodotto', 'Lavori', 'Tocca a te'] },
  idea: {
    chapter: '01 · L’idea',
    eyebrow: 'Trasformiamo idee in prodotti digitali.',
    titleStart: 'Sviluppo web moderno per brand',
    titleEnd: 'ambiziosi.',
    body: 'Sviluppiamo siti e applicazioni web veloci e facili da mantenere con React e Next.js, con strategia, design e marketing a supporto del prodotto quando servono.',
    primary: 'Guarda i lavori',
    secondary: 'Prenota una call',
    points: ['Italiano e inglese', 'Dallo sviluppo al lancio', 'React / Next.js', 'Mercato europeo'],
    scroll: 'Scorri',
    trustedBy: 'Hanno scelto Nivello',
    viewProject: 'Vedi progetto',
    pauseLogos: 'Metti in pausa i loghi dei clienti',
    playLogos: 'Riprendi i loghi dei clienti'
  },
  design: {
    chapter: '02 · Design',
    title: 'Prima la struttura. Poi tutto ciò che la rende tua.',
    body: 'Layout, flussi e messaggi si decidono sul wireframe. Tipografia, fotografia e colore arrivano poi esattamente negli stessi punti, senza che nulla si sposti.',
    toggleLabel: 'Mostra la demo come',
    wireframe: 'Wireframe',
    visual: 'Design visivo',
    processTitle: 'Le stesse cinque fasi dietro ogni progetto',
    processLink: 'Scopri come lavoriamo'
  },
  engineering: {
    chapter: '03 · Sviluppo',
    title: 'Dietro l’interfaccia, un’architettura che regge.',
    body: 'Sviluppiamo con React e Next.js, organizzando contenuti, flussi e distribuzione perché il prodotto resti veloce e facile da modificare.',
    note: 'Architettura illustrativa. Ogni progetto prende la forma che gli serve.',
    strata: [
      { name: 'Interfaccia', text: 'Componenti responsive in React e Next.js' },
      { name: 'Contenuti', text: 'Pagine bilingui, testi strutturati e metadati SEO' },
      { name: 'Flussi', text: 'Form, prenotazioni e richieste collegate ai tuoi canali' },
      { name: 'Distribuzione', text: 'Controlli di performance e accessibilità, export statico, supporto al lancio' }
    ]
  },
  product: {
    chapter: '04 · Il prodotto',
    title: 'Poi va online, su ogni schermo.',
    body: 'L’interfaccia finita si assesta e lo stesso prodotto si adatta al telefono che hai in mano. Provala: questi controlli guidano la demo sul display.',
    demoLabel: 'Demo concettuale: uno studio di ceramica immaginario, non un progetto cliente.',
    tabsLabel: 'Sezioni della demo',
    pick: 'Scegli un corso',
    services: 'Scopri i nostri servizi'
  },
  work: {
    chapter: '05 · Lavori',
    eyebrow: 'Lavori selezionati',
    title: 'Progetti reali, portati in scena.',
    intro: 'Dal sito che un cliente vede per primo agli strumenti che un team usa ogni giorno. Scegli un progetto per metterlo a fuoco.',
    allWork: 'Vedi tutti i lavori',
    indexLabel: 'Scegli un progetto',
    caseStudy: 'Vedi il case study',
    liveSite: 'Visita il sito live',
    website: 'Sito',
    app: 'App web',
    surfaceLabel: 'Esperienza',
    websiteCategory: 'Sito pubblico',
    appCategory: 'Gestionale operativo',
    privateWorkspace: 'Spazio riservato',
    result: 'Risultato',
    previous: 'Progetto precedente',
    next: 'Progetto successivo',
    feedback: 'Feedback del cliente',
    worldNote: 'Lo scenario è un’illustrazione concettuale, non una foto del cliente.',
    websiteAlt: (title: string) => `Anteprima del sito ${title}`,
    appAlt: (title: string) => `Anteprima anonimizzata dell’app web ${title}`
  },
  start: {
    chapter: '06 · Tocca a te',
    eyebrow: 'Avvia un progetto',
    title: 'Due risposte veloci, e il progetto prende già forma.',
    body: 'Scegli cosa stai costruendo e da dove parti. Lo portiamo direttamente nel form di contatto, così non devi spiegarlo due volte.',
    step1: 'Cosa costruiamo?',
    step2: 'Da dove partiamo?',
    cta: 'Avvia questo progetto',
    idle: 'Scegli entrambe le opzioni per definire il brief.',
    partial: 'Manca una risposta.',
    ready: 'Brief pronto:',
    note: 'Preferisci saltare?',
    skip: 'Vai direttamente al form di contatto',
    screenEmpty: 'Il tuo progetto',
    screenHint: 'Scegli cosa costruiamo'
  },
  screen: {
    blueprint: 'Wireframe',
    strata: ['Interfaccia', 'Contenuti', 'Flussi', 'Distribuzione'],
    strataNotes: ['Componenti · layout responsive', 'Testi EN / IT · metadati SEO', 'Richiesta di prenotazione → la tua email', 'Export statico · controlli · lancio'],
    concept: 'Demo concettuale'
  },
  demo: {
    nav: ['Corsi', 'Studio', 'Visita'],
    book: 'Prenota un corso',
    requestSeat: 'Richiedi un posto',
    requested: 'Richiesto · solo demo, non viene inviato nulla',
    seats: 'posti liberi',
    views: {
      classes: {
        kicker: 'Studio di ceramica',
        title: 'Dai forma a qualcosa che dura.',
        body: 'Piccoli corsi serali e nel weekend: al tornio, a mano e con gli smalti.',
        cards: [
          { title: 'Tornio', meta: 'Mar e Gio · 2 h' },
          { title: 'Modellazione a mano', meta: 'Sabato · 3 h' },
          { title: 'Smaltatura', meta: 'Domenica · 2 h' }
        ]
      },
      studio: {
        kicker: 'Lo studio',
        title: 'Sei torni, un forno, tanta luce.',
        body: 'Orari di studio aperto per i soci e un servizio di cottura settimanale per i tuoi pezzi.',
        cards: [
          { title: 'Studio aperto', meta: 'Lun – Ven' },
          { title: 'Servizio cottura', meta: 'Forno settimanale' },
          { title: 'Iscrizione', meta: 'Mensile' }
        ]
      },
      visit: {
        kicker: 'Visita',
        title: 'Passa per una tazza di tè.',
        body: 'Negozio e galleria sono aperti dal mercoledì alla domenica, accanto ai torni.',
        cards: [
          { title: 'Orari', meta: 'Mer – Dom · 10 – 19' },
          { title: 'Negozio', meta: 'Pezzi fatti a mano' },
          { title: 'Galleria', meta: 'Una nuova mostra al mese' }
        ]
      }
    }
  }
}

export const realityCopy: Record<Locale, Copy> = { en, it }
export type RealityCopy = Copy
