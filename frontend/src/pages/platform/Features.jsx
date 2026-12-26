import { SiteLayout, PhotoHero, Container, PillLink, SectionHeading, SectionNav, SECTION_OFFSET, FeatureGroup } from '@okjt/site';
import { FEATURE_GROUPS } from '../../config/marketing';
import { ADMIN_MODULES } from '../../utils/adminModules';
import { usePlaces } from '../../hooks/useSitePhotos';

/** The dashboard's pages, named the way a guest-list-and-gifts person would name them. */
const PLAIN = {
  dashboard: 'An overview of everything',
  tasks: 'To-do list, with reminders',
  budget: 'Budget and spending',
  rsvps: 'Replies and messages',
  seating: 'Seating plan',
  design: 'Invitation designer',
  content: 'Your words, in every language',
  modules: 'What guests can see',
  gallery: 'Photo gallery',
  schedule: 'Order of the day',
  faqs: 'Questions and answers',
  guestbook: 'Wishes from guests',
  enquiries: 'Guests’ questions',
  analytics: 'Who’s coming, in numbers',
  checkin: 'Welcome at the gate',
  emails: 'The wording of your emails',
  test: 'Try it on yourself first',
  users: 'People helping you',
  backups: 'Safe copies',
};

/** Every Naoa feature, in depth. */
export default function Features() {
  const place = usePlaces();
  const toolCount = FEATURE_GROUPS.reduce((n, g) => n + g.features.length, 0);
  return (
    <SiteLayout overlay>
      <PhotoHero
        image={place('featuresHero')}
        position="center 85%"
        eyebrow="Features"
        title="Everything inside Naoa"
        text={`From the first name on your guest list to the last guest through the gate — here is everything Naoa does for you, ${toolCount} things in all, with the screens where it happens.`}
      >
        <PillLink to="/sign-up" variant="light" size="lg">Create your wedding</PillLink>
        <PillLink to="/for-couples" variant="glass" size="lg" arrow>Follow a couple’s journey</PillLink>
      </PhotoHero>

      <SectionNav label="Feature areas" sections={[...FEATURE_GROUPS.map((g) => ({ id: g.id, label: g.eyebrow })), { id: 'dashboard', label: 'The whole dashboard' }]} />
      {FEATURE_GROUPS.map((group, i) => <FeatureGroup key={group.id} group={group} index={i} />)}

      <section id="dashboard" className={`${SECTION_OFFSET} py-24`}>
        <Container>
          <div className="rounded-[2rem] bg-panel p-8 text-white sm:p-12 lg:p-16">
            <SectionHeading light align="left" eyebrow="Behind the scenes" title={`${ADMIN_MODULES.length} helpers, one sign-in`} text="Everything you’ll find once you sign in — on every wedding." />
            <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {ADMIN_MODULES.map((module) => (
                <li key={module.key} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/80">{PLAIN[module.key] || module.label}</li>
              ))}
            </ul>
          </div>
        </Container>
      </section>
    </SiteLayout>
  );
}
