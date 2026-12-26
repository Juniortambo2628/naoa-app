import { useActivityPanel, useCollaboration, NotificationsBell } from '@okjt/dashboard';
import ModeToggle from './components/admin/ModeToggle';
import {
  LayoutDashboard, Users, Calendar, Gift, Image, Music, MessageSquare, HelpCircle,
  MailCheck, Armchair, Palette, FileText, Blocks, Inbox, ListTodo, Wallet,
  PieChart, UserCheck, Mail, FlaskConical, UsersRound, ClipboardList, CalendarDays, BedDouble, Store,
} from 'lucide-react';
import PublishBanner from './components/admin/PublishBanner';
import HeaderAccountMenu from './components/admin/HeaderAccountMenu';
import { TUTORIAL_STEPS } from './config/tutorial';
import api, { userService } from './services/api';
import { ADMIN_MODULES } from './utils/adminModules';
import { ROLES, roleLabel } from './utils/roles';

/**
 * Naoa's settings for the dashboard kit (@okjt/dashboard): where the
 * breadcrumbs start, the side panel of pages without their own (who's here
 * and what changed), what to refresh after a save (presence and changes), and
 * what working together needs: the API client (it sends X-Wedding), the
 * dashboard's pages, the collaborator roles, and how access is removed; and
 * the shell: Naoa's sidebar groups, header shortcuts, logo, colours, the
 * publish banner, notifications bell and account menu, and the tour.
 */
