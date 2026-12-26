import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, CalendarCheck, Download, Loader2, PenLine } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { myStorefrontService } from '../../services/api';
import OnboardingStepper from '../../components/storefront/OnboardingStepper';
import StkSetup from '../../components/storefront/StkSetup';
import { BOOKING_STATUS, STEPS, kes, saveBlob } from '../../config/storefronts';

const formatDate = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T00:00`).toLocaleDateString(undefined, { dateStyle: 'long' }) : '');

const STATUS = {
  draft: ['Not live yet', 'bg-tint text-accent-strong'],
  published: ['Live in the directory', 'bg-positive/15 text-positive-dark'],
  suspended: ['Paused by Naoa', 'bg-amber-50 text-amber-700'],
};

/**
 * A vendor's or venue's home on Naoa: how far the storefront is from going
 * live (and the onboarding stepper to finish it), what couples see, and the
 * bookings couples have made, to confirm or decline.
 */
export default function Storefront() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, loading } = useAuth();
  const [editing, setEditing] = useState(false);
  const [answering, setAnswering] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!loading && !isAuthenticated) navigate('/sign-in', { replace: true });
  }, [loading, isAuthenticated, navigate]);

  const { data: storefront, isLoading, isError } = useQuery({
    queryKey: ['my-storefront'],
    queryFn: () => myStorefrontService.get().then((res) => res.data.data),
    enabled: isAuthenticated,
    retry: false,
  });
  const { data: bookings = [] } = useQuery({
    queryKey: ['my-storefront', 'bookings'],
    queryFn: () => myStorefrontService.bookings().then((res) => res.data.data),
    enabled: isAuthenticated && !!storefront,
  });

  if (loading || !isAuthenticated) return null;

  const update = (next) => queryClient.setQueryData(['my-storefront'], next);
  const answer = async (id, decision) => {
    setAnswering(`${id}:${decision}`);
    setError(null);
    try {
      const res = await myStorefrontService.answer(id, { decision });
      queryClient.setQueryData(['my-storefront', 'bookings'], res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Couldn’t send your answer. Try again.');
    }
    setAnswering(null);
  };
  const unpublish = async () => {
    try { update((await myStorefrontService.unpublish()).data.data); } catch (err) { setError(err.response?.data?.message || 'Couldn’t take the storefront down.'); }
  };

  const missingCount = storefront ? Object.values(storefront.missing || {}).flat().length : 0;
  const steps = storefront ? STEPS.filter((s) => s.id !== 'review' && (s.id !== 'venue' || storefront.is_venue)) : [];
  const [statusLabel, statusClass] = STATUS[storefront?.status] || STATUS.draft;

  return (
    <div className="min-h-dvh bg-paper px-4 py-8 font-sans text-ink sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link to="/vendors" className="inline-flex items-center gap-2 text-sm text-muted hover:text-body">
          <ArrowLeft className="h-4 w-4" /> Vendors and venues on Naoa
        </Link>
        <div className="mt-4 text-3xl font-semibold tracking-tight">Your storefront</div>
        {storefront && <div className="mt-1 text-muted">{storefront.name}</div>}

        {isLoading && <div className="mt-10 flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>}
        {isError && <div className="mt-10 text-muted">This sign-in isn’t a vendor account. To list your business on Naoa, create an account and choose “I’m a vendor or venue”.</div>}
        {error && <div role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        {storefront && (
          <>
            <section className="mt-8 rounded-3xl border border-line bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusClass}`}>{statusLabel}</span>
                  <div className="mt-3 text-sm text-body">
                    {storefront.status === 'published'
                      ? 'Couples can find you, read your terms and book you.'
                      : missingCount ? `${missingCount} ${missingCount === 1 ? 'detail' : 'details'} to fill in before you can publish.` : 'Everything is filled in. Publish when you’re ready.'}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {storefront.status === 'published' && (
                    <Link to={`/vendors/${storefront.slug}`} className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-body hover:bg-tint">
                      See your page <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  )}
                  <button type="button" onClick={() => setEditing(true)} disabled={storefront.status === 'suspended'}
                    className="inline-flex items-center gap-2 rounded-full bg-body px-4 py-2 text-sm font-semibold text-white hover:bg-ink disabled:opacity-60">
                    <PenLine className="h-4 w-4" /> {storefront.status === 'draft' && missingCount ? 'Continue setting up' : 'Edit your storefront'}
                  </button>
                </div>
              </div>
              <ol className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {steps.map((s) => {
                  const left = storefront.missing?.[s.id]?.length || 0;
                  return (
                    <li key={s.id} className="flex items-center justify-between rounded-2xl bg-paper px-4 py-3 text-sm">
                      <span className="text-body">{s.label}</span>
                      <span className={left ? 'text-amber-800' : 'text-positive-dark'}>{left ? `${left} to do` : 'Done'}</span>
                    </li>
                  );
                })}
              </ol>
              {storefront.badges?.length > 0 && (
                <div className="mt-6">
                  <div className="text-xs font-semibold text-accent">What Couples See Naoa Checked</div>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {storefront.badges.map((b) => <li key={b.check} className="rounded-full bg-tint px-3 py-1 text-xs text-body">{b.label}</li>)}
                  </ul>
                </div>
              )}
              {storefront.status === 'published' && (
                <button type="button" onClick={unpublish} className="mt-6 text-sm text-muted underline hover:text-body">Take the storefront down for now</button>
              )}
            </section>

            {storefront.stk && (
              <StkSetup stk={storefront.stk} onChange={(stk) => update({ ...storefront, stk: { ...storefront.stk, status: stk.stk_status, shortcode: stk.stk_shortcode, type: stk.stk_shortcode_type, has_passkey: true } })} />
            )}

            <section className="mt-8">
              <div className="flex items-center gap-2 text-lg font-semibold"><CalendarCheck className="h-5 w-5 text-accent" /> Bookings</div>
              {bookings.length === 0 ? (
                <div className="mt-3 text-sm text-muted">No bookings yet. When a couple accepts your terms, the booking appears here and a PDF copy of the agreement comes to {storefront.email || 'your email'}.</div>
              ) : (
                <ul className="mt-3 space-y-3">
                  {bookings.map((b) => (
                    <li key={b.id} className="rounded-3xl border border-line bg-white p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="font-semibold">{b.client?.wedding || 'A wedding'}</div>
                          <div className="mt-0.5 text-sm text-muted">
                            {[b.service, b.package, b.space].filter(Boolean).join(' · ')}{b.event_date && ` · ${b.event ? `${b.event}, ` : ''}${formatDate(b.event_date)}`}
                          </div>
                          <div className="mt-1 text-sm text-body">{kes(b.price)}{b.guests ? ` · ${b.guests} guests` : ''} · delivery {formatDate(b.delivery_date)} · terms version {b.terms_version}</div>
                          <div className="mt-1 text-sm text-muted">Booked by {b.client?.name} ({b.client?.email}) on {formatDate(b.accepted_at)}</div>
                          {b.notes && <div className="mt-1 text-sm text-body">“{b.notes}”</div>}
                        </div>
                        <span className="rounded-full bg-tint px-3 py-1 text-xs text-accent-strong">{b.status === 'accepted' ? 'Waiting for your answer' : BOOKING_STATUS[b.status]}</span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button type="button" onClick={async () => saveBlob(await myStorefrontService.downloadAgreement(b.id), `booking-${b.id}-agreement.pdf`)}
                          className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-body hover:bg-tint">
                          <Download className="h-4 w-4" /> Agreement (PDF)
                        </button>
                        {b.status === 'accepted' && (
                          <>
                            <button type="button" disabled={answering !== null} onClick={() => answer(b.id, 'confirm')}
                              className="inline-flex items-center gap-2 rounded-full bg-body px-4 py-2 text-sm font-semibold text-white hover:bg-ink disabled:opacity-60">
                              {answering === `${b.id}:confirm` && <Loader2 className="h-4 w-4 animate-spin" />} Confirm the booking
                            </button>
                            <button type="button" disabled={answering !== null} onClick={() => answer(b.id, 'decline')}
                              className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-body hover:bg-tint disabled:opacity-60">
                              Decline
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <OnboardingStepper open={editing} storefront={storefront} onChange={update} onClose={() => setEditing(false)} />
          </>
        )}
      </div>
    </div>
  );
}
