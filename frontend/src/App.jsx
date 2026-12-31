import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence } from 'framer-motion';

import { lazy, Suspense } from 'react';

// Lazy load Pages for code splitting
const Home = lazy(() => import('./pages/Home'));
const RSVP = lazy(() => import('./pages/RSVP'));
const Programme = lazy(() => import('./pages/Programme'));
const GiftRegistry = lazy(() => import('./pages/GiftRegistry'));
const Gallery = lazy(() => import('./pages/Gallery'));
const SongRequests = lazy(() => import('./pages/SongRequests'));
const Guestbook = lazy(() => import('./pages/Guestbook'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const Faq = lazy(() => import('./pages/Faq'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AcceptInvite = lazy(() => import('./pages/admin/AcceptInvite'));
const GoogleAuthCallback = lazy(() => import('./pages/admin/GoogleAuthCallback'));
const VerifyEmailPage = lazy(() => import('./pages/admin/VerifyEmailPage'));
const DigitalInvitation = lazy(() => import('./pages/DigitalInvitation'));
const Contact = lazy(() => import('./pages/Contact'));
const Landing = lazy(() => import('./pages/platform/Landing'));
const Features = lazy(() => import('./pages/platform/Features'));
const Journey = lazy(() => import('./pages/platform/Journey'));
const Traditions = lazy(() => import('./pages/platform/Traditions'));
const Tradition = lazy(() => import('./pages/platform/Tradition'));
const PlanStart = lazy(() => import('./pages/platform/PlanStart'));
const CommunityGuidelines = lazy(() => import('./pages/platform/CommunityGuidelines'));
const SignUp = lazy(() => import('./pages/platform/SignUp'));
const NewWedding = lazy(() => import('./pages/platform/NewWedding'));
const WeddingPicker = lazy(() => import('./pages/platform/WeddingPicker'));
const Billing = lazy(() => import('./pages/platform/Billing'));
const Console = lazy(() => import('./pages/platform/Console'));
const Team = lazy(() => import('./pages/platform/Team'));
const Terms = lazy(() => import('./pages/platform/Terms'));
const Privacy = lazy(() => import('./pages/platform/Privacy'));
const Vendors = lazy(() => import('./pages/platform/Vendors'));
const VendorPage = lazy(() => import('./pages/platform/VendorPage'));
const Storefront = lazy(() => import('./pages/platform/Storefront'));
const PageNotFound = lazy(() => import('./pages/platform/PageNotFound'));

import PublicLayout from './components/PublicLayout';
import WeddingSiteGate from './components/WeddingSiteGate';
import { ConfirmHost, Loader, MessageHost } from '@okjt/ui';
import BrandFavicon from './components/BrandFavicon';
import ColorModeScope from './components/ColorModeScope';
import CookieConsent from './components/CookieConsent';
import NotFound from './components/NotFound';
import ModuleDisabled from './components/ModuleDisabled';

// Context
import { AuthProvider } from './context/AuthContext';
import { SiteProvider } from '@okjt/site';
import { site } from './site.config';
import KitProviders from './components/KitProviders';
import { ContentProvider } from './context/ContentContext';
import { weddingBase } from './utils/wedding';
import { COUPLE_JOURNEY, PLANNER_JOURNEY } from './config/journeys';

// Create a client for React Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 1,
    },
  },
});


 
/** Naoa's own pages, outside any wedding: front page, features, sign up / in, your weddings. */
function PlatformApp() {
  return (
    <Router>
      <BrandFavicon />
      <ColorModeScope />
      <MessageHost />
      <ConfirmHost />
      <Suspense fallback={<Loader />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/features" element={<Features />} />
          <Route path="/for-couples" element={<Journey journey={COUPLE_JOURNEY} />} />
          <Route path="/for-planners" element={<Journey journey={PLANNER_JOURNEY} />} />
          <Route path="/traditions" element={<Traditions />} />
          <Route path="/traditions/:slug" element={<Tradition />} />
          <Route path="/plan/:tradition" element={<PlanStart />} />
          <Route path="/vendors" element={<Vendors />} />
          <Route path="/vendors/:slug" element={<VendorPage />} />
          <Route path="/storefront" element={<Storefront />} />
          <Route path="/sign-up" element={<SignUp />} />
          <Route path="/sign-in" element={<AdminLogin />} />
          <Route path="/auth/google" element={<GoogleAuthCallback />} />
          <Route path="/verify-email/:id/:hash" element={<VerifyEmailPage />} />
          <Route path="/new-wedding" element={<NewWedding />} />
          <Route path="/weddings" element={<WeddingPicker />} />
          <Route path="/billing" element={<Billing />} />
          <Route path="/console" element={<Console />} />
          <Route path="/team" element={<Team />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/community-guidelines" element={<CommunityGuidelines />} />
          <Route path="/accept-invite" element={<AcceptInvite />} />
          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

function App() {
  // A wedding's site and dashboard live under /w/{slug}: that prefix is the
  // router's basename, so everything inside keeps plain paths ("/rsvp",
  // "/admin/dashboard"). Switching weddings is a full page load.
  const base = weddingBase();
  if (!base) {
    return (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <KitProviders>
            <SiteProvider site={site}>
              <PlatformApp />
            </SiteProvider>
          </KitProviders>
        </AuthProvider>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <KitProviders>
        <ContentProvider>
          <Router basename={base}>
          <BrandFavicon />
          <ColorModeScope base={base} />
          <MessageHost />
          <AnimatePresence mode="wait">
            <Suspense fallback={<Loader />}>
              <Routes>
                {/* The guest-facing site — only once published (or for its own signed-in people) */}
                <Route element={<WeddingSiteGate />}>
                {/* Public Routes — shared Navbar/Footer via PublicLayout */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/rsvp" element={<RSVP />} />
                  <Route path="/rsvp/:code" element={<RSVP />} />
                  <Route path="/programme" element={<Programme />} />
                  <Route path="/gifts" element={<GiftRegistry />} />
                  <Route path="/gallery" element={<Gallery />} />
                  <Route path="/songs" element={<SongRequests />} />
                  <Route path="/guestbook" element={<Guestbook />} />
                  <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                  <Route path="/contact" element={<Contact />} />
                </Route>

                {/* FAQ has a bespoke full-screen layout; guest invitation is chrome-less */}
                <Route path="/faq" element={<Faq />} />
                <Route path="/invitation/:code" element={<DigitalInvitation />} />
                </Route>

                {/* Admin Routes — AdminDashboard owns its own nested routing */}
                <Route path="/admin" element={<AdminLogin />} />
                <Route path="/admin/accept-invite" element={<AcceptInvite />} />
                <Route path="/admin/dashboard/*" element={<AdminDashboard />} />
                {/* Auxiliary Routes */}
                <Route path="/module-unavailable/:module" element={<ModuleDisabled />} />
                <Route path="/404" element={<NotFound />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AnimatePresence>
          <CookieConsent />
        </Router>
        </ContentProvider>
        </KitProviders>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