// Content pages, grouped. Analytics, Check-In, Email Templates and Test Lab
// live in the header's quick links; Users, Settings, Backups and sign-out in
// its account menu.
// `keywords`: other words for a page, for the header's search.
const NAV = [
  {
    items: [{ path: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard', id: 'sidebar-dashboard' }],
  },
  {
    title: 'Planning',
    items: [
      { path: '/admin/dashboard/tasks', icon: ListTodo, label: 'To-do list', id: 'sidebar-tasks', keywords: 'tasks checklist reminders' },
      { path: '/admin/dashboard/budget', icon: Wallet, label: 'Budget', id: 'sidebar-budget', keywords: 'money spending payments receipts' },
      { path: '/admin/dashboard/vendors', icon: Store, label: 'Vendors', id: 'sidebar-vendors', keywords: 'suppliers caterer photographer bookings contracts' },
      { path: '/admin/dashboard/team', icon: UsersRound, label: 'Wedding team', id: 'sidebar-team', keywords: 'committee helpers' },
      { path: '/admin/dashboard/run-sheet', icon: ClipboardList, label: 'Run-sheet', id: 'sidebar-run-sheet', keywords: 'order of the day times who does what' },
      { path: '/admin/dashboard/calendar', icon: CalendarDays, label: 'Calendar', id: 'sidebar-calendar' },
    ],
  },
  {
    title: 'Guests',
    items: [
      { path: '/admin/dashboard/guests', icon: Users, label: 'Guests', id: 'sidebar-guests', keywords: 'guest list invite import' },
      { path: '/admin/dashboard/rsvps', icon: MailCheck, label: 'RSVPs & Messages', id: 'sidebar-rsvps', keywords: 'replies attending messages whatsapp' },
      { path: '/admin/dashboard/seating', icon: Armchair, label: 'Seating Chart', id: 'sidebar-seating', keywords: 'tables plan' },
      { path: '/admin/dashboard/stays', icon: BedDouble, label: 'Guest stays', id: 'sidebar-stays', keywords: 'hotels rooms accommodation' },
      { path: '/admin/dashboard/design', icon: Palette, label: 'Design Invitations', id: 'sidebar-design', keywords: 'cards invitation designer' },
    ],
  },
  {
    title: 'Website',
    items: [
      { path: '/admin/dashboard/content', icon: FileText, label: 'CMS', id: 'sidebar-content', keywords: 'website words text translations languages' },
      { path: '/admin/dashboard/modules', icon: Blocks, label: 'Modules', id: 'sidebar-modules', keywords: 'website parts show hide' },
      { path: '/admin/dashboard/gallery', icon: Image, label: 'Gallery', id: 'sidebar-gallery', keywords: 'photos pictures' },
      { path: '/admin/dashboard/schedule', icon: Calendar, label: 'Schedule', id: 'sidebar-schedule', keywords: 'programme order of the day events' },
      { path: '/admin/dashboard/faqs', icon: HelpCircle, label: 'FAQs', id: 'sidebar-faqs', keywords: 'questions answers' },
    ],
  },
  {
    title: 'Engagement',
    items: [
      { path: '/admin/dashboard/songs', icon: Music, label: 'Song Requests', id: 'sidebar-songs', keywords: 'music playlist' },
      { path: '/admin/dashboard/guestbook', icon: MessageSquare, label: 'Write to Us', id: 'sidebar-guestbook', keywords: 'guestbook wishes messages' },
      { path: '/admin/dashboard/enquiries', icon: Inbox, label: 'Enquiries', id: 'sidebar-enquiries', keywords: 'contact questions from guests' },
      { path: '/admin/dashboard/gifts', icon: Gift, label: 'Gifts', id: 'sidebar-gifts', keywords: 'registry presents' },
    ],
  },
];

// Operational pages reachable from the header (they used to crowd the sidebar).
const QUICK_LINKS = [
  { path: '/admin/dashboard/analytics', icon: PieChart, label: 'Analytics', id: 'header-analytics', keywords: 'numbers charts statistics' },
  { path: '/admin/dashboard/checkin', icon: UserCheck, label: 'Check-In', id: 'header-checkin', keywords: 'gate scan qr arrivals' },
  { path: '/admin/dashboard/emails', icon: Mail, label: 'Email Templates', id: 'header-emails', keywords: 'email wording' },
  { path: '/admin/dashboard/test', icon: FlaskConical, label: 'Test Lab', id: 'header-test', keywords: 'try preview' },
];

export const dashboard = {
  home: { label: 'Dashboard', path: '/admin/dashboard' },
  useDefaultPanel: useActivityPanel,
  useAfterChange: () => useCollaboration().refresh,
  api,
  modules: ADMIN_MODULES,
  roles: ROLES,
  roleLabel,
  // Changes nobody signed in made come from guests (RSVPs, guestbook, songs).
  anonymousName: 'A guest',
  removeCollaborator: (person) => userService.delete(person.id),
  tutorialSteps: TUTORIAL_STEPS,
  // Mkreativity's arrangement (Kevin, 23 December 2026): the title and its
  // figures in one row over one card. Pages use components/admin/Page.
  componentDefaults: {
    PageLayout: { compact: true },
    SummaryCards: { variant: 'stats' },
    FloatingToolbar: { mainLabel: true },
  },
  shell: {
    logo: { src: '/brand/naoa-logo-light.webp', alt: 'Naoa', to: '/' },
    nav: NAV,
    quickLinks: QUICK_LINKS,
    // Light and dark are in src/index.css ("The dashboard's look").
    background: 'var(--naoa-page) fixed',
    // Ink with a subtle gradient (plan §5.2), matching the primary buttons.
    sidebarBackground: 'linear-gradient(180deg, #2B221C 0%, #1F1813 100%)',
    sidebarScrollbar: '#4A3F35 #2B221C',
    headerBackground: 'var(--naoa-header)',
    headerBorder: '1px solid var(--okjt-glass-line)',
    // The sidebar is ink in both modes, so its colours don't follow the mode.
    navActiveClass: 'bg-[#FBF8F5] text-[#2B221C]',
    navIdleClass: 'text-white/75 hover:bg-white/10 hover:text-white',
    badgeClass: 'bg-[#E8C9A8] text-[#4A3F35]',
    headerActions: ['online', 'share', 'history', 'tour', ModeToggle],
    Banner: PublishBanner,
    Notifications: NotificationsBell,
    AccountMenu: HeaderAccountMenu,
  },
};
