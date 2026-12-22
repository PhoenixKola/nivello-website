import type { Metadata } from 'next'
import LegalPage from '@/components/LegalPage'
import { pageSeo } from '@/lib/seo'

export const metadata: Metadata = pageSeo.privacyIt

export default function PrivacyPageIt() {
  return (
    <LegalPage
      locale="it"
      kind="privacy"
      label="Privacy Policy"
      title="Come trattiamo i tuoi dati."
      intro="Una panoramica chiara dei dati che raccogliamo, del motivo per cui li utilizziamo e delle scelte a tua disposizione."
    >
      <p>
        Nivello rispetta la privacy di visitatori e clienti e si impegna a proteggere i dati personali raccolti tramite questo sito e nell&apos;ambito delle collaborazioni professionali. Ultimo aggiornamento: 22 dicembre 2026.
      </p>

      <section>
        <h2>1. Titolare del trattamento</h2>
        <p>
          Il titolare del trattamento è Nivello. Per qualsiasi domanda sui tuoi dati, o per esercitare i tuoi diritti, scrivi a <a href="mailto:office@nivello.it">office@nivello.it</a>. I dati aziendali sono riportati nelle <a href="/it/note-legali/">Note legali</a>.
        </p>
      </section>

      <section>
        <h2>2. Dati personali che raccogliamo</h2>
        <ul>
          <li>ciò che invii tramite il form di contatto: nome, email, azienda, tipo di progetto, budget, tempistiche, scadenza, il tuo messaggio e, se l&apos;hai usato, il punto di partenza del progetto che hai scelto</li>
          <li>i dati scambiati via email durante la valutazione o lo svolgimento di un progetto</li>
          <li>statistiche aggregate e senza cookie sull&apos;uso del sito (vedi il punto 5)</li>
          <li>i recapiti aziendali pubblicamente disponibili di imprese a cui potremmo proporre i nostri servizi (vedi il punto 6)</li>
        </ul>
      </section>

      <section>
        <h2>3. Finalità e basi giuridiche</h2>
        <ul>
          <li>rispondere alla tua richiesta e preparare le proposte che ci chiedi: misure precontrattuali adottate su tua richiesta (art. 6, par. 1, lett. b GDPR)</li>
          <li>svolgere il progetto concordato, comprese comunicazioni e documentazione: esecuzione di un contratto (art. 6, par. 1, lett. b GDPR)</li>
          <li>fatturazione, contabilità e altri obblighi di legge: obbligo legale (art. 6, par. 1, lett. c GDPR)</li>
          <li>statistiche aggregate del sito e contatti commerciali tra imprese: nostro legittimo interesse a capire come viene usato il sito e a presentare i nostri servizi alle aziende (art. 6, par. 1, lett. f GDPR)</li>
        </ul>
        <p>Non vendiamo i tuoi dati e non li usiamo per profilazione o decisioni automatizzate.</p>
      </section>

      <section>
        <h2>4. A chi vengono comunicati i dati</h2>
        <ul>
          <li>Formspree, Inc. ci recapita via email le richieste inviate dal form di contatto. Formspree ha sede negli Stati Uniti: i dati vengono quindi trasferiti fuori dall&apos;Unione europea con le garanzie richieste dal Capo V del GDPR, come previsto dalle condizioni sul trattamento dei dati di Formspree.</li>
          <li>Una copia di ogni richiesta è conservata nella casella privata e ad accesso controllato di Nivello, ospitata presso il nostro fornitore di hosting nell&apos;Unione europea.</li>
          <li>I nostri fornitori di email e hosting trattano i dati per nostro conto per far funzionare questi servizi.</li>
          <li>Le autorità pubbliche, solo quando la legge lo richiede.</li>
        </ul>
      </section>

      <section>
        <h2>5. Statistiche del sito, cookie e memorizzazione</h2>
        <p>
          Questo sito non utilizza cookie pubblicitari, di profilazione o di tracciamento di terze parti. Per capire come vengono usate le pagine utilizziamo statistiche proprietarie e aggregate: un identificativo casuale resta nella memoria di sessione del browser solo per la scheda corrente e viene eliminato quando la chiudi. Gli indirizzi IP non vengono memorizzati per le statistiche (il paese approssimativo viene ricavato sul nostro server e conserviamo solo quello) e non combiniamo questi dati con altre fonti. Se il tuo browser invia Do Not Track o Global Privacy Control, non raccogliamo statistiche. I dettagli sono nella <a href="/it/cookie-policy/">Cookie policy</a>.
        </p>
      </section>

      <section>
        <h2>6. Ricerca di aziende da fonti pubbliche</h2>
        <p>
          Per individuare aziende che potrebbero trarre vantaggio dai nostri servizi raccogliamo informazioni che le imprese pubblicano esse stesse, come nome, indirizzo, telefono, sito web e dati della scheda pubblica su Google Maps e sui loro siti. La ricerca viene eseguita su infrastruttura di GitHub, Inc., che può comportare un trattamento negli Stati Uniti. Usiamo queste informazioni solo per contattare le aziende riguardo ai nostri servizi e puoi opporti in qualsiasi momento scrivendo a <a href="mailto:office@nivello.it">office@nivello.it</a>: cancelleremo i tuoi dati e non ti contatteremo più.
        </p>
      </section>

      <section>
        <h2>7. Per quanto tempo conserviamo i dati</h2>
        <p>
          Le richieste e la corrispondenza di progetto sono conservate per la durata della conversazione o della collaborazione e per un periodo ragionevole successivo. Le scritture contabili e le fatture sono conservate per dieci anni, come richiesto dalla legge italiana. I dati raccolti per la ricerca di aziende vengono cancellati non appena ti opponi. Adottiamo misure tecniche e organizzative adeguate per proteggere i dati da accessi non autorizzati, modifiche, divulgazione o cancellazione.
        </p>
      </section>

      <section>
        <h2>8. I tuoi diritti</h2>
        <p>In base al GDPR hai il diritto di:</p>
        <ul>
          <li>accedere ai dati personali che conserviamo su di te</li>
          <li>chiederne la rettifica o la cancellazione</li>
          <li>limitare il trattamento, oppure opporti al trattamento basato sul nostro legittimo interesse, compresi i contatti commerciali diretti</li>
          <li>revocare il consenso in qualsiasi momento, quando il trattamento si basa sul consenso</li>
          <li>chiedere la portabilità dei dati che ci hai fornito</li>
          <li>proporre reclamo al Garante per la protezione dei dati personali (<a href="https://www.garanteprivacy.it" rel="noopener noreferrer">garanteprivacy.it</a>)</li>
        </ul>
        <p>
          Per esercitare questi diritti scrivici a <a href="mailto:office@nivello.it">office@nivello.it</a>.
        </p>
      </section>

      <section>
        <h2>9. Aggiornamenti di questa informativa</h2>
        <p>
          Questa informativa può essere aggiornata per riflettere modifiche normative o del nostro modo di lavorare. La versione valida è quella pubblicata in questa pagina, con la data indicata in alto.
        </p>
      </section>
    </LegalPage>
  )
}
