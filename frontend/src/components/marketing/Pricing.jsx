import { useQuery } from '@tanstack/react-query';
import { FALLBACK_PLANS, PLAN_COPY, TRIAL_FALLBACK, limitLines, priceLabel } from '../../config/pricing';
import { contactLine } from '../../config/legal';
import { billingService } from '../../services/api';
import { PricingSection } from '@okjt/site';

/** Plans from the API (prices are set in the backend); the trial if it can't be reached. */
// eslint-disable-next-line react-refresh/only-export-components
export function usePlans() {
  const { data } = useQuery({
    queryKey: ['plans'],
    queryFn: () => billingService.getPlans().then((res) => res.data),
    staleTime: 10 * 60_000,
    retry: false,
  });
  const billingEnabled = Boolean(data?.billing_enabled);
  const plans = (data?.plans?.length ? data.plans : FALLBACK_PLANS)
    .map((plan) => ({ ...plan, currency: data?.currency, ...PLAN_COPY[plan.id] }))
    // The free tier is a note under the paid plans, not a card of its own.
    .filter((plan) => plan.id !== 'free' && PLAN_COPY[plan.id]);
  const free = data?.plans?.find((plan) => plan.id === 'free');
  // While billing is off everyone is on the trial: every feature, within these limits.
  const trial = data?.trial || TRIAL_FALLBACK;
  return { billingEnabled, plans, free, trial };
}

/** The answer to "How much does it cost?", which depends on whether billing is on. */
// eslint-disable-next-line react-refresh/only-export-components
export const costAnswer = (billingEnabled) => (billingEnabled
  ? 'See the plans above. You can start free and upgrade when your guest list grows; payment is by card or M-Pesa through Paystack.'
  : `You can try Naoa free, with every feature, for up to ${TRIAL_FALLBACK.guests} guests (and ${TRIAL_FALLBACK.weddings} weddings for planners). When you need room for everyone, contact us ${contactLine()} and we’ll open up your account.`);

/** The trial's limits as they apply to a kind of account: a couple's always holds one wedding. */
const trialFor = (kind, trial) => (kind === 'planner' ? trial : { ...trial, weddings: 1 });

/** The plan cards, each signing up as its own kind of account. */
export default function Pricing({ id = 'pricing' }) {
  const { billingEnabled, plans, free, trial } = usePlans();
  let footnote = null;
  if (!billingEnabled) footnote = <>Need room for your whole guest list during the trial? Contact us {contactLine()} and we’ll open up your account.</>;
  else if (free) footnote = <>Not ready to pay? Start free — {limitLines(free.limits).join(', ').toLowerCase()}.</>;
  return (
    <PricingSection
      id={id}
      title={billingEnabled ? 'Simple plans' : 'Try it free'}
      text={billingEnabled
        ? 'Pay by card or M-Pesa. Start free, and upgrade when you’re ready.'
        : 'Start with a free trial: every feature, no card needed, on a smaller guest list.'}
      plans={plans.map((plan) => ({
        id: plan.id,
        name: plan.name,
        price: priceLabel(plan, billingEnabled),
        tagline: plan.tagline,
        lines: [...limitLines(billingEnabled ? plan.limits : trialFor(plan.id, trial)), ...plan.features],
        cta: { to: `/sign-up?as=${plan.id}`, label: plan.cta },
        highlight: plan.highlight,
      }))}
      footnote={footnote}
    />
  );
}
