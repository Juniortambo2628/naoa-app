import { KENYAN_LANGUAGES, LANGUAGES } from './languages';
import { TRADITIONS } from './traditions';

/** Ceremonies the planning wizard can turn into events, across every community. */
export const CEREMONY_COUNT = TRADITIONS.reduce((n, t) => n + t.stages.filter((stage) => stage.event).length, 0);

/**
 * Words and pictures for Naoa's own (marketing) pages: the landing page,
 * Features, the couple and planner journeys, and the footer. Kept here so the
 * pages stay layout-only and the same feature is never described two ways.
 */

/**
 * Photography: Naoa's own pictures in public/marketing/photos, each saved at
 * 2000 px and as a 900 px `-sm` copy for small places. Keyed by file name;
 * the value is its description for screen readers. Most come from ChatGPT and
 * Gemini, a few from Canva. docs/marketing-image-prompts.md has the prompts.
 */
export const PHOTOS = {
  'couple-1': 'A bride and groom walking a jacaranda-lined path at sunset',
  'couple-2': 'A bride and groom walking hand in hand above the city at golden hour',
  'couple-3': 'A bride and groom walking a garden path at sunset',
  'couple-mobile-1': 'A bride and groom walking a jacaranda-lined path at sunset',
  'couple-mobile-2': 'A bride and groom walking together under jacaranda blossom',
  'newlyweds-1': 'Newlyweds leaving their ceremony as family throw petals',
  'newlyweds-2': 'Newlyweds laughing as guests shower them with petals outside the church',
  'newlyweds-3': 'Newlyweds leaving a stone chapel, family cheering on both sides',
  'aisle-1': 'A bride and groom walking up the aisle under an acacia tree',
  'aisle-2': 'A bride and groom walking up the aisle past their guests, under an acacia',
  'guests-1': 'Family and friends sharing a meal at a long reception table',
  'guests-2': 'Guests of all ages around a long table under the trees',
  'guests-3': 'A long outdoor table of guests mid-meal, with the hills behind',
  'phone-1': 'A guest filming the couple’s first dance on her phone',
  'phone-2': 'A guest filming the first dance on her phone under string lights',
  'planning-1': 'A bride and her mother planning at a laptop',
  'planning-2': 'A mother and daughter laughing over the wedding plans at a laptop',
  'planning-3': 'Three planners working through a wedding together at a laptop',
  'team-1': 'A team of planners working through a mood board',
  'desk-1': 'A laptop, notebook and coffee on a planner’s desk',
  'desk-2': 'A planner’s desk: laptop, photos, a leather notebook and fabric swatches',
  'desk-3': 'A laptop open on a wooden desk among bangles, kitenge and flowers',
  'ceremony-1': 'An outdoor ceremony set up above the Rift Valley',
  'ceremony-2': 'Rows of seats and a flower arch on the edge of the Rift Valley at sunset',
  'longTable-1': 'A reception table lit by lanterns and candles',
  'longTable-2': 'A long reception table under lanterns in the trees at dusk',
  'tableNumber-1': 'A place setting with a kitenge napkin and a table number card',
  'tableNumber-2': 'A place setting with a kitenge napkin and a name card',
  'tableNumber-3': 'A candlelit place setting with a kitenge napkin',
  'stationery-1': 'Wedding invitations with a beaded kitenge band',
  'stationery-2': 'Invitations and envelopes tied with a kitenge ribbon and dried flowers',
  'stationery-3': 'A monogrammed invitation with a beaded kitenge band',
  'dance-1': 'The couple dancing and laughing among their guests',
  'dance-2': 'Guests dancing around the newlyweds at the reception',
  'dance-3': 'Family dancing with the bride and groom',
  'beadwork-1': 'Two families gathered under a tree for a traditional ceremony',
  'beadwork-2': 'Elders and both families seated under a great tree for the marriage talks',
  'beadwork-3': 'Families seated in a circle under a tree, gifts on a mat between them',
};

/** How many pictures each community has: `tradition-<slug>-<n>`, the first for its card. */
const TRADITION_PHOTOS = {
  kikuyu: 1, luo: 3, luhya: 3, kalenjin: 3, kamba: 2, kisii: 2, meru: 2, mijikenda: 4, taita: 2, swahili: 3,
  somali: 3, borana: 2, maasai: 3, samburu: 2, turkana: 1, rendille: 2, teso: 1, pokot: 2, kuria: 1, 'kenyan-asian': 2,
};
for (const [slug, count] of Object.entries(TRADITION_PHOTOS)) {
  for (let n = 1; n <= count; n += 1) PHOTOS[`tradition-${slug}-${n}`] = '';
}

