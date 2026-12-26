import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, HeartHandshake, HelpCircle, Layers, Sparkles, Store, UserPlus } from 'lucide-react';
import { storefrontService } from '../services/api';
import { CATEGORIES } from '../config/storefronts';
import { FEATURE_GROUPS } from '../config/marketing';
import { TRADITIONS } from '../config/traditions';
import { FAQS } from '../config/faqs';

/** Naoa's own pages and words for the top bar's search, beside the pages in site.config's `seo`. */
const NAOA = [
  { to: '/#pricing', title: 'Pricing', text: 'What Naoa costs, and what each plan includes', keywords: 'plans price cost free trial billing', group: 'Pages', icon: CreditCard },
  ...TRADITIONS.map((t) => ({
    to: `/traditions/${t.slug}`,
    title: t.name,
    text: t.summary,
    keywords: [t.people, t.region, ...t.stages.flatMap((stage) => [stage.name, stage.meaning])].join(' '),
    group: 'Traditions',
    icon: HeartHandshake,
  })),
  ...FEATURE_GROUPS.flatMap((group) => group.features.map((feature) => ({
    to: `/features#${group.id}`,
    title: feature.title,
    text: feature.text,
    keywords: [group.eyebrow, group.title, ...feature.details].join(' '),
    group: 'Features',
    icon: Layers,
  }))),
  ...FAQS.map(({ q, a }) => ({ to: '/#faq', title: q, text: a, group: 'Questions', icon: HelpCircle })),
];

/** The published storefronts; their directory is only worth finding once there is one. */
export function vendorItems(storefronts = []) {
  if (!storefronts.length) return [];
  return [
    { to: '/vendors', title: 'Vendors and venues', text: 'Everyone listed on Naoa, with prices and terms', group: 'Pages', icon: Store },
    ...storefronts.map((s) => ({
      to: `/vendors/${s.slug}`,
      title: s.name,
      text: [s.categories.map((c) => CATEGORIES[c] || c).join(', '), s.town || s.county].filter(Boolean).join(' · '),
      keywords: s.county,
      group: 'Vendors',
      icon: Store,
    })),
  ];
}

/** Runs only while the search is open. Vendors join once they arrive; without them, the rest still works. */
export function useSearchItems() {
  const { data } = useQuery({ queryKey: ['storefronts', {}], queryFn: () => storefrontService.getAll({}).then((res) => res.data) });
  return useMemo(() => [...NAOA, ...vendorItems(data?.data)], [data]);
}

export const SUGGESTIONS = [
  { to: '/traditions', title: 'Marriage traditions', text: 'Each community’s customs, step by step', icon: HeartHandshake },
  { to: '/features', title: 'What Naoa does', text: 'Guests, replies, invitations, seating and budget', icon: Sparkles },
  { to: '/#pricing', title: 'Pricing', text: 'What Naoa costs, and what each plan includes', icon: CreditCard },
  { to: '/#faq', title: 'Questions', text: 'What couples ask before they start', icon: HelpCircle },
  { to: '/sign-up', title: 'Start your wedding', text: 'Set it up in a minute', icon: UserPlus },
];
