import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { Button } from '@okjt/ui';
import { AdminInput, AdminSelect, AdminTextarea } from '@okjt/dashboard';
import { TwoPaneDialog, FieldError } from '@okjt/dashboard';
import { myStorefrontService } from '../../services/api';
import {
  BUSINESS_TYPES, CATEGORIES, COUNTIES, DUE_RULES, EXTRA_UNITS, LAYOUTS, MEAL_PLAN_CODES, PAYMENT_METHODS, SETTINGS, STEPS,
} from '../../config/storefronts';

/** What each step sends, taken from the storefront as the server returned it. */
const fromStorefront = (s) => ({
  business: {
    legal_name: s.legal_name || '', trading_name: s.trading_name || '', business_type: s.business_type || '', kra_pin: s.kra_pin || '',
    brs_number: s.brs_number || '', phone: s.phone || '', email: s.email || '', website: s.website || '', county: s.county || '',
    town: s.town || '', description: s.description || '', is_venue: !!s.is_venue,
  },
  services: { services: (s.services || []).map((x) => ({ ...x, inclusions_text: (x.inclusions || []).join('\n'), packages: x.packages || [], extras: x.extras || [] })) },
  terms: {
    payment_stages: s.terms?.payment_stages || [], refundable_deposit: s.terms?.refundable_deposit ?? '', refund_note: s.terms?.refund_note || '',
    cancellation_by_client: s.terms?.cancellation_by_client || [], cancellation_by_vendor: s.terms?.cancellation_by_vendor || '',
    postponement: s.terms?.postponement || '', late_delivery: s.terms?.late_delivery || '', delivery_time: s.terms?.delivery_time || '',
    guest_count: { minimum: '', tolerance_percent: '', note: '', ...(s.terms?.guest_count || {}) },
    overtime: { rate_per_hour: '', note: '', ...(s.terms?.overtime || {}) },
    complaints_channel: s.complaints_channel || '',
  },
  payments: { payment_methods: s.payment_methods || [], etims: s.etims === 'checked' ? 'self_declared' : (s.etims || 'none') },
  venue: {
    house_rules: { hire_from: '', hire_until: '', music_off_by: '', no_music_cutoff: false, setup_from: '', breakdown_by: '', breakdown_next_day: false, breakdown_penalty: '', caterer_insurance: false, no_plastic_walkways: false, other: [], ...(s.terms?.house_rules || {}) },
    spaces: (s.spaces || []).map((x) => ({ ...x, capacity: x.capacity || {}, mandatory_extras: x.mandatory_extras || [], optional_extras: x.optional_extras || [] })),
    room_types: (s.room_types || []).map((x) => ({ ...x, rates: x.rates || {} })),
  },
});

const blankToNull = (v) => (v === '' || v === undefined ? null : v);
const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