/** A community's pictures, card picture first. */
export const traditionPhotos = (slug) => Array.from({ length: TRADITION_PHOTOS[slug] ?? 0 }, (_, i) => `tradition-${slug}-${i + 1}`);

/**
 * Which picture goes where. No picture appears twice on a page (a test checks);
 * a list cross-fades through its pictures.
 */
export const PLACES = {
  homeHero: ['couple-2', 'couple-1'],
  homeHeroPhone: ['couple-mobile-2', 'couple-mobile-1'],
  homeGuests: 'guests-2',
  homeInvitations: 'stationery-2',
  homeTraditions: 'beadwork-3',
  sitePreview: 'ceremony-1',
  sitePreviewGallery: ['couple-3', 'dance-3', 'longTable-1'],
  polaroid: 'dance-1',
  featuresHero: 'desk-3',
  traditionsHero: 'beadwork-2',
  traditionsMenu: 'beadwork-1',
  footer: 'ceremony-2',
};

const onPhone = () => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 640px)').matches;

/** The URL of a photo key (or a plain path, passed through), small for small places and for phones. */
export function photoUrl(key, width = 1600) {
  if (!(key in PHOTOS)) return key;
  return `/marketing/photos/${key}${width <= 900 || onPhone() ? '-sm' : ''}.webp`;
}

/**
 * Screens and clips captured from the real product (public/marketing).
 * `video` clips are short, muted and looped; `src` is their poster frame.
 * `url` is the address shown above the screen: the dashboard unless it says otherwise.
 */
const DASHBOARD_URL = 'naoa.okjtech.co.ke/w/amina-tom/admin';
const SITE_URL = 'naoa.okjtech.co.ke/w/amina-tom';
const ACCOUNT_URL = 'naoa.okjtech.co.ke';
const shot = (name, alt, extra = {}) => ({ src: `/marketing/${name}.webp`, alt, url: DASHBOARD_URL, ...extra });
const clip = (name, alt, extra = {}) => ({ src: `/marketing/clips/${name}.webp`, video: `/marketing/clips/${name}.mp4`, alt, url: DASHBOARD_URL, ...extra });
const site = { url: SITE_URL };
const account = { url: ACCOUNT_URL };

export const MEDIA = {
  dashboard: shot('dashboard', 'The wedding dashboard: RSVP progress, recent replies and what needs attention'),
  guests: shot('guests', 'The guest list with groups, RSVP status and invitation tracking'),
  rsvps: shot('rsvps', 'RSVP responses and the messages guests left with them'),
  seating: shot('seating', 'The seating chart with tables and unassigned guests'),
  designer: shot('designer', 'The invitation designer with layers, pages and design tools'),
  checkin: shot('checkin', 'Check-in on the day: expected, checked in and remaining'),
  gifts: shot('gifts', 'The gift registry with reserved gifts and cash funds'),
  analytics: shot('analytics', 'Analytics: RSVP status, response timeline and guest groups'),
  budget: shot('budget', 'The budget: totals, and insights such as a cost over its estimate or a payment overdue'),
  budgetCharts: shot('budget-charts', 'The budget by category: what each part of the wedding is planned to cost and what is paid'),
  tasks: shot('tasks', 'The to-do list: overdue, this week and later, with who is doing each task and reminders'),
  settings: shot('settings', 'Wedding settings: details, venue, guest notices and security'),
  modules: shot('modules', 'Switching website modules on and off'),
  emails: shot('emails', 'Email templates for invitations, RSVP confirmations and thank-yous'),
  cms: shot('content', 'Editing the wedding website’s words, with translation'),
  schedule: shot('schedule', 'The day’s programme, item by item'),
  weddings: shot('weddings', 'A planner’s weddings, all under one sign-in', account),
  team: shot('team', 'A planner’s team, with each person’s role and weddings', account),
  newWedding: shot('new-wedding', 'Setting up a new wedding and its web address', account),
  site: shot('site', 'A couple’s wedding website', site),
  siteMobile: shot('site-mobile', 'The wedding website on a phone', { phone: true }),
  rsvpMobile: shot('rsvp-mobile', 'Replying to an RSVP on a phone', { phone: true }),
  invitationMobile: shot('invitation-mobile', 'A guest’s personal invitation page on a phone', { phone: true }),
  programmeMobile: shot('programme-mobile', 'The programme on a phone', { phone: true }),
  giftsMobile: shot('gifts-mobile', 'The gift registry on a phone', { phone: true }),
  // Clips
  setupClip: clip('setup', 'Creating a wedding: names, date, venue and web address', account),
  guestsClip: clip('guests', 'Searching, filtering and grouping the guest list'),
  seatingClip: clip('seating', 'Seating guests at their tables'),
  designerClip: clip('designer', 'Designing an invitation'),
  rsvpClip: clip('rsvp', 'A guest replying on their phone', { phone: true }),
  siteClip: clip('site', 'Scrolling through a wedding website', site),
  planWizard: shot('plan-wizard', 'Planning Luo ceremonies: each step with who usually comes and whose home hosts it'),
  planReview: shot('plan-review', 'Five Luo ceremonies ready to plan, each with a suggested date and a draft invitation'),
};

