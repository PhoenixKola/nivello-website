import type { Metadata } from 'next'
import LegalPage from '@/components/LegalPage'
import { pageSeo } from '@/lib/seo'

export const metadata: Metadata = pageSeo.privacy

export default function PrivacyPage() {
  return (
    <LegalPage
      locale="en"
      kind="privacy"
      label="Privacy Policy"
      title="How we treat your data."
      intro="A clear overview of the information we collect, why we use it, and the choices available to you."
    >
      <p>
        Nivello respects the privacy of visitors and clients and is committed to protecting the personal data collected through this website and in the context of project collaborations. Last updated: 22 December 2026.
      </p>

      <section>
        <h2>1. Who is responsible</h2>
        <p>
          The data controller is Nivello. For any question about your data, or to exercise your rights, write to <a href="mailto:office@nivello.it">office@nivello.it</a>. Our company details are listed in the <a href="/imprint/">Imprint</a>.
        </p>
      </section>

      <section>
        <h2>2. Personal data we collect</h2>
        <ul>
          <li>what you send through the contact form: name, email, company, project type, budget, timing, deadline, your message and, if you used it, the project starting point you selected</li>
          <li>data exchanged by email when discussing potential or ongoing projects</li>
          <li>aggregate, cookieless usage statistics about how the site is visited (see section 5)</li>
          <li>publicly available business contact details of companies we may offer our services to (see section 6)</li>
        </ul>
      </section>

      <section>
        <h2>3. Purposes and legal bases</h2>
        <ul>
          <li>replying to your enquiry and preparing proposals you ask for: steps taken at your request before a contract (Art. 6(1)(b) GDPR)</li>
          <li>carrying out a project we agree on, including its communication and documentation: performance of a contract (Art. 6(1)(b) GDPR)</li>
          <li>invoicing, accounting and other legal duties: legal obligation (Art. 6(1)(c) GDPR)</li>
          <li>aggregate website statistics and business-to-business outreach: our legitimate interest in understanding how the site is used and in presenting our services to businesses (Art. 6(1)(f) GDPR)</li>
        </ul>
        <p>We do not sell your data and we do not use it for profiling or automated decisions.</p>
      </section>

      <section>
        <h2>4. Who receives the data</h2>
        <ul>
          <li>Formspree, Inc. delivers contact form submissions to us by email. Formspree is based in the United States, so the data is transferred outside the European Union under the safeguards required by Chapter V GDPR, as set out in Formspree&apos;s data processing terms.</li>
          <li>A copy of each submission is kept in Nivello&apos;s private, access-controlled inbox, hosted with our web hosting provider in the European Union.</li>
          <li>Our email and hosting providers process data on our behalf to run these services.</li>
          <li>Public authorities, only when the law requires it.</li>
        </ul>
      </section>

      <section>
        <h2>5. Website statistics, cookies and storage</h2>
        <p>
          This website does not use advertising, profiling or third-party tracking cookies. To understand how pages are used we run our own first-party, aggregate statistics: a random identifier is kept in your browser&apos;s session storage only for the current tab and is deleted when you close it. IP addresses are not stored for statistics (an approximate country is looked up on our own server and only the country is kept), and we do not combine this data with other sources. If your browser sends Do Not Track or Global Privacy Control, no statistics are collected. Details are in the <a href="/cookie-policy/">Cookie Policy</a>.
        </p>
      </section>

      <section>
        <h2>6. Business research from public sources</h2>
        <p>
          To find businesses that may benefit from our services, we collect business information that companies publish themselves, such as their name, address, phone number, website and public listing details on Google Maps and on their own websites. The research runs on GitHub, Inc. infrastructure, which may involve processing in the United States. We use this information only to contact businesses about our services, and you can object at any time by writing to <a href="mailto:office@nivello.it">office@nivello.it</a>: we will then delete your details and not contact you again.
        </p>
      </section>

      <section>
        <h2>7. How long we keep data</h2>
        <p>
          Enquiries and project correspondence are kept for as long as the conversation or the collaboration lasts and for a reasonable period afterwards. Accounting and invoicing records are kept for ten years, as Italian law requires. Business research records are deleted as soon as you object. We use appropriate technical and organisational measures to protect the data against unauthorised access, alteration, disclosure or deletion.
        </p>
      </section>

      <section>
        <h2>8. Your rights</h2>
        <p>Under the GDPR you have the right to:</p>
        <ul>
          <li>access the personal data we hold about you</li>
          <li>request correction or deletion of your data</li>
          <li>restrict processing, or object to processing based on our legitimate interest, including direct outreach</li>
          <li>withdraw consent at any time, where processing is based on consent</li>
          <li>request portability of the data you provided to us</li>
          <li>lodge a complaint with a supervisory authority; in Italy this is the Garante per la protezione dei dati personali (<a href="https://www.garanteprivacy.it" rel="noopener noreferrer">garanteprivacy.it</a>)</li>
        </ul>
        <p>
          To exercise these rights, contact us at <a href="mailto:office@nivello.it">office@nivello.it</a>.
        </p>
      </section>

      <section>
        <h2>9. Updates to this policy</h2>
        <p>
          This privacy policy may be updated to reflect changes in legislation or in how we work. The current version is the one published on this page, with the date shown at the top.
        </p>
      </section>
    </LegalPage>
  )
}