/** The step's values as the API takes them. */
const toPayload = (step, d) => {
  if (step === 'business') return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, k === 'is_venue' ? v : blankToNull(v)]));
  if (step === 'services') {
    return {
      services: d.services.map((x) => ({
        id: x.id, category: x.category, name: x.name, description: blankToNull(x.description), price_type: x.price_type, price: num(x.price),
        price_includes_tax: x.price_includes_tax !== false, inclusions: (x.inclusions_text || '').split('\n').map((l) => l.trim()).filter(Boolean),
        packages: x.packages.filter((p) => p.name).map((p) => ({ name: p.name, price: num(p.price) ?? 0 })),
        extras: x.extras.filter((e) => e.label).map((e) => ({ label: e.label, price: num(e.price) ?? 0, unit: e.unit || 'flat' })),
      })),
    };
  }
  if (step === 'terms') {
    return {
      ...d,
      payment_stages: d.payment_stages.map((st) => ({ ...st, percent: st.refundable ? 0 : num(st.percent) ?? 0, offset_days: num(st.offset_days) })),
      cancellation_by_client: d.cancellation_by_client.map((c) => ({ days_before: num(c.days_before) ?? 0, refund_percent: num(c.refund_percent) ?? 0 })),
      refundable_deposit: num(d.refundable_deposit),
      guest_count: { minimum: num(d.guest_count.minimum), tolerance_percent: num(d.guest_count.tolerance_percent), note: blankToNull(d.guest_count.note) },
      overtime: { rate_per_hour: num(d.overtime.rate_per_hour), note: blankToNull(d.overtime.note) },
    };
  }
  if (step === 'payments') return { payment_methods: d.payment_methods.filter((m) => m.number), etims: d.etims };
  if (step === 'venue') {
    const r = d.house_rules;
    return {
      house_rules: {
        ...r, hire_from: blankToNull(r.hire_from), hire_until: blankToNull(r.hire_until), music_off_by: r.no_music_cutoff ? null : blankToNull(r.music_off_by),
        setup_from: blankToNull(r.setup_from), breakdown_by: blankToNull(r.breakdown_by), breakdown_penalty: num(r.breakdown_penalty), other: (r.other || []).filter(Boolean),
      },
      spaces: d.spaces.filter((x) => x.name).map((x) => ({
        id: x.id, name: x.name, setting: x.setting || 'outdoor', area_sqm: num(x.area_sqm), fee: num(x.fee), embed_url: blankToNull(x.embed_url),
        capacity: Object.fromEntries(Object.entries(x.capacity).filter(([, v]) => v !== '' && v !== null).map(([k, v]) => [k, Number(v)])),
        mandatory_extras: x.mandatory_extras.filter((e) => e.label).map((e) => ({ label: e.label, price: num(e.price) ?? 0 })),
        optional_extras: x.optional_extras.filter((e) => e.label).map((e) => ({ label: e.label, price: num(e.price) ?? 0 })),
      })),
      room_types: d.room_types.filter((x) => x.name).map((x) => ({
        id: x.id, name: x.name, count: num(x.count) ?? 1,
        rates: Object.fromEntries(Object.entries(x.rates).filter(([, v]) => v !== '' && v !== null).map(([k, v]) => [k, Number(v)])),
      })),
    };
  }
  return {};
};

