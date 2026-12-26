import { Link } from 'react-router-dom';
import { LegalPage } from '@okjt/site';
import { LEGAL, contactLine } from '../../config/legal';

/**
 * The rules for community notes on the traditions guide, and what Naoa does
 * and doesn't stand behind: notes are contributors' own words, shown apart
 * from the guide, unchecked unless marked reviewed.
 */
export default function CommunityGuidelines() {
  const operator = LEGAL.registeredName || LEGAL.operator;
  const sections = [
    {
      id: 'what',
      title: 'What community notes are',
      body: (
        <>
          <p>The <Link to="/traditions">traditions guide</Link> is written by {LEGAL.product} from the sources listed on each page. Community notes are added by people signed in to {LEGAL.product}: what their family does, a correction, a step the guide is missing, or a community the guide doesn’t cover yet.</p>
          <p>Notes are shown below the guide, never inside it, and don’t change it. Readers vote on whether they agree; the votes show how many readers agree, not that a note is right.</p>
        </>
      ),
    },
    {
      id: 'disclaimer',
      title: 'Please use them with care',
      body: (
        <>
          <p>Community notes are the views of the people who wrote them. {operator} does not check them before they appear and makes no promise that any note is accurate, complete or right for your family. A note marked <em>Reviewed by Naoa</em> has been read by our team and judged worth considering for the guide; it is still not a guarantee.</p>
          <p>Customs differ between clans, sub-groups and families, and change over time. Before relying on any note — or on the guide itself — confirm the details with your elders and both families. Nothing here is legal advice: for the legal requirements of a customary marriage see the Marriage Act, 2014, or speak to the Registrar of Marriages.</p>
          <p>To the extent the law allows, {operator} is not responsible for any loss or offence arising from relying on community notes, and contributors are responsible for what they write.</p>
        </>
      ),
    },
    {
      id: 'sharing',
      title: 'What to share, and what not to',
      body: (
        <>
          <p>Please do:</p>
          <ul>
            <li>Write in your own words, and say where the custom applies — a clan, sub-group, area or family.</li>
            <li>Add a source when you have one: a book, an article, a recording.</li>
            <li>Be respectful of every community, including ones that do things differently from yours.</li>
          </ul>
          <p>Please don’t:</p>
          <ul>
            <li>Share anything meant to stay within a family, a clan’s elders or an initiated group. Some rites are not for the public, and communities may ask us to remove them.</li>
            <li>Name, describe or share details of real people, families or weddings.</li>
            <li>Post anything hateful, mocking, sexual or threatening, or anything that advertises a business.</li>
            <li>Copy other people’s writing.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'name',
      title: 'Your name and your data',
      body: (
        <>
          <p>Readers see only your first name, the word “contributor” and when you added the note. Your full name, email and account details are never shown. Your votes and reports are not shown to other readers, and only our moderators can see who reported a note.</p>
          <p>You can remove your own notes at any time. If you delete your account, your notes stay without your name, and your votes still count. See the <Link to="/privacy">privacy policy</Link> for more.</p>
        </>
      ),
    },
    {
      id: 'licence',
      title: 'Permission to show your note',
      body: (
        <p>You keep the rights to what you write. By adding a note you let {operator} show it on {LEGAL.site} and use what it says to improve the traditions guide, rewritten in our own words, without payment. You confirm you are free to share it.</p>
      ),
    },
    {
      id: 'moderation',
      title: 'How notes are moderated',
      body: (
        <>
          <p>Anyone signed in can report a note. When three different people report the same note, it is hidden until our team has looked at it. Our team may hide, restore or mark a note as reviewed at any time, and may remove notes that break these guidelines without notice.</p>
          <p>To ask for a note to be removed — for example because it shares something sacred or private, or concerns you — write to us {contactLine()}, with a link to the page and a short description of the note.</p>
        </>
      ),
    },
  ];

  return (
    <LegalPage
      title="Community guidelines"
      intro={<>How community notes on the {LEGAL.product} traditions guide work: what you can share, how notes are shown and moderated, and how far to rely on them.</>}
      sections={sections}
    />
  );
}
