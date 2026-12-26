import { Link } from 'react-router-dom';
import { LegalPage } from '@okjt/site';
import { LEGAL, contactLine } from '../../config/legal';

/** Naoa's terms of service: the agreement between Naoa and its account holders. */
export default function Terms() {
  const operator = LEGAL.registeredName || LEGAL.operator;
  const sections = [
    {
      id: 'agreement',
      title: 'The agreement',
      body: (
        <>
          <p>These terms are an agreement between you and {operator} (“we”), which runs {LEGAL.product} at {LEGAL.site}. By creating an account you accept them. If you sign up for a business — for example as a wedding planner — you accept them on its behalf and confirm you may do so.</p>
          <p>You must be at least 18 to hold an account.</p>
        </>
      ),
    },
    {
      id: 'service',
      title: 'What Naoa provides',
      body: (
        <p>Naoa is a wedding planning service: a dashboard to manage guests, RSVPs, invitations, seating, check-in and more, and a wedding website for your guests. We may improve, change or remove features over time; we will tell you before removing something you rely on.</p>
      ),
    },
    {
      id: 'accounts',
      title: 'Your account and the people you invite',
      body: (
        <>
          <ul>
            <li>Keep your sign-in details safe and tell us at once if you think someone else has used them. We recommend turning on two-step verification.</li>
            <li>You may invite collaborators to a wedding and, on a planner account, staff to your team. You are responsible for what they do with the access you give them, and for removing access they should no longer have.</li>
            <li>Each wedding has one or more owners, who control its people, its content and whether its website is published.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'content',
      title: 'Your content and your guests’ data',
      body: (
        <>
          <p>The content you add — text, photos, guest lists and messages — stays yours. You give us permission to store, display and process it only as needed to run Naoa for you, including showing your published website to visitors.</p>
          <p>When you add guests’ personal data you decide what is collected and why: you are responsible for having a proper reason to use it, for telling your guests how it will be used, and for answering their requests about it. We process it for you as described in our <Link to="/privacy" className="underline">privacy policy</Link>.</p>
          <p>Don’t upload anything you don’t have the right to share, or that is unlawful, hateful, or infringes anyone’s rights. We may remove content or suspend a wedding that breaks these terms.</p>
          <p>Notes you add to the traditions guide are public and follow our <Link to="/community-guidelines" className="underline">community guidelines</Link>, which explain how they are shown and moderated and that we don’t check them for accuracy.</p>
        </>
      ),
    },
    {
      id: 'acceptable-use',
      title: 'Acceptable use',
      body: (
        <ul>
          <li>Use Naoa for planning real events, not for spam, bulk unsolicited messages or any unlawful purpose.</li>
          <li>Don’t try to reach weddings or accounts you weren’t given, break Naoa’s security, or overload it.</li>
          <li>Don’t resell or copy the service without our written agreement.</li>
        </ul>
      ),
    },
    {
      id: 'plans',
      title: 'Plans, payment and refunds',
      body: (
        <>
          <p>Some features or limits (such as the number of guests, collaborators or weddings) depend on your plan. Prices are shown before you pay and are charged through Paystack, by card or M-Pesa.</p>
          <ul>
            <li><strong>One-off plans</strong> last for the wedding they’re bought for.</li>
            <li><strong>Monthly plans</strong> last for the period paid for and are renewed by paying again; when a period ends without renewal the account returns to the free plan. Nothing is deleted — you just can’t add beyond the free plan’s limits until you renew.</li>
            <li>If a payment fails or doesn’t match the amount due, no plan is activated.</li>
            <li>If something went wrong with a payment, contact us {contactLine()} within 14 days and we will look at a refund fairly, in line with Kenyan consumer law.</li>
          </ul>
          <p>While Naoa is in its free trial, accounts can use every feature within the trial limits shown on the pricing page. We will tell account holders before any charges apply to them.</p>
        </>
      ),
    },
    {
      id: 'ending',
      title: 'Suspension and ending your account',
      body: (
        <>
          <p>You can stop using Naoa at any time and ask us to delete your account and weddings.</p>
          <p>We may suspend a wedding or an account that breaks these terms, puts others at risk, or for a payment dispute, and will tell you why when we can. A suspended wedding’s data is kept, not deleted, while the issue is resolved.</p>
          <p>Weddings may be archived after the event. We will tell owners before deleting an archived wedding so they can save what they want to keep.</p>
        </>
      ),
    },
    {
      id: 'availability',
      title: 'Availability and responsibility',
      body: (
        <>
          <p>We work to keep Naoa available and your data safe, and keep regular backups, but we can’t promise the service will never be interrupted. Keep your own copy of anything essential, such as your final guest list, close to the day — you can export it from your dashboard.</p>
          <p>As far as the law allows, we are not liable for indirect losses, and our total liability to you is limited to the amount you paid us in the 12 months before the claim. Nothing in these terms limits rights you have as a consumer that the law says can’t be limited.</p>
        </>
      ),
    },
    {
      id: 'changes',
      title: 'Changes to these terms',
      body: <p>We may update these terms. We will show the date at the top, and tell account holders by email at least 14 days before a significant change takes effect. If you keep using Naoa after that, the new terms apply.</p>,
    },
    {
      id: 'law',
      title: 'Law and contact',
      body: <p>These terms are governed by the laws of {LEGAL.country}, and the courts of {LEGAL.country} decide any dispute we can’t settle together. Questions: contact {operator} {contactLine()}.</p>,
    },
  ];

  return (
    <LegalPage
      title="Terms of service"
      intro={<>These terms cover using {LEGAL.product} as a couple, a wedding planner or someone they invite to help. Guests who only visit a wedding website or RSVP don’t need an account; how their details are handled is in the <Link to="/privacy" className="underline">privacy policy</Link>.</>}
      sections={sections}
    />
  );
}