/** Guest-site modules a couple switches on or off (Admin → Modules). */
/** The parts of a wedding website a couple can show or hide, in plain words. */
export const SITE_MODULES = [
  'Welcome photo', 'Our story', 'Countdown', 'Order of the day', 'All your events', 'Replies (RSVP)',
  'Questions & answers', 'Photo gallery', 'Gift list', 'Song requests', 'Guestbook', 'Contact us', 'Choice of language',
];

/** Naoa's feature catalogue, grouped the way the dashboard groups them. */
export const FEATURE_GROUPS = [
  {
    id: 'traditions',
    eyebrow: 'Traditions',
    title: 'Your customs, turned into a plan',
    summary: 'Look up how your community does it — every step from the first visit to the final rite. Then tick the ceremonies you’ll hold, and Naoa sets each one up with a date, its guests and an invitation.',
    photo: 'tradition-luo-2',
    cardPhoto: 'beadwork-3',
    media: 'planWizard',
    stats: [[String(TRADITIONS.length), 'communities explained'], [String(CEREMONY_COUNT), 'ceremonies ready to plan'], ['1 minute', 'from tradition to plan']],
    features: [
      { title: 'Every step, in plain words', text: 'From kumenya mũciĩ to ayie, koito and ntheo: what each step means, who goes and what to bring, with the sources it comes from.', details: ['What Kenyan courts have required for a valid customary marriage, marked', 'Anything research hasn’t confirmed yet is marked too', 'The sources listed on every page'] },
      { title: 'Plan it with Naoa', text: 'Choose your community and tick the ceremonies you’ll hold. Each becomes an event with a suggested date, who usually comes, whose home hosts it, the dress code and what to bring.', details: ['Dates spaced out ahead of your wedding day — change any of them', 'A draft invitation for each, worded for the occasion', 'Run it again later: invitations you’ve designed are kept'] },
      { title: 'The right guests for each ceremony', text: 'The elders to the negotiations, both families to the ayie, everyone to the reception — each ceremony has its own guest list, replies and seating.', details: ['Pick guests by group, or one at a time', 'A guest limit for each event', 'Guests see and answer every invitation from one link'] },
      { title: 'Notes from families', text: 'Customs differ between clans. Families add what they do in theirs, readers vote on how far they agree, and Naoa’s team marks the ones it has reviewed.', details: ['First names only — no clans, no contact details', 'Readers can flag anything sacred, private or wrong', 'Suggest a community the guide doesn’t cover yet'] },
    ],
  },
  {
    id: 'guests',
    eyebrow: 'Guests & replies',
    title: 'Know who’s coming — without the spreadsheet',
    summary: 'Both families’ lists in one place. See who has been invited, who has replied, who is bringing someone, and who still needs a call from Mum.',
    photo: 'guests-3',
    cardPhoto: 'guests-2',
    media: 'guests',
    clip: 'guestsClip',
    stats: [['Excel', 'lists welcome'], ['Live', 'replies as they come'], ['0', 'names counted twice']],
    features: [
      { title: 'Both families’ guests, together', text: 'Type names in, or bring in the list someone already made in Excel. Nothing gets overwritten without you seeing it first.', details: ['Sort people into groups — his family, her family, church, work', 'Decide who may bring a plus-one', 'Phone, email and a note for each person', 'Change many guests at once'] },
      { title: 'Find anyone in seconds', text: 'Search by name, or show only the people who haven’t replied, a single family, or those still waiting for their invitation.', details: ['“Needs attention” finds missing phone numbers and details', 'Your favourite lists are saved for next time', 'Invited, sent, coming, not coming and waiting — at a glance'] },
      { title: 'No one counted twice', text: 'When the same aunt is on both families’ lists, Naoa notices and keeps the most complete record.', details: ['You check each pair before anything is merged', 'Tell it “these are different people” once and it remembers'] },
      { title: 'Replies that arrive by themselves', text: 'Each guest replies through their own link. Their answer, plus-one, food needs and a note for you appear straight away.', details: ['An open reply form if you want one', 'A ceiling on numbers for the venue, plus-ones included', 'An email to you when someone replies', 'Start the replies again if plans change'] },
      { title: 'Who to follow up', text: 'A simple picture of how many are coming, how many haven’t answered, and which groups to chase.', details: ['Invited, coming and waiting totals', 'Replies over time', 'Download the list for the committee'] },
    ],
  },
  {
    id: 'planning',
    eyebrow: 'Budget & to-dos',
    title: 'Every shilling and every task, in hand',
    summary: 'A budget that tells you where the money goes — from the ruracio to the reception — and a to-do list that reminds the right person at the right time.',
    photo: 'planning-2',
    cardPhoto: 'planning-3',
    media: 'budget',
    stats: [['M-Pesa', 'codes on every payment'], ['Reminders', 'by email, on time'], ['22', 'suggested tasks to start']],
    features: [
      { title: 'A budget that adds up', text: 'Note what each thing should cost, then the real price once agreed, and every payment — deposit, instalments, balance — with its M-Pesa code.', details: ['Costs grouped from the traditional ceremony to transport', 'Planned, paid and still to pay, always current', 'Set a total and see what’s left'] },
      { title: 'Insights in plain words', text: 'Naoa tells you when a cost runs over its estimate, when a payment is overdue or due soon, and when your plans pass your total.', details: ['Spending by category and over time, in charts', 'Your biggest cost, and how much of it you’ve paid'] },
      { title: 'A to-do list for the whole committee', text: 'Give each task a due date and a person. Overdue, this week and later are kept apart, so nothing quietly slips.', details: ['See only your own tasks', 'Tick tasks off together, as they’re done'] },
      { title: 'Reminders that arrive', text: 'Choose when to be reminded — on the day, a day, three days or a week before, or a time of your own — and an email goes to the person doing it.', details: ['A note in everyone’s notifications too', 'A suggested checklist dated from your wedding day, ruracio to thank-yous'] },
    ],
  },
  {
    id: 'invitations',
    eyebrow: 'Invitations',
    title: 'Beautiful invitations, with each guest’s name on',
    summary: 'Design your card once. Naoa makes a personal copy for every guest — their name, and their own code to reply with — ready for WhatsApp or email.',
    photo: 'stationery-3',
    cardPhoto: 'stationery-2',
    media: 'designer',
    clip: 'designerClip',
    stats: [['Every guest', 'their own card'], ['3', 'languages per card'], ['1 tap', 'to send on WhatsApp']],
    features: [
      { title: 'Design it yourself', text: 'Add your names, photos and colours, move things around, add pages, and undo any mistake. It feels like arranging a card on a table.', details: ['A version of the card in each language you offer', 'Print a test copy before you send', 'Every change is kept as you go'] },
      { title: 'Personal for each guest', text: 'Every card carries the guest’s name and their own code, so when they reply Naoa knows exactly who it is.', details: ['Save every card as a PDF or picture in one go', 'A list of who got which card, for your records'] },
      { title: 'Sent on WhatsApp', text: 'Download every guest’s card ready for WhatsApp, or go down a checklist and tick people off as you send.', details: ['Your own words in the message', 'Ticks are saved, even on another phone', 'Guests without a number are flagged, not forgotten'] },
      { title: 'Or by email', text: 'Email the card to everyone who hasn’t received one yet, with words you write yourself.', details: ['The invitation', 'A thank-you when someone replies — coming or not', 'A thank-you for gifts'] },
    ],
  },
  {
    id: 'website',
    eyebrow: 'Wedding website',
    title: 'Your story, told your way, in your families’ languages',
    summary: 'One page where guests find everything: how you met, every event from the ruracio or ayie to the reception, directions, what to wear and how to reply — in Kiswahili, Gĩkũyũ, Dholuo, Maa or English.',
    photo: 'newlyweds-2',
    cardPhoto: 'newlyweds-1',
    media: 'site',
    clip: 'siteClip',
    stats: [[String(LANGUAGES.length), 'languages to choose from'], [String(SITE_MODULES.length), 'ways to tell your story'], ['Private', 'until you share it']],
    features: [
      { title: 'Your own address', text: 'naoa.okjtech.co.ke/w/your-names — easy to read out at a family meeting. Use your own web address if you have one.', details: ['Nobody can see it until you say so', 'Hide it again whenever you like'] },
      { title: 'Show only what you want', text: 'Welcome photo, your story, countdown, order of the day, all your events, questions and answers, photos, gift list, song requests, guestbook and more — each one shown or hidden with a switch.', details: ['Show or hide everything at once', 'Hidden parts simply aren’t there for guests'] },
      { title: 'In the languages your families speak', text: `Offer your site in any of ${KENYAN_LANGUAGES.length} Kenyan languages — Kiswahili, Gĩkũyũ, Dholuo, Oluluhya, Kalenjin, Kikamba, Ekegusii, Maa, Af-Soomaali and more. Naoa translates Kiswahili, Dholuo, Somali and Borana for you; write the others yourself, or ask a relative.`, details: ['Buttons and menus in Kiswahili as well as English', 'Guests choose their language from the menu', 'Where a language isn’t written yet, guests see your Kiswahili'] },
      { title: 'Your colours', text: 'Choose your wedding colours and the whole site follows — and guests see them as the dress code.', details: ['What to wear, shown in colour', 'Short notes for guests: plus-ones, children, gifts'] },
    ],
  },
  {
    id: 'guest-experience',
    eyebrow: 'For your guests',
    title: 'Everything a guest needs, in their pocket',
    summary: 'Each guest gets their own page: the programme as the day unfolds, directions, the weather, help with travel, their table — and a camera to add to your photos.',
    photo: 'phone-2',
    cardPhoto: 'phone-1',
    media: 'invitationMobile',
    clip: 'rsvpClip',
    stats: [['On the day', 'what’s happening now'], ['1 page', 'for every guest'], ['No app', 'any phone works']],
    features: [
      { title: 'The day as it happens', text: 'Guests see what’s happening now, what’s next and your latest announcement.', details: ['Shows the date until the programme is ready', 'Add to their phone calendar in one tap'] },
      { title: 'Getting there', text: 'A map to the venue, how long it will take from where they are, and the weather for the day.', details: ['Only if the guest chooses to share where they are'] },
      { title: '“Where are you?”', text: 'At the venue, guests pin their spot — the bar, the dance floor, the photo booth — so friends can find them without back-and-forth calls.', details: ['Only if the guest chooses to', 'Update the pin as you move around'] },
      { title: 'Coming from far', text: 'Guests travelling in keep their stay, their flight, how they’ll get to the venue, a local number and their tickets in one place, for their own reference — and follow their flight live.', details: ['Private to each guest', 'Flight changes emailed to the guest'] },
      { title: 'Their table, their photos', text: 'Guests find their table and take photos that drop straight into your gallery.', details: ['A caption on every photo', 'Emergency numbers kept handy'] },
      { title: 'Gifts, songs and wishes', text: 'Reserve a gift so nobody brings the same one, give to a cash fund, ask for a song, and leave you a message.', details: ['Limit how many songs each guest asks for', 'Questions come to your inbox'] },
    ],
  },
  {
    id: 'day-of',
    eyebrow: 'On the day',
    title: 'A calm day, from the gate to the dance floor',
    summary: 'Everyone has a seat, everyone knows the programme, and guests are welcomed at the gate in seconds.',
    photo: 'tableNumber-1',
    cardPhoto: 'longTable-2',
    media: 'seating',
    clip: 'seatingClip',
    stats: [['2 taps', 'to seat a guest'], ['Seconds', 'to welcome each guest'], ['Live', 'who has arrived']],
    features: [
      { title: 'Seating plan', text: 'Name your tables, say how many fit, and seat guests from the list of those still without a table. You can see how full each table is.', details: ['Warns you before a table overflows', 'Works on a laptop, tablet or phone'] },
      { title: 'Order of the day', text: 'Write the programme — times, places and what happens — and it appears on the website and every guest’s page.', details: ['Guests see “now” and “next” on the day'] },
      { title: 'Welcome at the gate', text: 'Ushers scan the code on each guest’s invitation with any phone and see who has arrived and who is still on the way.', details: ['Guests find their own table on their phone'] },
      { title: 'Announcements', text: 'Send a quick note to every guest’s phone: “The ceremony starts in five minutes!”', details: ['Shown with what’s happening now and next'] },
    ],
  },
  {
    id: 'collaboration',
    eyebrow: 'Together & safe',
    title: 'The whole committee, on the same page',
    summary: 'Bring in family, friends or your planner — each with the right say — see who is working on what, and undo any mistake.',
    photo: 'dance-2',
    cardPhoto: 'team-1',
    media: 'dashboard',
    stats: [['3', 'levels of say'], ['Every', 'change can be undone'], ['Nightly', 'safe copies']],
    features: [
      { title: 'The right say for each person', text: 'Owners decide who joins and when the site goes live; editors can change everything else; viewers can look without touching.', details: ['People only see the weddings they were invited to'] },
      { title: 'See who’s working where', text: 'See who else is on each page right now, and what others changed since you last looked.', details: ['A list of recent changes'] },
      { title: 'Undo anything', text: 'Every change — who made it, when, and what it was — with one click to put it back.', details: ['A reminder before you leave without saving'] },
      { title: 'Safe copies', text: 'Naoa keeps a copy of your wedding every night, and you can make one whenever you like — photos included or not.', details: ['Only owners can bring a copy back', 'Kept for up to 14 days'] },
      { title: 'Kept private', text: 'A code on your phone to sign in, and each wedding kept completely separate from every other.', details: ['Try emails and codes on yourself before guests see them'] },
    ],
  },
  {
    id: 'planners',
    eyebrow: 'For planners',
    title: 'Every couple you serve, under one sign-in',
    summary: 'A business account with all your weddings, your team and your couples — and everything Naoa does, for each one of them.',
    photo: 'desk-3',
    cardPhoto: 'desk-2',
    media: 'weddings',
    stats: [['Many', 'weddings, one sign-in'], ['Your team', 'on the weddings you choose'], ['Card & M-Pesa', 'payments']],
    features: [
      { title: 'All your weddings', text: 'Start a wedding for each couple and move between them from one list, each with its own date, website and guests.', details: ['Your business name on your account'] },
      { title: 'Your team', text: 'Bring your staff onto chosen weddings — or all of them, including ones you start later.', details: ['Change or remove access in one place'] },
      { title: 'Couples on board', text: 'Invite each couple onto their own wedding, so they manage their guest list while you run the day.', details: ['They see their wedding, never your others'] },
      { title: 'Payments', text: 'Clear plans paid by card or M-Pesa through Paystack, with every payment recorded.', details: ['Start on a free trial, no card needed'] },
    ],
  },
];

