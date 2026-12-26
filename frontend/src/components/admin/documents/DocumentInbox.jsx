import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, FileText, Loader2, Upload } from 'lucide-react';
import { EmptyState, QueryError, useAdminAction } from '@okjt/dashboard';
import { Button } from '@okjt/ui';
import { PickRow } from '../Page';
import { useDocuments } from '../../../hooks/useApiHooks';
import { documentService } from '../../../services/api';
import { formatMoney } from '../../../config/budget';
import DocumentReview from './DocumentReview';
import PaymentMessages from './PaymentMessages';
import { PLAN_KINDS } from './planKinds';

const STATUS = {
  queued: { label: 'Waiting to be read', tone: 'text-tone-500', icon: Loader2, spin: true },
  reading: { label: 'Reading', tone: 'text-accent', icon: Loader2, spin: true },
  needs_review: { label: 'Ready for you to check', tone: 'text-ink font-semibold', icon: AlertCircle },
  confirmed: { label: 'Added to budget', tone: 'text-positive', icon: CheckCircle2 },
  rejected: { label: 'Dismissed', tone: 'text-tone-400', icon: FileText },
  failed: { label: 'Couldn’t be read — enter by hand', tone: 'text-amber-700', icon: AlertCircle },
  duplicate: { label: 'Already uploaded', tone: 'text-tone-500', icon: Copy },
};

const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';

/**
 * Bills & receipts: drop in quotes, invoices and receipts; Naoa reads them in
 * the background and each waits here until someone checks it and adds it to
 * the budget. The page around it holds which one is picked (its actions are on
 * the floating bar) and which one is open.
 */
export default function DocumentInbox({ pickedId, onPick, openId, onOpen }) {
  const { data: documents, isLoading, isError, error, refetch } = useDocuments();
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);
  const invalidate = [['documents'], ['budget'], ['tasks']];

  const upload = useAdminAction((files) => documentService.upload(files), {
    key: () => 'upload', success: 'Uploaded — Naoa is reading it now', error: 'Could not upload. Use a PDF or photo under 20 MB.', invalidate: [['documents']],
  });
  const confirm = useAdminAction((id, body) => documentService.confirm(id, body), {
    key: () => 'confirm', success: (res) => (res?.data?.roles !== undefined ? 'Added to your plan' : 'Added to your budget'), error: 'Could not add it.', invalidate: [...invalidate, ['wedding-team'], ['stays'], ['run-sheet'], ['guests'], ['suggestions']], rethrow: true,
  });
  const reject = useAdminAction((id) => documentService.reject(id), { success: 'Dismissed', invalidate });
  const retry = useAdminAction((id) => documentService.retry(id), { success: 'Reading it again', invalidate });

  const pick = (files) => { if (files?.length) upload.run(files); };
  const open = documents?.find((d) => d.id === openId) || null;

  if (isLoading) return <EmptyState loading />;
  if (isError && !documents) return <QueryError what="your documents" error={error} onRetry={refetch} />;

  return (
    <div className="space-y-5">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files); }}
        className={`rounded-xl border border-dashed p-6 text-center transition-colors ${dragging ? 'border-accent bg-accent/5' : 'border-tone-300'}`}
      >
        <Upload className="mx-auto h-6 w-6 text-accent" aria-hidden="true" />
        <p className="mt-2 font-semibold text-ink">Drop quotes, invoices or receipts here</p>
        <p className="mt-1 text-sm text-tone-500">PDFs or photos, up to 10 at a time. Programmes, room lists and key-persons sheets go into your plan. Nothing is added until you check it.</p>
        <input ref={input} type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
        <Button className="mt-4" variant="secondary" icon={Upload} onClick={() => input.current?.click()}>Choose files</Button>
      </div>

      <PaymentMessages />

      {!documents?.length ? (
        <EmptyState title="No documents yet" description="Upload a vendor’s invoice to see it turned into a budget line, a payment and a reminder." />
      ) : (
        <ul className="divide-y divide-tone-100">
          {documents.map((doc) => {
            const s = STATUS[doc.status] || STATUS.queued;
            const Icon = s.icon;
            const fields = doc.extraction?.fields;
            const name = fields?.vendor?.name || doc.original_name;
            const picked = pickedId === doc.id;
            return (
              <PickRow
                key={doc.id}
                title={name}
                picked={picked}
                onPick={() => onPick(picked ? null : { id: doc.id, name, confirmed: doc.status === 'confirmed' })}
                leading={<FileText className="mt-1 h-5 w-5 shrink-0 text-tone-400" aria-hidden="true" />}
                trailing={['needs_review', 'failed'].includes(doc.status) && <Button size="sm" onClick={() => onOpen(doc.id)}>Check</Button>}
              >
                <span className={`flex items-center gap-1.5 text-sm ${s.tone}`}>
                  <Icon className={`h-3.5 w-3.5 ${s.spin ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
                  {doc.status === 'duplicate' ? doc.error : doc.status === 'confirmed' && PLAN_KINDS.includes(doc.kind) ? 'Added to the plan' : s.label}
                  {fields?.total != null && <span className="text-tone-500"> · {formatMoney(fields.total, fields.currency)}</span>}
                </span>
              </PickRow>
            );
          })}
        </ul>
      )}

      {open && (
        <DocumentReview
          document={open}
          onClose={() => onOpen(null)}
          onConfirm={(id, body) => confirm.run(id, body)}
          onReject={(id) => reject.run(id)}
          onRetry={(id) => retry.run(id)}
        />
      )}
    </div>
  );
}
