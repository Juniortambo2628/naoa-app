import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import PaymentMessages from './PaymentMessages'

const parse = vi.fn()
const confirm = vi.fn()
const readFiles = vi.fn()
vi.mock('../../../services/api', () => ({
  paymentMessageService: { parse: (...a) => parse(...a), confirm: (...a) => confirm(...a), readFiles: (...a) => readFiles(...a) },
}))
vi.mock('../../../hooks/useApiHooks', () => ({
  useBudget: () => ({ data: { currency: 'KES', items: [{ id: 4, name: 'Steel – Example Steel Mills', balance: 179600 }] } }),
}))
vi.mock('@okjt/dashboard', async (orig) => ({
  ...(await orig()),
  useAdminAction: (fn) => ({ run: (...a) => fn(...a), pending: false }),
}))

const row = (index, amount, part, ref) => ({
  index, kind: 'bank_to_paybill', amount, payee: 'EXAMPLE STEEL MILLS', at: '2026-06-10 15:02', mpesa_ref: ref, bank_ref: null,
  paired_with: null, action: 'record', vendor: { id: 1, name: 'Example Steel Mills', matched_by: 'paybill account' },
  budget_item: { id: 4, name: 'Steel – Example Steel Mills' }, group: { part, of: 2, total: 179600 },
})

describe('PaymentMessages', () => {
  it('shows a bill paid in two parts and records both on the suggested line', async () => {
    parse.mockResolvedValue({ data: { rows: [row(0, 150000, 1, 'UFA0076GN2'), row(1, 29600, 2, 'UFA0076CAO')], skipped: [{ index: 2, reason: 'Not a payment message Naoa recognises', raw: 'Good morning' }] } })
    confirm.mockResolvedValue({ data: { recorded: 2, reversed: 0 } })
    render(<PaymentMessages />)

    fireEvent.change(screen.getByLabelText('Messages'), { target: { value: 'pasted text' } })
    fireEvent.click(screen.getByRole('button', { name: 'Read the messages' }))

    expect(await screen.findByText('KES 150,000 to EXAMPLE STEEL MILLS')).toBeInTheDocument()
    expect(screen.getAllByText(/KES 179,600 in all/)).toHaveLength(2)
    expect(screen.getByText('1 piece of text skipped')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Record 2 payments' }))
    await waitFor(() => expect(confirm).toHaveBeenCalledWith('pasted text', [
      { index: 0, action: 'record', budget_item_id: 4 },
      { index: 1, action: 'record', budget_item_id: 4 },
    ]))
  })

  it('does not offer to record a payment already recorded', async () => {
    parse.mockResolvedValue({ data: { rows: [{ ...row(0, 150000, 1, 'UFA0076GN2'), group: null, action: 'duplicate', message: 'Already recorded (same reference)' }], skipped: [] } })
    render(<PaymentMessages />)
    fireEvent.change(screen.getByLabelText('Messages'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Read the messages' }))

    expect(await screen.findByText('Already recorded (same reference)')).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Nothing chosen' })).toBeDisabled()
  })
})

describe('PaymentMessages files', () => {
  it('reads a transfer slip into the box and straight into the review list', async () => {
    readFiles.mockResolvedValue({ data: {
      text: 'Transfer slip (SWIFT) ref FTC260618ZBAV: KES 210,965.00 to EXAMPLE TILE CENTRE LTD, on 18/06/2026.',
      files: [{ name: 'slip.pdf', found: 1, read_by: 'text', error: null }, { name: 'photo.jpg', found: 0, read_by: null, error: 'Reading screenshots isn’t set up. Copy the message text and paste it instead.' }],
    } })
    parse.mockResolvedValue({ data: { rows: [{ ...row(0, 210965, 1, null), kind: 'transfer_slip', via: 'SWIFT', bank_ref: 'FTC260618ZBAV', purpose: 'SANITARY WARE', group: null }], skipped: [] } })
    render(<PaymentMessages />)

    fireEvent.change(screen.getByLabelText('Screenshots or transfer slips'), { target: { files: [new File(['x'], 'slip.pdf', { type: 'application/pdf' })] } })

    expect(await screen.findByText(/Transfer slip \(SWIFT\)/)).toBeInTheDocument()
    expect(parse).toHaveBeenCalledWith(expect.stringContaining('Transfer slip (SWIFT) ref FTC260618ZBAV'))
    expect(screen.getByText((_, el) => el?.tagName === 'LI' && el.textContent === 'slip.pdf: 1 payment found')).toBeInTheDocument()
    expect(screen.getByText(/Reading screenshots isn’t set up/)).toBeInTheDocument()
    expect(screen.getByText(/For SANITARY WARE/)).toBeInTheDocument()
  })
})