export const featureGroup = (id) => FEATURE_GROUPS.find((g) => g.id === id);

/** Main navigation for the marketing pages. */
export const MARKETING_NAV = [
  { to: '/', label: 'Home' },
  { to: '/features', label: 'Features' },
  { to: '/for-couples', label: 'For couples' },
  { to: '/for-planners', label: 'For planners' },
  { to: '/traditions', label: 'Traditions', mega: true },
  { to: '/#pricing', label: 'Pricing' },
];

export const FOOTER_COLUMNS = [
  {
    title: 'Product',
    links: [
      { to: '/features#guests', label: 'Guests & replies' },
      { to: '/features#planning', label: 'Budget & to-dos' },
      { to: '/features#invitations', label: 'Invitations' },
      { to: '/features#website', label: 'Wedding website' },
      { to: '/features#day-of', label: 'Seating & welcome' },
      { to: '/features#collaboration', label: 'Planning together' },
    ],
  },
  {
    title: 'Solutions',
    links: [
      { to: '/for-couples', label: 'For couples' },
      { to: '/for-planners', label: 'For planners' },
      { to: '/traditions', label: 'Marriage traditions' },
      { to: '/#pricing', label: 'Pricing' },
      { to: '/#faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Account',
    links: [
      // `signedIn` links show only to signed-in visitors, `signedIn: false` only to everyone else.
      { to: '/weddings', label: 'Your weddings', signedIn: true },
      { to: '/sign-up', label: 'Create an account', signedIn: false },
      { to: '/sign-in', label: 'Sign in', signedIn: false },
      { to: '/terms', label: 'Terms of service' },
      { to: '/privacy', label: 'Privacy policy' },
    ],
  },
];
