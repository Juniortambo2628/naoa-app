import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Loader2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { weddingService } from '../../services/api';
import AuthLayout, { AuthError, AuthField, AuthSubmit } from '../../components/admin/AuthLayout';
import { weddingPath } from '../../utils/wedding';
import { pendingPlan, planPath } from '../../utils/planning';

const STEPS = ['Names', 'Date & venue', 'Web address', 'Review'];

/** "Amina & Tom" -> "amina-tom" (the server makes the final suggestion). */
// eslint-disable-next-line react-refresh/only-export-components
export function slugify(text = '') {
  return text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

/** Checks a web address as it's typed: { state: 'idle'|'checking'|'free'|'taken', suggestion }. */
function useSlugCheck(slug, names) {
  const [result, setResult] = useState({ state: 'idle', suggestion: '' });
  useEffect(() => {
    if (!slug) {
      setResult({ state: 'idle', suggestion: '' });
      return undefined;
    }
    setResult((r) => ({ ...r, state: 'checking' }));
    const timer = setTimeout(async () => {
      try {
        const res = await weddingService.checkSlug({ slug, name: names });
        setResult({ state: res.data.available ? 'free' : 'taken', suggestion: res.data.suggestion });
      } catch {
        setResult({ state: 'idle', suggestion: '' });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [slug, names]);
  return result;
}

/**
 * Setting up a wedding, after sign-up (or a planner's next one): names, date
 * and venue, its web address, then create — straight into its dashboard.
 */
export default function NewWedding() {
  const navigate = useNavigate();
  const { isAuthenticated, loading, account, weddings, addWedding } = useAuth();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ partner_one: '', partner_two: '', event_date: '', venue_name: '', venue_address: '', slug: '' });
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const names = [form.partner_one, form.partner_two].map((n) => n.trim()).filter(Boolean).join(' & ');
  const slug = slugTouched ? form.slug : slugify(names);
  const check = useSlugCheck(step >= 2 ? slug : '', names);
  const origin = typeof window !== 'undefined' ? window.location.host : 'naoa.okjtech.co.ke';

  useEffect(() => {
    if (!loading && !isAuthenticated) navigate('/sign-in', { replace: true });
  }, [loading, isAuthenticated, navigate]);

  if (loading || !isAuthenticated) return null;

  // A couple's account holds one wedding.
  if (account?.type !== 'planner' && weddings.some((w) => w.role === 'owner')) {
    return (
      <AuthLayout title="You already have a wedding" subtitle="A couple’s account has one wedding. Planners can run many.">
        <Link to="/weddings" className="text-sm font-semibold text-body underline underline-offset-4">Go to your wedding</Link>
      </AuthLayout>
    );
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const canContinue = [
    form.partner_one.trim() !== '',
    true,
    slug.length >= 3 && check.state === 'free',
    true,
  ][step];

  const next = async (e) => {
    e.preventDefault();
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await weddingService.create({ ...form, slug, event_date: form.event_date || null });
      addWedding(res.data);
      // Came from a tradition's "Start planning": straight to its wizard.
      const plan = pendingPlan();
      window.location.assign(plan ? planPath(res.data.slug, plan) : weddingPath(res.data.slug, '/admin/dashboard'));
    } catch (err) {
      const fieldErrors = err.response?.data?.errors || {};
      setErrors(fieldErrors);
      setError(err.response?.data?.message || 'Your wedding couldn’t be created. Please try again.');
      if (fieldErrors.slug) setStep(2);
      else if (fieldErrors.partner_one || fieldErrors.partner_two) setStep(0);
      else if (fieldErrors.event_date) setStep(1);
      setSaving(false);
    }
  };

  return (
    <AuthLayout
      title={['Whose wedding is it?', 'When and where?', 'Choose your web address', 'Ready to go'][step]}
      subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`}
      footer={step > 0
        ? <button type="button" onClick={() => setStep(step - 1)} className="hover:text-body">← Back</button>
        : <Link to="/weddings" className="hover:text-body">Cancel</Link>}
    >
      <ol className="mb-6 flex gap-1.5" aria-hidden="true">
        {STEPS.map((label, i) => (
          <li key={label} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-accent' : 'bg-line'}`} />
        ))}
      </ol>
      <AuthError>{error}</AuthError>

      <form onSubmit={next} className="space-y-5" noValidate>
        {step === 0 && (
          <>
            <AuthField id="nw-one" label="First name" placeholder="e.g. Amina" value={form.partner_one} onChange={set('partner_one')} error={errors.partner_one?.[0]} autoFocus required />
            <AuthField id="nw-two" label="Partner’s first name" placeholder="e.g. Tom" value={form.partner_two} onChange={set('partner_two')} error={errors.partner_two?.[0]} />
          </>
        )}

        {step === 1 && (
          <>
            <AuthField id="nw-date" label="Wedding date (if you know it)" type="date" value={form.event_date} onChange={set('event_date')} error={errors.event_date?.[0]} />
            <AuthField id="nw-venue" label="Venue" placeholder="e.g. Karura Forest" value={form.venue_name} onChange={set('venue_name')} />
            <AuthField id="nw-address" label="Venue address or town" placeholder="e.g. Nairobi" value={form.venue_address} onChange={set('venue_address')} />
          </>
        )}

        {step === 2 && (
          <div>
            <AuthField
              id="nw-slug"
              label="Web address"
              value={slug}
              onChange={(e) => { setSlugTouched(true); setForm((f) => ({ ...f, slug: slugify(e.target.value) })); }}
              error={errors.slug?.[0]}
              autoFocus
            />
            <div className="mt-2 pl-5 text-xs text-muted break-all">{origin}/w/<span className="font-semibold text-body">{slug || 'your-names'}</span></div>
            <div className="mt-2 flex items-center gap-2 pl-5 text-xs" aria-live="polite">
              {check.state === 'checking' && <><Loader2 className="h-3.5 w-3.5 animate-spin text-faint" /> Checking…</>}
              {check.state === 'free' && <><Check className="h-3.5 w-3.5 text-green-600" /> <span className="text-green-700">Available</span></>}
              {check.state === 'taken' && (
                <>
                  <X className="h-3.5 w-3.5 text-red-500" />
                  <span className="text-red-600">Not available.</span>
                  {check.suggestion && check.suggestion !== slug && (
                    <button type="button" className="font-semibold text-accent-strong underline" onClick={() => { setSlugTouched(true); setForm((f) => ({ ...f, slug: check.suggestion })); }}>
                      Use {check.suggestion}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <dl className="space-y-3 rounded-2xl border border-line bg-white p-4 text-sm">
            {[
              ['Wedding', names],
              ['Date', form.event_date ? new Date(`${form.event_date}T00:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' }) : 'To be set'],
              ['Venue', [form.venue_name, form.venue_address].filter(Boolean).join(', ') || 'To be set'],
              ['Web address', `${origin}/w/${slug}`],
            ].map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4">
                <dt className="text-muted">{term}</dt>
                <dd className="text-right font-medium text-ink break-all">{value}</dd>
              </div>
            ))}
            <div className="border-t border-tint pt-3 text-xs text-muted">Your site stays private until you publish it from the dashboard.</div>
          </dl>
        )}

        <AuthSubmit loading={saving} disabled={!canContinue || saving}>
          {step < STEPS.length - 1 ? 'Continue' : saving ? 'Creating your wedding…' : 'Create our wedding'}
        </AuthSubmit>
      </form>
    </AuthLayout>
  );
}
