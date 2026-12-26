import { CalendarHeart, Users, Armchair, Palette, Images, Mail } from 'lucide-react';
import { AuthLayout as KitAuthLayout } from '@okjt/dashboard';
import { useOptionalContent } from '../../context/ContentContext';
import { weddingSlug } from '../../utils/wedding';

/**
 * Naoa's sign-in pages (login, 2FA, accept invite): the OKJT kit's layout
 * with Naoa's logo, and a dark showcase of the planner on the right
 * (desktop only — phones get the form alone, full width).
 */
export default function AuthLayout(props) {
  return (
    <KitAuthLayout
      brand={(
        <>
          <img src="/brand/naoa-logo-dark.webp" alt="" className="h-8 w-auto" />
          <span className="text-[11px] text-faint">Wedding Planner</span>
        </>
      )}
      // "/" is the wedding's own site on its pages, Naoa's home page elsewhere.
      backLabel={weddingSlug() ? 'Back to the wedding website' : 'Back to the website'}
      aside={<Showcase />}
      {...props}
    />
  );
}

export { AuthField, AuthSubmit, AuthError } from '@okjt/dashboard';

const FEATURES = [
  { icon: Users, label: 'Guests' },
  { icon: Mail, label: 'Invitations' },
  { icon: Armchair, label: 'Seating' },
  { icon: Palette, label: 'Design' },
  { icon: Images, label: 'Gallery' },
];

/** The dark right-hand panel: a stylised glimpse of the planner, with this wedding's details. */
function Showcase() {
  const { weddingInfo } = useOptionalContent() || {};
  const date = weddingInfo?.wedding_date ? new Date(weddingInfo.wedding_date) : null;
  const validDate = date && !Number.isNaN(date.getTime());
  const days = validDate ? Math.max(0, Math.ceil((date - new Date()) / 86400000)) : null;
  const names = weddingInfo?.couple_names || 'Your wedding';

  return (
    <aside
      aria-hidden="true"
      className="hidden lg:flex flex-col relative overflow-hidden rounded-[1.6rem] min-h-[640px] px-10 pt-14 pb-8 text-white bg-ink-deep"
    >
      {/* Copper glow at the top, like light on the card */}
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[46rem] h-[30rem] rounded-full bg-[radial-gradient(closest-side,rgba(196,120,70,0.55),rgba(120,64,34,0.25)_55%,transparent)]" />

      <div className="relative text-center">
        <div className="text-xl font-light text-white/80">Plan together.</div>
        <div className="text-4xl font-semibold tracking-tight mt-1">Beautifully. Calmly.</div>
      </div>

      {/* Phone-style card with the wedding at a glance */}
      <div className="relative flex-1 flex items-center justify-center mt-10">
        <div className="relative w-64 rounded-[2.2rem] border border-white/10 bg-gradient-to-b from-ink to-ink-deep p-5 shadow-2xl">
          <div className="flex justify-between text-[10px] text-white/60"><span>9:41</span><span>● ● ●</span></div>
          <div className="mt-5 text-[11px] text-white/50">Counting down to</div>
          <div className="text-lg font-semibold leading-tight">{names}</div>
          {validDate && (
            <div className="text-[11px] text-white/60 mt-0.5">
              {date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}
            </div>
          )}
          <div className="mt-4 rounded-2xl bg-white/[0.06] border border-white/10 p-3">
            <div className="text-[11px] text-white/50">RSVPs</div>
            <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-accent-dark to-[#E09A6A]" />
            </div>
            <div className="mt-3 flex items-end gap-1.5 h-14">
              {[40, 55, 35, 70, 90, 60, 80].map((h, i) => (
                <span key={i} className="flex-1 rounded-t bg-gradient-to-t from-[#5A3A26] to-[#D08A5E]" style={{ height: `${h}%`, opacity: 0.55 + i * 0.06 }} />
              ))}
            </div>
          </div>
        </div>

        {/* Floating pill, like a card peeking out of the phone */}
        <div className="absolute left-2 xl:left-6 top-[64%] flex items-center gap-3 rounded-2xl border border-white/10 bg-ink/90 backdrop-blur px-3.5 py-2.5 shadow-xl">
          <span className="w-8 h-8 rounded-full bg-accent/30 flex items-center justify-center"><CalendarHeart className="w-4 h-4 text-[#E8C2A4]" /></span>
          <span className="leading-tight">
            <span className="block text-[11px] font-medium">{days != null ? `${days} days to go` : 'Save the date'}</span>
            <span className="block text-[10px] text-white/50">Everything in one place</span>
          </span>
        </div>
      </div>

      <ul className="relative mt-10 flex justify-between text-[11px] text-white/60">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return <li key={feature.label} className="flex items-center gap-1.5"><Icon className="w-3.5 h-3.5" />{feature.label}</li>;
        })}
      </ul>
    </aside>
  );
}
