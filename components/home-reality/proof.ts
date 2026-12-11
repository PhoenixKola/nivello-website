import type { Locale } from '@/lib/site'

export type ProofQuote = { slug: string; name: string; role: string; quote: string }

// Verbatim from the approved homepage feedback (components/home-classic/ProofSection.tsx).
export const proofQuotes: Record<Locale, ProofQuote[]> = {
  en: [
    {
      slug: 'rombo-nord',
      name: 'Eduard',
      role: 'Owner, Rombo Nord',
      quote: 'Nivello gave us a modern site and a clearer story. We finally feel proud to share the link with guests.'
    },
    {
      slug: 'le-camelie',
      name: 'The owners',
      role: 'Le Camelie, Genova',
      quote: 'Guests now see the rooms, the location and how to book in a few seconds. More of them book directly with us instead of asking first.'
    },
    {
      slug: 'gjergj-jozef-kola',
      name: 'Gjergj',
      role: 'Author',
      quote: 'Communication was clear, deadlines were respected, and every design choice had a reason behind it.'
    },
    {
      slug: 'consteam',
      name: 'The founders',
      role: 'Consteam',
      quote: 'Our services finally make sense on one page, for private clients and companies alike. Requests arrive with the details we need to quote.'
    },
    {
      slug: 'your-assist-in-italy',
      name: 'Davide',
      role: 'Founder, Your Assist in Italy',
      quote: 'Nivello made our services immediately clear. International clients now understand what we offer before even booking a call.'
    },
    {
      slug: 'progreen',
      name: 'Klajdi',
      role: 'Owner, ProGreen',
      quote: 'We asked for a landing page and a tool to run our sites, and both arrived working the way we actually work on site.'
    }
  ],
  it: [
    {
      slug: 'rombo-nord',
      name: 'Eduard',
      role: 'Titolare, Rombo Nord',
      quote: 'Nivello ci ha dato un sito moderno e una storia più chiara. Ora siamo felici di condividere il link con gli ospiti.'
    },
    {
      slug: 'le-camelie',
      name: 'I titolari',
      role: 'Le Camelie, Genova',
      quote: 'Ora gli ospiti vedono camere, posizione e come prenotare in pochi secondi. Sempre più persone prenotano direttamente, senza doverci scrivere prima.'
    },
    {
      slug: 'gjergj-jozef-kola',
      name: 'Gjergj',
      role: 'Autore',
      quote: 'Comunicazione chiara, rispetto delle scadenze e scelte di design sempre motivate.'
    },
    {
      slug: 'consteam',
      name: 'I fondatori',
      role: 'Consteam',
      quote: 'I nostri servizi finalmente si capiscono al primo sguardo, per privati e aziende. Le richieste arrivano già con i dettagli che ci servono per il preventivo.'
    },
    {
      slug: 'your-assist-in-italy',
      name: 'Davide',
      role: 'Fondatore, Your Assist in Italy',
      quote: 'Nivello ha reso chiari i nostri servizi in modo immediato. I clienti internazionali ora capiscono cosa facciamo prima ancora di prenotare una consulenza.'
    },
    {
      slug: 'progreen',
      name: 'Klajdi',
      role: 'Titolare, ProGreen',
      quote: 'Avevamo chiesto una landing page e uno strumento per seguire i cantieri: sono arrivati entrambi, e funzionano come lavoriamo davvero.'
    }
  ]
}
