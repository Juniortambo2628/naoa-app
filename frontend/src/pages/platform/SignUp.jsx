import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Briefcase, Heart, Store } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AuthLayout, { AuthError, AuthField, AuthSubmit } from '../../components/admin/AuthLayout';
import GoogleButton from '../../components/admin/GoogleButton';
import { safeNext } from '../admin/AdminLogin';

const TYPES = [
  { id: 'couple', icon: Heart, label: 'We’re getting married', hint: 'One wedding: yours' },
  { id: 'planner', icon: Briefcase, label: 'I’m a wedding planner', hint: 'Run many weddings' },
  { id: 'vendor', icon: Store, label: 'I’m a vendor or venue', hint: 'List your business' },
];
const fromQuery = (as) => (TYPES.some((t) => t.id === as) ? as : 'couple');

/** Sign up for Naoa, then straight on to setting up the first wedding. */
export default function SignUp() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { register, isAuthenticated, resendVerification } = useAuth();
  const [type, setType] = useState(fromQuery(params.get('as')));
  const [form, setForm] = useState({ name: '', business_name: '', email: '', password: '', password_confirmation: '', accept_terms: false });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(null);
  const [resendState, setResendState] = useState(null);

  useEffect(() => {
    if (isAuthenticated && !saving) navigate('/weddings', { replace: true });
  }, [isAuthenticated, saving, navigate]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const fieldError = (key) => errors[key]?.[0];

  const onSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.password_confirmation) {
      setErrors({ password_confirmation: ['The passwords don’t match.'] });
      return;
    }
    setSaving(true);
    setError(null);
    setErrors({});
    const result = await register({ ...form, account_type: type, business_name: type === 'couple' ? null : form.business_name });
    if (result.requires_verification) {
      setNeedsVerification(result.email);
      setSaving(false);
      return;
    }
    if (result.success) {
      // Signed up to add to the traditions guide: back there; else set up the wedding.
      const next = params.get('next');
      navigate(safeNext(next) ? next : (type === 'vendor' ? '/storefront' : '/new-wedding'), { replace: true });
      return;
    }
    setErrors(result.errors || {});
    setError(Object.keys(result.errors || {}).length ? null : result.message);
    setSaving(false);
  };

  const handleResend = async () => {
    setResendState('sending');
    const result = await resendVerification(needsVerification);
    setResendState(result.success ? 'sent' : result.message);
  };

  if (needsVerification) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle={`We sent a verification link — click it and you’ll be signed in, ready to set up your ${type === 'vendor' ? 'storefront' : 'wedding'}.`}
        footer={<>Wrong address? <Link to="/sign-up" className="font-medium text-accent-strong hover:underline">Start over</Link></>}
      >
        <p className="text-sm text-muted mb-4">
          Open <strong className="text-body">{needsVerification}</strong> and click the link we just sent. Don’t forget to peek in spam.
        </p>
        {resendState === 'sent' && (
          <p className="text-sm text-green-700 mb-4">Sent again — check your inbox.</p>
        )}
        {typeof resendState === 'string' && resendState !== 'sent' && resendState !== 'sending' && (
          <p className="text-sm text-red-600 mb-4">{resendState}</p>
        )}
        <button
          type="button"
          onClick={handleResend}
          disabled={resendState === 'sending'}
          className="text-sm font-semibold text-accent-strong hover:underline disabled:opacity-50"
        >
          {resendState === 'sending' ? 'Sending…' : 'Resend the email'}
        </button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle={type === 'vendor' ? 'Free to set up. You’ll fill in your storefront next.' : 'Start with a free trial — no card needed. You’ll set up your wedding next.'}
      footer={<>Already have an account? <Link to="/sign-in" className="font-medium text-accent-strong hover:underline">Sign in</Link></>}
    >
      <AuthError>{error}</AuthError>
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <fieldset>
          <legend className="sr-only">Who is this account for?</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {TYPES.map((option) => {
              const Icon = option.icon;
              const active = type === option.id;
              return (
                <label
                  key={option.id}
                  className={`cursor-pointer rounded-2xl border p-3 transition-colors ${active ? 'border-accent bg-tint' : 'border-line bg-white hover:border-accent-soft'}`}
                >
                  <input type="radio" name="account_type" value={option.id} checked={active} onChange={() => setType(option.id)} className="sr-only" />
                  <Icon className={`h-4 w-4 ${active ? 'text-accent' : 'text-faint'}`} />
                  <span className="mt-2 block text-sm font-semibold text-ink">{option.label}</span>
                  <span className="block text-xs text-muted">{option.hint}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <AuthField id="signup-name" label="Your name" autoComplete="name" value={form.name} onChange={set('name')} error={fieldError('name')} required />
        {type !== 'couple' && (
          <AuthField id="signup-business" label="Business name" autoComplete="organization" value={form.business_name} onChange={set('business_name')} error={fieldError('business_name')} required />
        )}
        <AuthField id="signup-email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set('email')} error={fieldError('email')} required />
        <AuthField id="signup-password" label="Password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={set('password')} error={fieldError('password')} required />
        <AuthField id="signup-password-confirm" label="Confirm password" type="password" autoComplete="new-password" value={form.password_confirmation} onChange={set('password_confirmation')} error={fieldError('password_confirmation')} required />

        <label className="flex items-start gap-3 text-sm text-soft">
          <input type="checkbox" checked={form.accept_terms} onChange={set('accept_terms')} className="mt-0.5 h-4 w-4 rounded border-line-strong accent-accent" />
          <span>
            I agree to Naoa’s <Link to="/terms" target="_blank" className="font-medium text-accent-strong underline">terms of service</Link> and{' '}
            <Link to="/privacy" target="_blank" className="font-medium text-accent-strong underline">privacy policy</Link>, including how my guests’ details are kept.
            {fieldError('accept_terms') && <span className="mt-1 block text-red-600">Please accept to continue.</span>}
          </span>
        </label>

        <AuthSubmit loading={saving}>{saving ? 'Creating your account…' : 'Create account'}</AuthSubmit>
      </form>
      <div className="relative my-5" aria-hidden="true">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-tone-200" /></div>
        <div className="relative flex justify-center text-xs"><span className="bg-white px-3 text-faint">or</span></div>
      </div>
      <GoogleButton />
    </AuthLayout>
  );
}
