import { Link } from 'react-router-dom';
import { LegalPage } from '@okjt/site';
import { LEGAL, contactLine } from '../../config/legal';

/**
 * Naoa's privacy policy. Written for Kenya's Data Protection Act, 2019:
 * couples and planners decide about their guests' data (controllers);
 * Naoa keeps it for them (processor) and decides about its own customers'.
 */
export default function Privacy() {
  const operator = LEGAL.registeredName || LEGAL.operator;
  const sections = [
    {
      id: 'who',
      title: 'Who we are, and whose data this is',
      body: (
        <>
          <p>{LEGAL.product} is run by {operator}{LEGAL.address ? `, ${LEGAL.address}` : ''}, in {LEGAL.country}. In this policy “we” means {operator}.</p>
          <p>Naoa holds two kinds of personal data, and the responsibility for each is different:</p>
          <ul>
            <li><strong>Your account</strong> — the details of couples, planners and their collaborators who sign in to Naoa. For these we decide how the data is used: we are the <em>data controller</em>.</li>
            <li><strong>Wedding data</strong> — the guests, RSVPs, messages, photos and other content a couple or planner adds to their wedding. The couple or planner decides what is collected and why: they are the controller, and we keep and process it on their behalf as their <em>data processor</em>. Guests with questions about their details should first contact the couple or planner who invited them.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'collect',
      title: 'What we collect',
      body: (
        <>
          <p><strong>About account holders:</strong> your name, email address and password (stored only as a secure hash); your account type and, for planners, your business name; the weddings you have access to and your role in each; two-step verification settings if you turn them on; and records of plan payments (see below).</p>
          <p><strong>About guests, as entered by a couple or planner or by the guest:</strong> name, email address and phone number; RSVP replies, plus-ones, dietary notes and messages; table and check-in details; song requests, guestbook entries and photos shared to the gallery; travel details a guest chooses to add, such as flight numbers and uploaded tickets; and, only if the guest chooses to share it, their approximate location for travel-time features.</p>
          <p><strong>Community notes on the traditions guide:</strong> what you write, the community and step it is about, your votes and any reports you make. Readers see only your first name, “contributor” and the date; our moderators can see who wrote or reported a note. See the <Link to="/community-guidelines">community guidelines</Link>.</p>
          <p><strong>Payments:</strong> payments are made through Paystack. We receive and keep the payment reference, amount, currency, date and method type (for example card or M-Pesa). We never see or store card numbers, PINs or mobile-money passwords.</p>
          <p><strong>Technical data:</strong> server logs (IP address, browser, the pages and actions requested, errors) kept to run and secure the service, and a record of who changed what in a wedding’s dashboard so collaborators can see and undo changes.</p>
        </>
      ),
    },
    {
      id: 'use',
      title: 'How we use it, and why we may',
      body: (
        <>
          <ul>
            <li><strong>To provide Naoa</strong> — accounts, wedding websites, invitations, RSVPs, seating, check-in and the other features you use. This is necessary to perform our contract with you.</li>
            <li><strong>To process wedding data for couples and planners</strong>, only on their instructions and only to provide the features they use.</li>
            <li><strong>To take payment and keep financial records</strong>, as the contract and the law require.</li>
            <li><strong>To send service emails</strong> — sign-in and invitation links, receipts and important changes. Invitations and RSVP emails to guests are sent on the couple’s or planner’s behalf.</li>
            <li><strong>To keep Naoa secure and working</strong>, prevent abuse and fix problems — our legitimate interest in running a safe service.</li>
          </ul>
          <p>We do not sell personal data, do not use it for advertising, and do not use wedding data for any purpose of our own.</p>
        </>
      ),
    },
    {
      id: 'access',
      title: 'Who can see wedding data',
      body: (
        <>
          <p>A wedding’s data is visible only to the people its owners have invited to that wedding. Weddings are kept separate from each other: one wedding’s people cannot see another’s.</p>
          <p>A wedding’s public website shows only what its owners choose to publish, and nothing is public until they publish it. Guest lists, RSVPs, contact details and messages stay in the private dashboard.</p>
          <p>Our own staff do not browse weddings’ content. Our administration tools show only account details, counts and payment records. We would access a wedding’s content only if its owners ask us to for support, or where the law requires it.</p>
        </>
      ),
    },
    {
      id: 'share',
      title: 'Service providers we use',
      body: (
        <>
          <p>We share data only with providers that help us run Naoa, and only what each needs:</p>
          <ul>
            <li><strong>Hosting</strong> — our servers, where the database and uploaded files are kept.</li>
            <li><strong>Paystack</strong> — to take card and M-Pesa payments for plans.</li>
            <li><strong>Our email delivery provider</strong> — to deliver sign-in, invitation, RSVP and receipt emails.</li>
            <li><strong>Aviationstack</strong> — receives a flight number and date when a guest’s flight status is looked up.</li>
            <li><strong>Spotify</strong> — receives song search words when someone searches for a song request.</li>
            <li><strong>WhatsApp (Meta)</strong> — only when a guest asks for a reminder to RSVP on WhatsApp: receives their number and the message.</li>
            <li><strong>Google Translate</strong> — receives website text a couple chooses to translate (not guest details).</li>
            <li><strong>Open-Meteo</strong> (weather) and <strong>Google Fonts</strong> — may see the visitor’s IP address when a page loads.</li>
            <li><strong>Unsplash</strong> — serves the photographs on Naoa’s own pages (not wedding websites), so may see the visitor’s IP address when those pages load.</li>
          </ul>
          <p>Some of these providers process data outside Kenya. Where they do, we rely on the safeguards Kenya’s Data Protection Act requires for transfers. We may also disclose data where the law requires it.</p>
        </>
      ),
    },
    {
      id: 'retention',
      title: 'How long we keep it',
      body: (
        <>
          <ul>
            <li><strong>Accounts</strong> are kept while they are in use. When an account is closed we delete it, except for payment records we must keep by law.</li>
            <li><strong>Weddings</strong> are kept until their owners delete them or ask us to. After the event a wedding may be archived — its website closed — and we will tell its owners before deleting an archived wedding.</li>
            <li><strong>Backups</strong> are kept for up to 14 days, so deleted data leaves our backups within 14 days.</li>
            <li><strong>Payment records</strong> are kept for as long as tax and accounting law requires.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'security',
      title: 'Security',
      body: (
        <p>Connections to Naoa are encrypted, passwords are hashed, two-step verification is available for every account, and each wedding’s data is separated from every other wedding’s. Access is limited to what each person’s role needs. No system is perfectly secure; if a breach affects your personal data we will notify you and the Data Protection Commissioner as the law requires.</p>
      ),
    },
    {
      id: 'rights',
      title: 'Your rights',
      body: (
        <>
          <p>Under Kenya’s Data Protection Act you may ask to be informed about how your data is used, to see a copy of it, to correct it, to have it deleted, to object to its use, and to receive it in a format you can take elsewhere.</p>
          <p>Account holders can change most details and delete weddings from their dashboard, or contact us {contactLine()}. Guests should contact the couple or planner who invited them; we will help them respond. We will answer within the time the law allows.</p>
          <p>If you are unhappy with how your data is handled you can complain to the Office of the Data Protection Commissioner (<a href="https://www.odpc.go.ke" target="_blank" rel="noopener noreferrer" className="underline">odpc.go.ke</a>).</p>
        </>
      ),
    },
    {
      id: 'cookies',
      title: 'Cookies and storage in your browser',
      body: (
        <p>Naoa does not use advertising or tracking cookies. Your browser stores a sign-in token so you stay signed in, your answer to the cookie notice, and a few interface preferences (such as whether you’ve seen the dashboard tour). Clearing your browser’s storage removes them.</p>
      ),
    },
    {
      id: 'children',
      title: 'Children',
      body: <p>Accounts are for people aged 18 or over. Couples and planners who add children as guests are responsible for having their parents’ or guardians’ agreement.</p>,
    },
    {
      id: 'changes',
      title: 'Changes and contact',
      body: (
        <p>We will update this policy when Naoa changes and show the date at the top; for significant changes we will tell account holders by email first. Questions about this policy or your data: contact {operator} {contactLine()}. See also our <Link to="/terms" className="underline">terms of service</Link>.</p>
      ),
    },
  ];

  return (
    <LegalPage
      title="Privacy policy"
      intro={<>This policy explains what personal data {LEGAL.product} ({LEGAL.site}) holds, why, who can see it, and the choices you have — for account holders and for wedding guests.</>}
      sections={sections}
    />
  );
}
