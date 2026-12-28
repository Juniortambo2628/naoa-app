import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Clock, CreditCard, Loader2, Receipt, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { billingService } from '../../services/api';
import { PLAN_COPY, limitLines, priceLabel } from '../../config/pricing';
import { formatDay } from '@okjt/ui/helpers';

const formatDate = (iso) => formatDay(iso, { month: 'long' });
const money = (amount, currency) => `${currency} ${new Intl.NumberFormat(undefined, { minimumFractionDigits: 2 }).format(amount)}`;

function UsageBar({ label, used, max }) {
  const unlimited = max === null || max === undefined;
  const pct = unlimited ? 0 : Math.min(100, Math.round((used / Math.max(max, 1)) * 100));
  const full = !unlimited && used >= max;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-body">{label}</span>
        <span className={full ? 'font-semibold text-[#B4533C]' : 'text-muted'}>{unlimited ? `${used} · no limit` : `${used} of ${max}`}</span>
      </div>
      {!unlimited && (
        <div className="mt-1.5 h-2 rounded-full bg-tint" role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
          <div className={`h-2 rounded-full ${full ? 'bg-[#B4533C]' : 'bg-accent'}`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

/** After Paystack sends the payer back (?reference=…): confirm it once, then tidy the address. */
function usePaymentReturn(onDone) {
  const [params, setParams] = useSearchParams();
  const reference = params.get('reference') || params.get('trxref');
  const [state, setState] = useState(reference ? { status: 'checking' } : null);
  const started = useRef(false);

  useEffect(() => {
    if (!reference || started.current) return;
    started.current = true;
    billingService.verify(reference)
      .then((res) => setState({ status: res.data.status, receipt: res.data }))
      .catch((err) => setState({ status: 'unknown', message: err.response?.data?.message }))
      .finally(() => {
        setParams({}, { replace: true });
        onDone();
      });
  }, [reference, setParams, onDone]);

  return state;
}

/** Your account's plan: what you use, upgrading through Paystack, receipts. */
export default function Billing() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, loading } = useAuth();
  const [paying, setPaying] = useState(null);
  const [error, setError] = useState(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['billing'],
    queryFn: () => billingService.get().then((res) => res.data),
    enabled: isAuthenticated,
    retry: false,
  });
  const returned = usePaymentReturn(() => queryClient.invalidateQueries({ queryKey: ['billing'] }));

  useEffect(() => {
    if (!loading && !isAuthenticated) navigate('/sign-in', { replace: true });
  }, [loading, isAuthenticated, navigate]);

  const pay = async (plan) => {
    setPaying(plan);
    setError(null);
    try {
      const res = await billingService.checkout(plan);
      window.location.assign(res.data.authorization_url);
    } catch (err) {
      setError(err.response?.data?.message || 'Payments are unavailable right now. Please try again shortly.');
      setPaying(null);
    }
  };

  if (loading || !isAuthenticated) return null;

  // A one-off plan you already have isn't for sale again; a monthly one can be renewed.
  const forSale = (data?.available || []).filter((plan) => !(plan.id === data.plan.id && plan.period === 'one-off'));
  const isPlanner = data?.account?.type === 'planner';

  return (
    <div className="min-h-dvh bg-paper px-4 py-8 font-sans text-ink sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link to="/weddings" className="inline-flex items-center gap-2 text-sm text-muted hover:text-body">
          <ArrowLeft className="h-4 w-4" /> Your weddings
        </Link>
        <div className="mt-4 text-3xl font-semibold tracking-tight">Plan & billing</div>
        {data?.account && <div className="mt-1 text-muted">{data.account.name}</div>}

        {returned && (
          <div role="status" className={`mt-6 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${returned.status === 'success' ? 'border-green-200 bg-green-50 text-green-800' : 'border-line-strong bg-white text-body'}`}>
            {returned.status === 'checking' && <><Loader2 className="mt-0.5 h-4 w-4 animate-spin" /> Confirming your payment…</>}
            {returned.status === 'success' && <><CheckCircle2 className="mt-0.5 h-4 w-4" /> Payment received — your {returned.receipt.plan_name} plan is active. A receipt is on its way to your email.</>}
            {returned.status === 'pending' && <><Clock className="mt-0.5 h-4 w-4" /> Your payment hasn’t completed yet. If you paid by M-Pesa, it can take a minute; this page will update.</>}
            {returned.status === 'failed' && <>The payment didn’t go through, and you haven’t been charged for a plan. You can try again below.</>}
            {returned.status === 'unknown' && <>{returned.message || 'We couldn’t confirm the payment yet. If you were charged, it will show here shortly.'}</>}
          </div>
        )}

        {isLoading && <div className="mt-10 flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>}
        {isError && <div className="mt-10 text-muted">Plans and billing are for an account’s owner. If you were invited to a wedding, its owner manages the plan.</div>}

        {data && (
          <>
            <section className="mt-8 rounded-3xl border border-line bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-accent">Current Plan</div>
                  <div className="mt-1 text-2xl font-semibold">{data.plan.name}</div>
                  {data.plan.expires_at && <div className="mt-1 text-sm text-muted">Paid until {formatDate(data.plan.expires_at)}</div>}
                </div>
                {!data.billing_enabled && (
                  <div className="inline-flex items-center gap-2 rounded-full bg-tint px-3 py-1.5 text-xs font-medium text-accent-strong"><Sparkles className="h-3.5 w-3.5" /> Free trial — every feature, within these limits</div>
                )}
              </div>

              <div className="mt-6 space-y-4">
                {/* A couple's account always holds its one wedding: only planners count weddings. */}
                {isPlanner && <UsageBar label="Weddings" used={data.usage.weddings} max={data.limits.weddings} />}
                {data.usage.per_wedding.map((w) => (
                  <div key={w.id} className="rounded-2xl bg-paper p-4">
                    <div className="mb-3 text-sm font-semibold">{w.name}</div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <UsageBar label="Guests (plus-ones free)" used={w.guests} max={data.limits.guests} />
                      <UsageBar label="Collaborators" used={w.collaborators} max={data.limits.collaborators} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {forSale.length > 0 && (
              <section className="mt-6">
                <div className="text-lg font-semibold">Upgrade</div>
                {error && <div role="alert" className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {forSale.map((plan) => {
                    const current = plan.id === data.plan.id;
                    return (
                      <div key={plan.id} className="flex flex-col rounded-3xl border border-line bg-white p-6">
                        <div className="font-semibold">{plan.name}</div>
                        <div className="mt-1 text-sm text-muted">{PLAN_COPY[plan.id]?.tagline}</div>
                        <div className="mt-4 text-xl font-semibold">{priceLabel(plan, true)}</div>
                        <ul className="mt-4 flex-1 space-y-1.5 text-sm text-body">
                          {limitLines(plan.limits).map((line) => <li key={line}>{line}</li>)}
                        </ul>
                        <button
                          type="button"
                          onClick={() => pay(plan.id)}
                          disabled={paying !== null}
                          className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-body py-3 text-sm font-semibold text-white hover:bg-ink disabled:opacity-60"
                        >
                          {paying === plan.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                          {current ? 'Renew for another month' : 'Pay with card or M-Pesa'}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 text-xs text-muted">Payments are handled by Paystack. Naoa never sees your card or M-Pesa PIN.</div>
              </section>
            )}

            <section className="mt-8">
              <div className="flex items-center gap-2 text-lg font-semibold"><Receipt className="h-5 w-5 text-accent" /> Receipts</div>
              {data.receipts.length === 0 ? (
                <div className="mt-3 text-sm text-muted">No payments yet.</div>
              ) : (
                <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs text-muted">
                      <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Reference</th></tr>
                    </thead>
                    <tbody className="divide-y divide-tint">
                      {data.receipts.map((r) => (
                        <tr key={r.reference}>
                          <td className="whitespace-nowrap px-4 py-3">{formatDate(r.paid_at)}</td>
                          <td className="px-4 py-3">{r.plan_name}</td>
                          <td className="whitespace-nowrap px-4 py-3">{money(r.amount, r.currency)}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted">{r.reference}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
