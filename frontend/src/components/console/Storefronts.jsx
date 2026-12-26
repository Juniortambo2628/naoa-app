import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { consoleService } from '../../services/api';
import { BUSINESS_TYPES, saveBlob } from '../../config/storefronts';

const FILTERS = [['review', 'CR12 to check'], ['stk', 'M-Pesa prompts to switch on'], ['published', 'Live'], ['draft', 'Not live'], ['suspended', 'Paused'], ['all', 'All']];
const STATUS_STYLE = { published: 'bg-green-50 text-green-700', draft: 'bg-tone-100 text-tone-600', suspended: 'bg-amber-50 text-amber-700' };
const STATUS_LABEL = { published: 'Live', draft: 'Not live', suspended: 'Paused' };
const CHECK_LABEL = { kra_pin_format: 'PIN format', kra_pin_lookup: 'PIN name', brs_cr12: 'CR12' };

/**
 * Storefronts for Naoa staff: CR12s waiting to be checked, eTIMS invoices to
 * confirm, and pausing a storefront (a takedown). Each check is stored with
 * who did it and when; that is what the storefront's badges quote.
 */
export default function Storefronts() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('review');
  const [busy, setBusy] = useState(false);
  const params = filter === 'review' ? { needs_review: 1 } : filter === 'stk' ? { stk: 'requested' } : filter === 'all' ? {} : { status: filter };
  const { data } = useQuery({
    queryKey: ['console', 'storefronts', filter],
    queryFn: () => consoleService.getStorefronts(params).then((r) => r.data.data),
    placeholderData: (p) => p,
  });

  const act = async (fn, done) => {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      await queryClient.invalidateQueries({ queryKey: ['console', 'storefronts'] });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'That didn’t work');
    }
    setBusy(false);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
            className={`rounded-full px-3 py-1 text-xs ${filter === id ? 'bg-ink text-white' : 'border border-line bg-white text-body'}`}>
            {label}
          </button>
        ))}
      </div>
      {!data ? <div className="flex items-center gap-2 py-8 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div> : (
        <ul className="mt-4 divide-y divide-tint rounded-2xl border border-line bg-white">
          {data.map((s) => {
            const cr12 = s.verifications.find((v) => v.check === 'brs_cr12');
            return (
              <li key={s.id} className="px-4 py-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_STYLE[s.status]}`}>{STATUS_LABEL[s.status] ?? s.status}</span>
                  <span className="font-medium text-body">{s.name}</span>
                  <span className="text-muted">· {s.legal_name || 'no legal name'} · {BUSINESS_TYPES[s.business_type] || 'type not set'} · PIN {s.kra_pin || '—'}{s.brs_number ? ` · ${s.brs_number}` : ''}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {s.verifications.map((v) => <span key={v.check} className="rounded-full bg-tint px-2 py-0.5 text-soft">{CHECK_LABEL[v.check] || v.check}: {v.status}</span>)}
                  <span className="rounded-full bg-tint px-2 py-0.5 text-soft">eTIMS: {s.etims}</span>
                  {s.stk && s.stk.status !== 'none' && <span className="rounded-full bg-tint px-2 py-0.5 text-soft">M-Pesa prompts: {s.stk.status} ({s.stk.type} {s.stk.shortcode})</span>}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {s.status === 'published' && <Link to={`/vendors/${s.slug}`} className="rounded-full border border-line px-3 py-1 text-xs hover:bg-tint">Open storefront</Link>}
                  {cr12 && (
                    <>
                      <button type="button" disabled={busy} onClick={async () => { try { saveBlob(await consoleService.downloadCr12(s.id), `cr12-${s.slug}`); } catch { toast.error('Couldn’t download the CR12'); } }} className="rounded-full border border-line px-3 py-1 text-xs hover:bg-tint">Download CR12</button>
                      {cr12.status === 'pending' && (
                        <>
                          <button type="button" disabled={busy} onClick={() => act(() => consoleService.reviewStorefront(s.id, { check: 'brs_cr12', status: 'passed' }), 'CR12 marked checked')} className="rounded-full bg-ink px-3 py-1 text-xs text-white">CR12 matches</button>
                          <button type="button" disabled={busy} onClick={() => act(() => consoleService.reviewStorefront(s.id, { check: 'brs_cr12', status: 'failed', detail: 'The CR12 doesn’t match the business details.' }), 'CR12 marked not matching')} className="rounded-full border border-line px-3 py-1 text-xs hover:bg-amber-50">Doesn’t match</button>
                        </>
                      )}
                    </>
                  )}
                  {s.etims === 'self_declared' && (
                    <button type="button" disabled={busy} onClick={() => act(() => consoleService.reviewStorefront(s.id, { check: 'etims', status: 'passed' }), 'eTIMS invoice checked')} className="rounded-full border border-line px-3 py-1 text-xs hover:bg-green-50">eTIMS invoice checked</button>
                  )}
                  {s.stk?.status === 'requested' && (
                    <button type="button" disabled={busy} onClick={() => act(() => consoleService.setStkStatus(s.id, 'live'), 'M-Pesa prompts switched on')} className="rounded-full bg-ink px-3 py-1 text-xs text-white">Daraja approved: switch prompts on</button>
                  )}
                  {['live', 'requested'].includes(s.stk?.status) && (
                    <button type="button" disabled={busy} onClick={() => act(() => consoleService.setStkStatus(s.id, 'revoked'), 'M-Pesa prompts switched off')} className="rounded-full border border-line px-3 py-1 text-xs hover:bg-amber-50">Switch prompts off</button>
                  )}
                  <button type="button" disabled={busy} onClick={() => act(() => consoleService.suspendStorefront(s.id, s.status !== 'suspended'), s.status === 'suspended' ? 'Unpaused (back to draft)' : 'Paused')}
                    className="rounded-full border border-line px-3 py-1 text-xs hover:bg-amber-50">{s.status === 'suspended' ? 'Unpause' : 'Pause storefront'}</button>
                </div>
              </li>
            );
          })}
          {data.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">Nothing here</li>}
        </ul>
      )}
    </div>
  );
}
