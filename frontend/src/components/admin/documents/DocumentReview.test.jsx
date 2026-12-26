import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import DocumentReview from './DocumentReview'

vi.mock('../../../services/api', () => ({
  documentService: { file: vi.fn().mockRejectedValue(new Error('no preview in tests')) },
}))

const fields = {
  kind: 'invoice',
  vendor: { name: 'Glow by Example', phone: '+254 700 000 362', email: null, kra_pin: null },
  number: null, issued_on: '2026-11-09', due_on: null, currency: 'KES', category: 'beauty',
  lines: [
    { description: 'Bride’s makeup', quantity: null, unit_price: null, amount: 18000 },
    { description: '5 extra people each @ 5,500', quantity: 5, unit_price: 5500, amount: 27500 },
    { description: 'Transport to and from', quantity: null, unit_price: null, amount: 3500 },
  ],
  deposit_paid: 6500, total: 49000, balance: 42500, payment_details: [], derived: [],
}

const doc = (overrides = {}) => ({
  id: 7, original_name: 'invoice.pdf', mime: 'application/pdf', status: 'needs_review', stage: 'ready',
  extraction: {
    id: 1, fields,
    matches: {
      vendor: { action: 'existing', id: 3, name: 'Glow by Example' },
      budget_item: { action: 'existing', id: 4, name: 'Hair & make-up – Glow by Example' },
      bill: { action: 'revise', related_bill_id: 11, message: 'Replaces the bill for 21,500 with this newer version' },
      deposit: { action: 'already_recorded', amount: 6500 },
    },
  },
  ...overrides,
})

const renderReview = (props = {}) => render(
  <DocumentReview document={doc()} onClose={() => {}} onConfirm={vi.fn().mockResolvedValue()} onReject={() => {}} onRetry={() => {}} {...props} />,
)

describe('DocumentReview', () => {
  it('shows what was read and what it will do before anything is added', () => {
    renderReview()
    expect(screen.getByText('Nothing is added to your budget until you confirm')).toBeInTheDocument()
    expect(screen.getByText('KES 42,500')).toBeInTheDocument()
    expect(screen.getByText('Replaces the bill for 21,500 with this newer version')).toBeInTheDocument()
  })

  it('confirms the suggested revision without re-sending unedited fields', async () => {
    const onConfirm = vi.fn().mockResolvedValue()
    renderReview({ onConfirm })
    fireEvent.click(screen.getByRole('button', { name: 'Add to budget' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(7, { bill_action: 'revise', record_deposit: false, apply_credit: false, related_bill_id: 11 }))
  })

  it('flags sums that stop adding up when a line is edited', () => {
    renderReview()
    fireEvent.click(screen.getByRole('button', { name: /What we read/ }))
    fireEvent.change(screen.getAllByLabelText('Amount')[0], { target: { value: '20000' } })
    fireEvent.click(screen.getByRole('button', { name: /The sums/ }))
    expect(screen.getByText('The lines add up to 51,000, but the total says 49,000')).toBeInTheDocument()
  })

  it('shows live progress while the document is being read', () => {
    renderReview({ document: doc({ status: 'reading', stage: 'checking', extraction: null, stage_log: [{ stage: 'uploaded', at: new Date().toISOString() }] }) })
    expect(screen.getByRole('status')).toHaveTextContent('Checking the sums')
    expect(screen.getByRole('button', { name: /keep reading in the background/ })).toBeInTheDocument()
  })
})

describe('DocumentReview once dealt with', () => {
  it('is read-only after it has been added to the budget', () => {
    renderReview({ document: doc({ status: 'confirmed' }) })
    expect(screen.getByText('Already added to your budget')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add to budget' })).not.toBeInTheDocument()
  })
})

const contractDoc = () => doc({
  original_name: 'planner-contract.pdf',
  extraction: {
    id: 2,
    fields: {
      kind: 'contract', vendor: { name: 'Wayfarer Planning' }, category: 'other', currency: 'KES', lines: [],
      contract: {
        value: 250000, signed: false, event_date: null, service_start: null, service_end: null, music_off_by: null,
        stages: [
          { label: 'Booking deposit', percent: 50, percent_of: 'total', amount: null, due_rule: 'on_signing', offset_days: null, date: null, refundable: false },
          { label: 'Second payment', percent: 40, percent_of: 'balance', amount: null, due_rule: 'before_event', offset_days: 28, date: null, refundable: false },
          { label: 'Final balance', percent: 10, percent_of: 'total', amount: null, due_rule: 'before_event', offset_days: 7, date: null, refundable: false },
        ],
        deadlines: [],
      },
    },
    matches: { vendor: { action: 'create', name: 'Wayfarer Planning' }, budget_item: { action: 'create', name: 'Other – Wayfarer Planning' }, contract: { action: 'new', message: 'A new contract' } },
  },
})

const receiptDoc = () => doc({
  original_name: 'payment-3385.pdf',
  extraction: {
    id: 3,
    fields: {
      kind: 'receipt', vendor: { name: 'Wayfarer Events' }, category: 'decor', currency: 'KES', lines: [],
      payment: { amount: 125000, paid_on: '2026-02-11', reference: 'UBBFV6JMKF', method: 'mpesa', applied_to_number: null, unapplied: true },
    },
    matches: { vendor: { action: 'create', name: 'Wayfarer Events' }, budget_item: null, payment: { action: 'credit', message: 'The receipt says this money isn’t against an invoice yet' } },
  },
})

describe('DocumentReview for contracts and receipts', () => {
  it('flags a contract whose stages do not cover the whole fee', () => {
    renderReview({ document: contractDoc() })
    expect(screen.getByText('Not signed — a draft')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /The sums/ }))
    expect(screen.getByText('The payment stages (50% + 20% + 10%) add up to 80% of the fee, not 100%')).toBeInTheDocument()
  })

  it('confirms a contract without bill decisions', async () => {
    const onConfirm = vi.fn().mockResolvedValue()
    renderReview({ document: contractDoc(), onConfirm })
    fireEvent.click(screen.getByRole('button', { name: 'Add to budget' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(7, {}))
  })

  it('keeps an overpayment as credit', async () => {
    const onConfirm = vi.fn().mockResolvedValue()
    renderReview({ document: receiptDoc(), onConfirm })
    expect(screen.getByText('KES 125,000')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Keep as credit' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(7, { payment_action: 'credit' }))
  })
})