/** A list of rows (stages, extras, spaces…) with add and remove. */
function Rows({ items, onChange, blank, addLabel, render, label }) {
  const update = (i, patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={item.id || i} className="rounded-xl border border-line p-3">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1 space-y-3">{render(item, (patch) => update(i, patch), i)}</div>
            <Button size="icon-sm" variant="danger" icon={Trash2} aria-label={`Remove ${label} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))} />
          </div>
        </div>
      ))}
      <Button size="sm" icon={Plus} onClick={() => onChange([...items, blank()])}>{addLabel}</Button>
    </div>
  );
}

const Check2 = ({ label, checked, onChange, hint }) => (
  <label className="flex cursor-pointer items-start gap-3 text-sm text-body">
    <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 accent-accent" />
    <span>{label}{hint && <span className="block text-xs text-tone-500">{hint}</span>}</span>
  </label>
);

const VERIFICATION_LABELS = { kra_pin_format: 'KRA PIN format', kra_pin_lookup: 'KRA PIN name check', brs_cr12: 'Company registration (CR12)' };
const STATUS_STYLE = { passed: 'text-positive-dark', failed: 'text-amber-800', pending: 'text-tone-500', unavailable: 'text-tone-500' };
const STATUS_WORD = { passed: 'Passed', failed: 'Needs attention', pending: 'Waiting for Naoa', unavailable: 'Not available yet' };

/**
 * A vendor's onboarding, in the shared two-pane dialog (plan §4.6, §5.1):
 * business details → checks → services → terms → payment methods → photos →
 * (venues) spaces and rules → review. Full-screen on phones. Each step is
 * saved to Naoa as the vendor goes (a moment after they stop typing, and when
 * they move on), so nothing is lost; the review lists anything still missing
 * with links back, and publishing waits until nothing is.
 */
export default function OnboardingStepper({ open, storefront, onClose, onChange }) {
  const [drafts, setDrafts] = useState(() => fromStorefront(storefront));
  const [active, setActive] = useState(storefront.step || 'business');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [visited, setVisited] = useState(() => new Set());
  const [busy, setBusy] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    if (open) {
      setDrafts(fromStorefront(storefront));
      setActive(storefront.step && STEPS.some((s) => s.id === storefront.step) ? storefront.step : 'business');
      setVisited(new Set());
      setDirty(false);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const steps = STEPS.filter((s) => s.id !== 'venue' || drafts.business.is_venue);
  const missing = storefront.missing || {};
  const index = steps.findIndex((s) => s.id === active);

  const save = useCallback(async (step = active, nextStep = null) => {
    clearTimeout(timer.current);
    if (!['business', 'services', 'terms', 'payments', 'venue'].includes(step) || (!dirty && !nextStep)) {
      if (nextStep) {
        const res = await myStorefrontService.setStep(nextStep).catch(() => null);
        if (res) onChange(res.data.data);
      }
      return true;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const res = await myStorefrontService.save(step, { ...toPayload(step, drafts[step]), ...(nextStep ? { next_step: nextStep } : {}) });
      onChange(res.data.data);
      setDirty(false);
      // Saved rows get their ids (so a floor plan can be added to a new space).
      if (step === 'services' || step === 'venue') setDrafts((d) => ({ ...d, [step]: fromStorefront(res.data.data)[step] }));
      return true;
    } catch (err) {
      const errors = err.response?.data?.errors;
      setSaveError(errors ? Object.values(errors)[0][0] : (err.response?.data?.message || 'Couldn’t save. Check your connection and try again.'));
      return false;
    } finally {
      setSaving(false);
    }
  }, [active, dirty, drafts, onChange]);

  // Saved a moment after the vendor stops typing.
  useEffect(() => {
    if (!open || !dirty) return undefined;
    timer.current = setTimeout(() => { save(); }, 1500);
    return () => clearTimeout(timer.current);
  }, [drafts, dirty, open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const go = async (id) => {
    if (id === active) return;
    if (await save(active, id)) {
      setVisited((v) => new Set(v).add(active));
      setActive(id);
    }
  };
  const close = async () => { await save(); onClose(); };

  const d = drafts[active];
  const setStep = (patch) => { setDrafts((all) => ({ ...all, [active]: { ...all[active], ...patch } })); setDirty(true); };
  const field = (name) => ({ name, value: d[name] ?? '', onChange: (e) => setStep({ [name]: e.target.value }) });
  const errorFor = (step, name) => (visited.has(step) || active === 'review' ? missing[step]?.find((m) => m.field === name || m.field.startsWith(`${name}.`))?.message : null);
  const run = async (key, fn) => {
    setBusy(key);
    setSaveError(null);
    try {
      const res = await fn();
      onChange(res.data.data);
    } catch (err) {
      setSaveError(err.response?.data?.message || err.response?.data?.errors?.file?.[0] || err.response?.data?.errors?.photo?.[0] || 'That didn’t work. Try again.');
    } finally {
      setBusy(null);
    }
  };
  const subtitle = saveError || (saving ? 'Saving…' : dirty ? 'Changes not saved yet' : 'Saved to Naoa as you go');

  return (
    <TwoPaneDialog
      open
      title={storefront.status === 'published' ? 'Edit your storefront' : 'Set up your storefront'}
      subtitle={subtitle}
      sections={steps.map((s) => ({
        id: s.id, label: s.label,
        hint: s.id === 'review' ? (storefront.complete ? 'Ready to publish' : `${Object.values(missing).flat().length} still needed`) : (missing[s.id] && visited.has(s.id) ? `${missing[s.id].length} still needed` : s.hint),
        done: s.id !== 'review' && !missing[s.id] && (visited.has(s.id) || storefront.status === 'published'),
      }))}
      active={active}
      onSelect={go}
      onClose={close}
      footer={(
        <>
          {active !== 'review' && <Button variant="secondary" icon={ArrowRight} loading={saving} onClick={() => go(steps[index + 1].id)}>Save and continue</Button>}
          {active === 'review' && storefront.status !== 'published' && (
            <Button variant="secondary" icon={Check} loading={busy === 'publish'} disabled={!storefront.complete} onClick={() => run('publish', () => myStorefrontService.publish())}>Publish my storefront</Button>
          )}
          {active === 'review' && storefront.status === 'published' && <Button variant="secondary" onClick={close}>Done</Button>}
        </>
      )}
    >
      <div className="space-y-4">
        {active !== 'review' && missing[active] && visited.has(active) && (
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-semibold">Still needed before you can publish:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">{missing[active].map((m) => <li key={m.field}>{m.message}</li>)}</ul>
          </div>
        )}

        {active === 'business' && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminInput label="Legal name (as KRA has it)" required {...field('legal_name')} />
              <AdminInput label="Trading name (what couples see)" {...field('trading_name')} />
            </div>
            <FieldError message={errorFor('business', 'legal_name')} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminSelect label="Business type" required {...field('business_type')}>
                <option value="">Choose…</option>
                {Object.entries(BUSINESS_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </AdminSelect>
              <AdminInput label="KRA PIN" required placeholder="e.g. P051234567X" {...field('kra_pin')} />
              {['company', 'partnership'].includes(d.business_type) && <AdminInput label="Registration number (BRS)" required placeholder="e.g. PVT-AB12CD3" {...field('brs_number')} />}
            </div>
            <FieldError message={errorFor('business', 'business_type') || errorFor('business', 'kra_pin') || errorFor('business', 'brs_number')} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminInput label="Phone" required type="tel" {...field('phone')} />
              <AdminInput label="Email" required type="email" {...field('email')} />
              <AdminSelect label="County" required {...field('county')}>
                <option value="">Choose…</option>
                {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </AdminSelect>
              <AdminInput label="Town or area" {...field('town')} />
              <AdminInput label="Website (optional)" type="url" placeholder="https://" {...field('website')} />
            </div>
            <FieldError message={errorFor('business', 'phone') || errorFor('business', 'email') || errorFor('business', 'county')} />
            <AdminTextarea label="About your business" required rows={4} placeholder="What you do, for which kinds of weddings, and what makes you different." {...field('description')} />
            <FieldError message={errorFor('business', 'description')} />
            <Check2 label="We are a venue" hint="Adds a step for your spaces, capacities, rooms and house rules." checked={d.is_venue} onChange={(v) => setStep({ is_venue: v })} />
          </>
        )}

        {active === 'verification' && (
          <>
            <p className="text-sm text-tone-500">Couples see exactly what Naoa checked and when, for example “KRA PIN format checked, 12 Nov 2026”. We never show a bare “Verified”.</p>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {['kra_pin_format', 'kra_pin_lookup', ...(drafts.business.business_type === 'company' ? ['brs_cr12'] : [])].map((check) => {
                const v = (storefront.verifications || []).find((x) => x.check === check);
                return (
                  <li key={check} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2.5 text-sm">
                    <span className="text-ink">{VERIFICATION_LABELS[check]}{v?.detail && <span className="block text-xs text-tone-500">{v.detail}</span>}</span>
                    <span className={`font-medium ${STATUS_STYLE[v?.status] || 'text-tone-500'}`}>{v ? STATUS_WORD[v.status] : 'Not checked yet'}</span>
                  </li>
                );
              })}
            </ul>
            <Button icon={ShieldCheck} loading={busy === 'pin'} disabled={!drafts.business.kra_pin} onClick={() => run('pin', () => myStorefrontService.checkPin())}>Check my KRA PIN</Button>
            {drafts.business.business_type === 'company' && (
              <label className="block text-sm text-body">
                <span className="font-medium">Upload your CR12</span>
                <span className="block text-xs text-tone-500">From the Business Registration Service, less than a year old. PDF or a clear photo. Only Naoa staff see it.</span>
                <input type="file" accept="application/pdf,image/*" className="mt-2 block text-sm" disabled={busy === 'cr12'}
                  onChange={(e) => e.target.files[0] && run('cr12', () => myStorefrontService.uploadCr12(e.target.files[0]))} />
              </label>
            )}
            <FieldError message={missing.verification?.[0]?.message && visited.has('verification') ? missing.verification[0].message : null} />
          </>
        )}

        {active === 'services' && (
          <Rows
            label="service"
            items={d.services}
            onChange={(services) => setStep({ services })}
            addLabel="Add a service"
            blank={() => ({ category: drafts.business.is_venue ? 'venue' : 'other', name: '', price_type: 'from', price: '', price_includes_tax: true, inclusions_text: '', packages: [], extras: [] })}
            render={(x, update, i) => (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <AdminSelect label="Category" value={x.category} onChange={(e) => update({ category: e.target.value })}>
                    {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </AdminSelect>
                  <AdminInput label="Service name" required value={x.name} onChange={(e) => update({ name: e.target.value })} placeholder="e.g. Full-day photography" />
                  <AdminSelect label="Price" value={x.price_type} onChange={(e) => update({ price_type: e.target.value })}>
                    <option value="from">Starting price</option>
                    <option value="total">Total price</option>
                  </AdminSelect>
                  <AdminInput label="Amount (KES)" required type="number" min="0" value={x.price ?? ''} onChange={(e) => update({ price: e.target.value })} />
                </div>
                <Check2 label="The price includes taxes" checked={x.price_includes_tax !== false} onChange={(v) => update({ price_includes_tax: v })} />
                <AdminTextarea label="Exactly what’s included (one per line)" required rows={3} value={x.inclusions_text} onChange={(e) => update({ inclusions_text: e.target.value })} placeholder={'e.g. 8 hours of coverage\n300 edited photos\nOnline gallery'} />
                <FieldError message={errorFor('services', `services.${i}`)} />
                <p className="text-sm font-medium text-ink">Packages (optional)</p>
                <Rows label="package" items={x.packages} onChange={(packages) => update({ packages })} addLabel="Add a package" blank={() => ({ name: '', price: '' })}
                  render={(p, up) => (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <AdminInput label="Package name" value={p.name} onChange={(e) => up({ name: e.target.value })} />
                      <AdminInput label="Price (KES)" type="number" min="0" value={p.price ?? ''} onChange={(e) => up({ price: e.target.value })} />
                    </div>
                  )} />
                <p className="text-sm font-medium text-ink">Extras couples can add</p>
                <Rows label="extra" items={x.extras} onChange={(extras) => update({ extras })} addLabel="Add an extra" blank={() => ({ label: '', price: '', unit: 'per_hour' })}
                  render={(e, up) => (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <AdminInput label="Extra" value={e.label} onChange={(ev) => up({ label: ev.target.value })} placeholder="e.g. Overtime" />
                      <AdminInput label="Price (KES)" type="number" min="0" value={e.price ?? ''} onChange={(ev) => up({ price: ev.target.value })} />
                      <AdminSelect label="Charged" value={e.unit} onChange={(ev) => up({ unit: ev.target.value })}>
                        {Object.entries(EXTRA_UNITS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </AdminSelect>
                    </div>
                  )} />
              </>
            )}
          />
        )}

        {active === 'terms' && (
          <>
            <p className="text-sm text-tone-500">Couples read these before they accept a booking, and both of you get a PDF copy. Once a couple has accepted, a change becomes a new version for later bookings.</p>
            <p className="text-sm font-medium text-ink">Payment schedule</p>
            <Rows label="payment stage" items={d.payment_stages} onChange={(payment_stages) => setStep({ payment_stages })} addLabel="Add a stage"
              blank={() => ({ label: '', percent: '', due_rule: 'on_signing', offset_days: '', refundable: false })}
              render={(st, up) => (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <AdminInput label="Stage" value={st.label} onChange={(e) => up({ label: e.target.value })} placeholder="e.g. Deposit" />
                    {!st.refundable && <AdminInput label="% of the price" type="number" min="0" max="100" value={st.percent ?? ''} onChange={(e) => up({ percent: e.target.value })} />}
                    <AdminSelect label="When" value={st.due_rule} onChange={(e) => up({ due_rule: e.target.value })}>
                      {Object.entries(DUE_RULES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </AdminSelect>
                    {['before_event', 'after_event'].includes(st.due_rule) && <AdminInput label="Days" type="number" min="0" value={st.offset_days ?? ''} onChange={(e) => up({ offset_days: e.target.value })} />}
                  </div>
                  <Check2 label="Refundable deposit (comes back after the event)" checked={st.refundable} onChange={(v) => up({ refundable: v })} />
                </>
              )} />
            <FieldError message={errorFor('terms', 'payment_stages')} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminInput label="Refundable deposit (KES)" type="number" min="0" {...field('refundable_deposit')} />
            </div>
            <AdminTextarea label="Which amounts are refundable, and which aren’t" required rows={2} {...field('refund_note')} />
            <FieldError message={errorFor('terms', 'refund_note')} />
            <p className="text-sm font-medium text-ink">If a client cancels</p>
            <Rows label="cancellation tier" items={d.cancellation_by_client} onChange={(cancellation_by_client) => setStep({ cancellation_by_client })} addLabel="Add a tier"
              blank={() => ({ days_before: '', refund_percent: '' })}
              render={(c, up) => (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <AdminInput label="At least this many days before" type="number" min="0" value={c.days_before ?? ''} onChange={(e) => up({ days_before: e.target.value })} />
                  <AdminInput label="% of what was paid that comes back" type="number" min="0" max="100" value={c.refund_percent ?? ''} onChange={(e) => up({ refund_percent: e.target.value })} />
                </div>
              )} />
            <FieldError message={errorFor('terms', 'cancellation_by_client')} />
            <AdminTextarea label="If you have to cancel" required rows={2} {...field('cancellation_by_vendor')} />
            <AdminTextarea label="Postponing" required rows={2} {...field('postponement')} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminInput label="When you deliver" required placeholder="e.g. On the day; photos within 8 weeks" {...field('delivery_time')} />
            </div>
            <AdminTextarea label="If you deliver late" required rows={2} {...field('late_delivery')} />
            <FieldError message={errorFor('terms', 'cancellation_by_vendor') || errorFor('terms', 'postponement') || errorFor('terms', 'delivery_time') || errorFor('terms', 'late_delivery')} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <AdminInput label="Minimum guests" type="number" min="0" value={d.guest_count.minimum ?? ''} onChange={(e) => setStep({ guest_count: { ...d.guest_count, minimum: e.target.value } })} />
              <AdminInput label="Final numbers may vary by (%)" type="number" min="0" max="100" value={d.guest_count.tolerance_percent ?? ''} onChange={(e) => setStep({ guest_count: { ...d.guest_count, tolerance_percent: e.target.value } })} />
              <AdminInput label="Or a note" placeholder="e.g. Price doesn’t depend on guests" value={d.guest_count.note ?? ''} onChange={(e) => setStep({ guest_count: { ...d.guest_count, note: e.target.value } })} />
              <AdminInput label="Overtime per hour (KES)" type="number" min="0" value={d.overtime.rate_per_hour ?? ''} onChange={(e) => setStep({ overtime: { ...d.overtime, rate_per_hour: e.target.value } })} />
              <div className="sm:col-span-2">
                <AdminInput label="Or how extra time works" value={d.overtime.note ?? ''} onChange={(e) => setStep({ overtime: { ...d.overtime, note: e.target.value } })} />
              </div>
            </div>
            <FieldError message={errorFor('terms', 'guest_count') || errorFor('terms', 'overtime')} />
            <AdminTextarea label="How clients raise a complaint, and how fast you reply" required rows={2} {...field('complaints_channel')} />
            <FieldError message={errorFor('terms', 'complaints_channel')} />
          </>
        )}

        {active === 'payments' && (
          <>
            <p className="text-sm text-tone-500">Couples pay you directly. Naoa never receives or holds money; it uses these details to match the couple’s payment messages to you.</p>
            <Rows label="payment method" items={d.payment_methods} onChange={(payment_methods) => setStep({ payment_methods })} addLabel="Add a way to pay"
              blank={() => ({ method: 'mpesa_paybill', number: '', account: '' })}
              render={(m, up) => (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <AdminSelect label="Method" value={m.method} onChange={(e) => up({ method: e.target.value })}>
                    {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </AdminSelect>
                  <AdminInput label={{ mpesa_paybill: 'Paybill number', mpesa_till: 'Till number', mpesa_number: 'Phone number', bank: 'Account number' }[m.method]} value={m.number} onChange={(e) => up({ number: e.target.value })} />
                  {m.method === 'mpesa_paybill' && <AdminInput label="Account number to use" value={m.account || ''} onChange={(e) => up({ account: e.target.value })} />}
                  {m.method === 'bank' && <AdminInput label="Bank and branch" value={m.bank || ''} onChange={(e) => up({ bank: e.target.value })} />}
                </div>
              )} />
            <FieldError message={errorFor('payments', 'payment_methods')} />
            <Check2 label="We issue eTIMS invoices" hint="Shown as “self-declared” until Naoa has checked one of your recent invoices." checked={d.etims === 'self_declared'} onChange={(v) => setStep({ etims: v ? 'self_declared' : 'none' })} />
          </>
        )}

        {active === 'portfolio' && (
          <>
            <p className="text-sm text-tone-500">Photos of your own work. At least 3; the first is the one couples see in the directory.</p>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(storefront.photos || []).map((p) => (
                <li key={p.id} className="relative overflow-hidden rounded-xl border border-line">
                  <img src={p.url} alt={p.caption || ''} className="aspect-[4/3] w-full object-cover" />
                  <div className="absolute right-1 top-1">
                    <Button size="icon-sm" variant="danger" icon={Trash2} aria-label="Remove this photo" onClick={() => run(`photo-${p.id}`, () => myStorefrontService.removePhoto(p.id))} />
                  </div>
                </li>
              ))}
            </ul>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-body hover:bg-tint">
              <Upload className="h-4 w-4" aria-hidden="true" /> {busy === 'photo' ? 'Uploading…' : 'Add photos'}
              <input type="file" accept="image/*" multiple className="sr-only" disabled={busy === 'photo'}
                onChange={async (e) => {
                  const files = [...e.target.files];
                  e.target.value = '';
                  for (const f of files) await run('photo', () => myStorefrontService.addPhoto(f));
                }} />
            </label>
            <FieldError message={errorFor('portfolio', 'photos')} />
          </>
        )}

        {active === 'venue' && (
          <>
            <p className="text-sm font-medium text-ink">House rules</p>
            <p className="text-sm text-tone-500">When a couple books you, these become checks on their run-sheet (music after your cut-off, slots outside your hours, late breakdown) and to-dos (caterer insurance, set-up times).</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[['hire_from', 'Open from'], ['hire_until', 'Open until'], ['music_off_by', 'Music off by'], ['breakdown_by', 'Breakdown done by']].map(([k, label]) => (
                <AdminInput key={k} label={label} type="time" disabled={k === 'music_off_by' && d.house_rules.no_music_cutoff} value={d.house_rules[k] || ''} onChange={(e) => setStep({ house_rules: { ...d.house_rules, [k]: e.target.value } })} />
              ))}
              <AdminInput label="Late breakdown charge (KES)" type="number" min="0" value={d.house_rules.breakdown_penalty ?? ''} onChange={(e) => setStep({ house_rules: { ...d.house_rules, breakdown_penalty: e.target.value } })} />
              <AdminSelect label="Set-up" value={d.house_rules.setup_from || ''} onChange={(e) => setStep({ house_rules: { ...d.house_rules, setup_from: e.target.value } })}>
                <option value="">No rule</option>
                <option value="day_before">From the day before</option>
                <option value="same_day">Only on the day</option>
              </AdminSelect>
            </div>
            <FieldError message={errorFor('venue', 'house_rules')} />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Check2 label="No time limit for music" checked={d.house_rules.no_music_cutoff} onChange={(v) => setStep({ house_rules: { ...d.house_rules, no_music_cutoff: v } })} />
              <Check2 label="Breakdown can finish the next day" checked={d.house_rules.breakdown_next_day} onChange={(v) => setStep({ house_rules: { ...d.house_rules, breakdown_next_day: v } })} />
              <Check2 label="Outside caterers must show insurance" checked={d.house_rules.caterer_insurance} onChange={(v) => setStep({ house_rules: { ...d.house_rules, caterer_insurance: v } })} />
              <Check2 label="No plastic walkways" checked={d.house_rules.no_plastic_walkways} onChange={(v) => setStep({ house_rules: { ...d.house_rules, no_plastic_walkways: v } })} />
            </div>
            <AdminTextarea label="Other rules (one per line)" rows={2} value={(d.house_rules.other || []).join('\n')} onChange={(e) => setStep({ house_rules: { ...d.house_rules, other: e.target.value.split('\n') } })} />

            <p className="text-sm font-medium text-ink">Spaces</p>
            <Rows label="space" items={d.spaces} onChange={(spaces) => setStep({ spaces })} addLabel="Add a space"
              blank={() => ({ name: '', setting: 'outdoor', area_sqm: '', capacity: {}, fee: '', mandatory_extras: [], optional_extras: [], embed_url: '' })}
              render={(x, up) => (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <AdminInput label="Name" value={x.name} onChange={(e) => up({ name: e.target.value })} placeholder="e.g. Main Garden" />
                    <AdminSelect label="Setting" value={x.setting} onChange={(e) => up({ setting: e.target.value })}>
                      {Object.entries(SETTINGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </AdminSelect>
                    <AdminInput label="Fee (KES)" type="number" min="0" value={x.fee ?? ''} onChange={(e) => up({ fee: e.target.value })} />
                    {Object.entries(LAYOUTS).map(([k, v]) => (
                      <AdminInput key={k} label={`${v} guests`} type="number" min="0" value={x.capacity[k] ?? ''} onChange={(e) => up({ capacity: { ...x.capacity, [k]: e.target.value } })} />
                    ))}
                    <AdminInput label="Area (m²)" type="number" min="0" value={x.area_sqm ?? ''} onChange={(e) => up({ area_sqm: e.target.value })} />
                    <div className="sm:col-span-2">
                      <AdminInput label="Virtual tour link (optional)" type="url" placeholder="https://" value={x.embed_url || ''} onChange={(e) => up({ embed_url: e.target.value })} />
                    </div>
                  </div>
                  <p className="text-xs font-medium text-ink">Compulsory extras</p>
                  <Rows label="compulsory extra" items={x.mandatory_extras} onChange={(mandatory_extras) => up({ mandatory_extras })} addLabel="Add a compulsory extra" blank={() => ({ label: '', price: '' })}
                    render={(e, u) => (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <AdminInput label="Extra" value={e.label} onChange={(ev) => u({ label: ev.target.value })} placeholder="e.g. Security" />
                        <AdminInput label="Price (KES)" type="number" min="0" value={e.price ?? ''} onChange={(ev) => u({ price: ev.target.value })} />
                      </div>
                    )} />
                  {x.id ? (
                    <label className="block text-sm text-body">
                      Floor plan {x.floor_plan_url && <a href={x.floor_plan_url} target="_blank" rel="noreferrer" className="text-accent hover:underline">(view)</a>}
                      <input type="file" accept="application/pdf,image/*" className="mt-1 block text-sm"
                        onChange={(e) => e.target.files[0] && run('plan', () => myStorefrontService.uploadFloorPlan(x.id, e.target.files[0]))} />
                    </label>
                  ) : <p className="text-xs text-tone-500">Save the space to add its floor plan.</p>}
                </>
              )} />
            <FieldError message={errorFor('venue', 'spaces')} />

            <p className="text-sm font-medium text-ink">Rooms (optional)</p>
            <Rows label="room type" items={d.room_types} onChange={(room_types) => setStep({ room_types })} addLabel="Add a room type"
              blank={() => ({ name: '', count: 1, rates: {} })}
              render={(x, up) => (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <AdminInput label="Room type" value={x.name} onChange={(e) => up({ name: e.target.value })} placeholder="e.g. Garden cottage" />
                  <AdminInput label="How many" type="number" min="1" value={x.count ?? ''} onChange={(e) => up({ count: e.target.value })} />
                  {Object.entries(MEAL_PLAN_CODES).map(([k, v]) => (
                    <AdminInput key={k} label={`${v} per night`} type="number" min="0" value={x.rates[k] ?? ''} onChange={(e) => up({ rates: { ...x.rates, [k]: e.target.value } })} />
                  ))}
                </div>
              )} />
          </>
        )}

        {active === 'review' && (
          <>
            {storefront.complete ? (
              <div role="status" className="rounded-xl border border-line bg-tint p-3 text-sm text-body">
                {storefront.status === 'published'
                  ? 'Your storefront is live. Changes you make are saved straight away.'
                  : 'Everything required is filled in. Publish to appear in Naoa’s directory of vendors and venues.'}
              </div>
            ) : (
              <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-semibold">Before you can publish:</p>
                <ul className="mt-1 space-y-2">
                  {steps.filter((s) => missing[s.id]).map((s) => (
                    <li key={s.id}>
                      <button type="button" className="font-medium underline" onClick={() => go(s.id)}>{s.label}</button>
                      <ul className="mt-0.5 list-disc pl-5">{missing[s.id].map((m) => <li key={m.field}>{m.message}</li>)}</ul>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-sm text-tone-500">Naoa lists your business and keeps a record of bookings; it isn’t a party to them. You’re responsible for your licences and permits, the accuracy of your listing, and your own eTIMS invoices and tax.</p>
          </>
        )}
      </div>
    </TwoPaneDialog>
  );
}
