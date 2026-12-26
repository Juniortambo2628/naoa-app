import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Download, FileSignature, Search, Store, Wallet, X } from 'lucide-react';
import { Badge, Button } from '@okjt/ui';
import {
  AdminPageHero, AdminSummaryCards, AdminInput, AdminSelect, AdminTextarea, EmptyState, QueryError,
  useAdminAction, useRowSelection, useSearch,
} from '@okjt/dashboard';
import Page, { PickRow } from '../../components/admin/Page';
import { useBookings, useRunSheet } from '../../hooks/useApiHooks';
import { bookingService, storefrontService } from '../../services/api';
import { TwoPaneDialog, TwoPaneForm, FieldError } from '@okjt/dashboard';
import { storefrontSections } from '../../components/storefront/storefrontSections';
import {
  BOOKING_STATUS, CATEGORIES, houseRuleLines, kes, maxCapacity, priceText, saveBlob, termsLines,
} from '../../config/storefronts';

const VIEWS = [
  { id: 'bookings', label: 'Your bookings', icon: CalendarCheck, description: 'Who you’ve booked, and their agreements' },
  { id: 'find', label: 'Find vendors', icon: Search, description: 'Venues, caterers, photographers…' },
];
const niceDate = (d) => (d ? new Date(`${d.slice(0, 10)}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const STATUS_TONE = { accepted: 'wait', confirmed: 'ok', declined: 'risk', cancelled: 'neutral' };

/**
 * Vendors: find vendors and venues with storefronts on Naoa, read their
 * terms, and book them; then the bookings, each with its agreement. Booking
 * adds the vendor, a budget line with the payment schedule, to-dos for the
 * rules that need action, and (for venues) checks on the run-sheet.
 */
export default function AdminVendors() {
  const [view, setView] = useState('bookings');
  const [category, setCategory] = useState('');
  const [open, setOpen] = useState(null); // slug of the storefront being looked at
  const [booking, setBooking] = useState(null); // storefront being booked
  const { searchQuery } = useSearch();
  const { data: bookings, isLoading, isError, error, refetch } = useBookings();
  const directory = useQuery({
    queryKey: ['storefronts', { category, q: searchQuery }],
    queryFn: () => storefrontService.getAll({ category: category || undefined, q: searchQuery || undefined }).then((r) => r.data.data),
    enabled: view === 'find',
    placeholderData: (p) => p,
  });

  const invalidate = [['bookings'], ['budget'], ['tasks'], ['run-sheet'], ['plan-calendar']];
  const cancel = useAdminAction((id) => bookingService.cancel(id, null), {
    confirm: (id, refund) => `Cancel this booking? Under the terms you accepted, ${refund.refund_percent}% of what you’ve paid comes back${refund.days_before !== null ? ` (${refund.days_before} days before the event)` : ''}, plus any refundable deposit. Tell the vendor too.`,
    success: 'Booking cancelled', error: 'Could not cancel the booking.', invalidate,
  });

  const pick = useRowSelection(view === 'bookings' ? bookings?.data || [] : [], (b) => ({
    label: b.storefront?.name || 'Booking',
    actions: [
      { id: 'agreement', label: 'Agreement (PDF)', icon: Download, readOnly: true, onClick: async () => saveBlob(await bookingService.downloadAgreement(b.id), `booking-${b.id}-agreement.pdf`) },
      { id: 'storefront', label: 'Storefront', icon: Store, readOnly: true, hidden: !b.storefront, onClick: () => setOpen(b.storefront.slug) },
      {
        id: 'cancel-booking', label: 'Cancel booking', icon: X, variant: 'danger', hidden: !['accepted', 'confirmed'].includes(b.status), disabled: cancel.isPending?.(b.id),
        onClick: async () => cancel.run(b.id, (await bookingService.getRefund(b.id)).data.data),
      },
    ],
  }));

  if (isLoading) return <EmptyState loading />;
  if (isError && !bookings) return <div className="pt-8"><QueryError what="bookings" error={error} onRetry={refetch} /></div>;

  const live = (bookings?.data || []).filter((b) => ['accepted', 'confirmed'].includes(b.status));
  const cards = [
    { label: 'Booked', value: live.length, icon: CalendarCheck, color: '#A67B5B' },
    { label: 'Waiting for the vendor', value: live.filter((b) => b.status === 'accepted').length, icon: FileSignature, color: '#D4A59A' },
    { label: 'Total booked', value: live.length ? kes(live.reduce((s, b) => s + (b.price || 0), 0)) : '—', icon: Wallet, color: '#8B9A7D', hint: live.length ? 'On your budget' : '' },
  ];

  return (
    <Page
      selection={pick.selection}
      card={{
        actions: view === 'find' && (
          <div className="w-48">
            <AdminSelect aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Every category</option>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </AdminSelect>
          </div>
        ),
      }}
      search={view === 'find' ? 'Search vendors by name or town' : undefined}
      actions={[{ id: 'find-vendors', label: 'Find vendors', icon: Search, variant: 'secondary', readOnly: true, hidden: view === 'find', onClick: () => setView('find') }]}
      hero={(
        <AdminPageHero
          title="Vendors"
          description="Find vendors, read their terms and book them. Payments and deadlines go on your budget and to-do list."
          breadcrumb="Vendors"
        />
      )}
      summary={<AdminSummaryCards cards={cards} columns={3} />}
      panel={{ id: 'vendors', title: 'Vendors', icon: Store, items: VIEWS, activeId: view, onChange: setView }}
    >
      {view === 'bookings' && (
        !(bookings?.data || []).length ? (
          <EmptyState icon={CalendarCheck} message="No bookings yet. Find a vendor or venue, read their terms and book them here."
            action={{ label: 'Find vendors', icon: Search, onClick: () => setView('find'), readOnly: true }} />
        ) : (
          <ul className="divide-y divide-tone-100">
            {bookings.data.map((b) => (
              <PickRow
                key={b.id}
                title={b.storefront?.name}
                picked={pick.table.selectedId === b.id}
                onPick={() => pick.table.onSelect(pick.table.selectedId === b.id ? null : b.id)}
                trailing={<Badge tone={STATUS_TONE[b.status]}>{BOOKING_STATUS[b.status]}</Badge>}
              >
                <p className="text-sm text-tone-500">{[b.service?.name, b.package, b.space?.name].filter(Boolean).join(' · ')}{b.event && ` · ${b.event.name}`}{b.event_date && `, ${niceDate(b.event_date)}`}</p>
                <p className="mt-1 text-sm text-body">{kes(b.price)}{b.guests ? ` · ${b.guests} guests` : ''} · delivery {niceDate(b.delivery_date)} · terms version {b.terms_version}</p>
                <p className="mt-1 text-xs text-tone-500">Accepted {niceDate(b.accepted_at)}{b.emailed_to?.length ? `; agreement emailed to ${b.emailed_to.join(' and ')}` : ''}</p>
                {b.vendor_note && <p className="mt-2 text-sm text-body">{b.storefront?.name}: “{b.vendor_note}”</p>}
              </PickRow>
            ))}
          </ul>
        )
      )}

      {view === 'find' && (
        <div className="space-y-4">
          {directory.isLoading && <EmptyState loading />}
          {directory.isError && !directory.data && <QueryError what="the vendor directory" error={directory.error} onRetry={directory.refetch} />}
          {directory.data && !directory.data.length && <EmptyState icon={Store} message="No vendors match yet. Try another category or search." />}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(directory.data || []).map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => setOpen(s.slug)} className="flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-xl border border-tone-200 text-left transition-colors hover:border-accent">
                  <div className="relative aspect-[16/9] w-full bg-tint">{s.photo && <img src={s.photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}</div>
                  <div className="flex flex-1 flex-col p-4">
                    <span className="font-semibold text-ink">{s.name}</span>
                    <span className="text-xs text-tone-500">{[s.town, s.county].filter(Boolean).join(', ')} · {s.categories.map((c) => CATEGORIES[c] || c).join(', ')}</span>
                    <span className="mt-2 text-sm text-body">{s.starting_price ? `From ${kes(s.starting_price)}` : 'Price on request'}{s.max_capacity ? ` · up to ${s.max_capacity} guests` : ''}</span>
                    {s.badges.length > 0 && <span className="mt-2 text-xs text-positive-dark">{s.badges[0].label}</span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <StorefrontDialog slug={open} onClose={() => setOpen(null)} onBook={(s) => { setOpen(null); setBooking(s); }} />
      <BookingForm storefront={booking} onClose={() => setBooking(null)} onBooked={() => { setBooking(null); setView('bookings'); }} />
    </Page>
  );
}

/** A storefront in the dashboard: its sections as tabs (plan §5.1, information dialogs), and "Book". */
function StorefrontDialog({ slug, onClose, onBook }) {
  const [tab, setTab] = useState('about');
  const { data: s } = useQuery({
    queryKey: ['storefront', slug],
    queryFn: () => storefrontService.get(slug).then((r) => r.data.data),
    enabled: !!slug,
  });
  const sections = useMemo(() => (s ? storefrontSections(s, { heading: 'h3' }) : []), [s]);
  if (!slug || !s) return null;
  const current = sections.find((x) => x.id === tab) || sections[0];

  return (
    <TwoPaneDialog
      open
      title={s.name}
      subtitle={`${[s.town, s.county].filter(Boolean).join(', ')}${s.starting_price ? ` · from ${kes(s.starting_price)}` : ''}`}
      sections={sections.map(({ id, label }) => ({ id, label }))}
      active={current.id}
      onSelect={setTab}
      onClose={() => { setTab('about'); onClose(); }}
      footer={<Button edit variant="secondary" icon={FileSignature} onClick={() => { setTab('about'); onBook(s); }}>Book {s.name}</Button>}
    >
      {current.render()}
    </TwoPaneDialog>
  );
}

/**
 * Booking a storefront, in two panes: what, when and for how much, then the
 * terms to accept or decline, then a check. Nothing is booked until the
 * couple ticks that they accept these terms; declining is recorded too.
 */
function BookingForm({ storefront: s, onClose, onBooked }) {
  const { data: runSheet } = useRunSheet();
  const events = runSheet?.events || [];
  const book = useAdminAction((values) => bookingService.book(s.slug, values), {
    key: () => 'book', success: 'Booked. The agreement is on its way to you and the vendor.', error: 'Could not book.',
    invalidate: [['bookings'], ['budget'], ['tasks'], ['run-sheet'], ['plan-calendar'], ['suggestions']], rethrow: true,
  });
  const decline = useAdminAction(() => bookingService.decline(s.slug, s.terms.id), { success: 'You declined these terms. Nothing was booked.', invalidate: [['bookings']] });
  if (!s) return null;

  const service0 = s.services[0];
  const space0 = s.is_venue ? s.spaces[0] : null;
  const main = events.find((e) => e.is_main) || events[0];
  const priceOf = (v) => {
    const space = s.spaces.find((x) => String(x.id) === String(v.space_id));
    if (space) return (space.fee || 0) + (space.mandatory_extras || []).reduce((sum, e) => sum + Number(e.price || 0), 0);
    const service = s.services.find((x) => String(x.id) === String(v.service_id));
    const pkg = service?.packages?.find((p) => p.name === v.package);
    return pkg?.price ?? service?.price ?? 0;
  };
  const initial = {
    service_id: service0?.id ?? '', package: '', space_id: space0?.id ?? '', event_id: main?.id ?? '', guests: '',
    start_time: '', end_time: '', delivery_date: main?.event_date || '', price: '', notes: '', accept: false,
  };
  const event = (v) => events.find((e) => String(e.id) === String(v.event_id));
  const service = (v) => s.services.find((x) => String(x.id) === String(v.service_id));
  const space = (v) => s.spaces.find((x) => String(x.id) === String(v.space_id));

  return (
    <TwoPaneForm
      open
      title={`Book ${s.name}`}
      subtitle="You’ll read their terms before anything is booked."
      initial={initial}
      draftKey={`booking-${s.slug}`}
      submitLabel="Accept the terms and book"
      onClose={onClose}
      validate={(v) => ({
        service_id: s.services.length && !v.service_id ? 'Choose what you’re booking' : null,
        delivery_date: v.delivery_date ? null : 'Add the date they deliver (usually the event day)',
        guests: s.is_venue && v.guests && space(v) && Number(v.guests) > maxCapacity(space(v)) ? `${space(v).name} holds at most ${maxCapacity(space(v))}` : null,
        accept: v.accept ? null : 'Read the terms and tick that you accept them',
      })}
      onSubmit={async (v) => {
        await book.run({
          terms_id: s.terms.id, accept: true, service_id: v.service_id || null, package: v.package || null, space_id: v.space_id || null,
          event_id: v.event_id || null, guests: v.guests ? Number(v.guests) : null, start_time: v.start_time || null, end_time: v.end_time || null,
          delivery_date: v.delivery_date, price: v.price ? Number(v.price) : null, notes: v.notes || null,
        });
        onBooked();
      }}
      sections={[
        {
          id: 'what', label: 'What', hint: 'Service, package, space', fields: ['service_id', 'package', 'space_id'],
          render: ({ field, values, error }) => (
            <>
              <AdminSelect label="Service" required {...field('service_id')}>
                {s.services.map((x) => <option key={x.id} value={x.id}>{x.name}: {priceText(x)}</option>)}
              </AdminSelect>
              <FieldError message={error('service_id')} />
              {service(values)?.packages?.length > 0 && (
                <AdminSelect label="Package" {...field('package')}>
                  <option value="">No package</option>
                  {service(values).packages.map((p) => <option key={p.name} value={p.name}>{p.name}: {kes(p.price)}</option>)}
                </AdminSelect>
              )}
              {service(values)?.inclusions?.length > 0 && <p className="text-sm text-tone-500">Included: {service(values).inclusions.join(' · ')}</p>}
              {s.is_venue && (
                <AdminSelect label="Space" {...field('space_id')}>
                  {s.spaces.map((x) => <option key={x.id} value={x.id}>{x.name} (up to {maxCapacity(x)}): {kes(x.fee)}</option>)}
                </AdminSelect>
              )}
              {space(values)?.mandatory_extras?.length > 0 && <p className="text-sm text-tone-500">Compulsory with this space: {space(values).mandatory_extras.map((e) => `${e.label} ${kes(e.price)}`).join(' · ')}</p>}
            </>
          ),
          summary: (v) => [['Service', service(v)?.name], ['Package', v.package], ['Space', space(v)?.name]],
        },
        {
          id: 'when', label: 'When and how much', hint: 'Event, delivery, price', fields: ['event_id', 'guests', 'delivery_date', 'start_time', 'end_time', 'price', 'notes'],
          render: ({ field, values, error }) => (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AdminSelect label="For which event" {...field('event_id')}>
                  <option value="">The wedding day</option>
                  {events.map((e) => <option key={e.id} value={e.id}>{e.name}{e.event_date ? ` (${niceDate(e.event_date)})` : ''}</option>)}
                </AdminSelect>
                <AdminInput label="Guests" type="number" min="1" {...field('guests')} />
                <AdminInput label="They deliver on" type="date" required {...field('delivery_date')} />
                <AdminInput label="Agreed price (KES)" type="number" min="0" placeholder={kes(priceOf(values))} {...field('price')} />
                {!s.is_venue && <AdminInput label="Start time" type="time" {...field('start_time')} />}
                {!s.is_venue && <AdminInput label="End time" type="time" {...field('end_time')} />}
              </div>
              <FieldError message={error('delivery_date') || error('guests')} />
              <p className="text-xs text-tone-500">Leave the price empty to use {kes(priceOf(values))} from the storefront{event(values)?.event_date ? '' : '; payment due dates follow your wedding date'}.</p>
              <AdminTextarea label="Notes for the vendor" rows={2} {...field('notes')} />
            </>
          ),
          summary: (v) => [['Event', event(v)?.name || 'The wedding day'], ['Guests', v.guests], ['Delivery', niceDate(v.delivery_date)], ['Price', kes(v.price || priceOf(v))]],
        },
        {
          id: 'terms', label: 'Their terms', hint: 'Accept or decline', fields: ['accept'],
          render: ({ values, setValues, error }) => (
            <>
              <p className="text-sm text-tone-500">Version {s.terms?.version}. If you accept, you and {s.name} each get a PDF copy by email straight away. Naoa isn’t a party to the booking and never handles the money: you pay {s.name} directly.</p>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-2 rounded-xl border border-line p-3 text-sm sm:grid-cols-[10rem_1fr]">
                {termsLines(s.terms).map(([label, value]) => (
                  <div key={label} className="contents"><dt className="text-tone-500">{label}</dt><dd className="text-body">{value}</dd></div>
                ))}
              </dl>
              {s.is_venue && (
                <div className="text-sm">
                  <p className="font-medium text-ink">House rules</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-body">{houseRuleLines(s.terms?.house_rules).map((l) => <li key={l}>{l}</li>)}</ul>
                </div>
              )}
              <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-tint p-3 text-sm text-body">
                <input type="checkbox" name="accept" checked={values.accept} onChange={(e) => setValues((v) => ({ ...v, accept: e.target.checked }))} className="mt-1 accent-accent" />
                <span>I’ve read {s.name}’s terms (version {s.terms?.version}) and accept them for this booking.</span>
              </label>
              <FieldError message={error('accept')} />
              <Button edit size="sm" variant="text" onClick={async () => { await decline.run(); onClose(); }}>Decline these terms</Button>
            </>
          ),
          summary: (v) => [['Terms', v.accept ? `Accepted (version ${s.terms?.version})` : null]],
        },
      ]}
    />
  );
}
