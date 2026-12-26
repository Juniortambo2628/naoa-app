import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import DocumentReview from './DocumentReview'

vi.mock('../../../services/api', () => ({
  documentService: { file: () => Promise.resolve({ data: new Blob(['x']) }) },
}))

const doc = {
  id: 5, original_name: 'important-pointers.pdf', mime: 'application/pdf', status: 'needs_review', kind: 'key_persons',
  extraction: {
    id: 9,
    fields: {
      kind: 'key_persons', vendor: { name: null }, lines: [],
      plan: {
        event_name: 'Wedding day', event_date: '2026-12-12', property: null, rooms: [],
        slots: [{ start_time: '15:00', end_time: null, title: 'Couple’s entrance', person_name: 'BRIAN OTIENO', role_label: 'MC', vendor_name: null, kind: 'programme' }],
        people: [
          { name: 'BRIAN OTIENO', phone: '0712 000 111', role_label: 'MC', side: null, event_name: null },
          { name: 'Grace', phone: null, role_label: 'Gift table', side: null, event_name: null },
        ],
      },
    },
    matches: { names: [{ name: 'BRIAN OTIENO', guest: { id: 1, name: 'Brian Otieno' } }, { name: 'Grace', guest: null }], event: { id: 3, name: 'Wedding day' } },
  },
}

describe('Plan document review', () => {
  it('shows who each name matched and adds the plan, with missing people as guests by choice', async () => {
    const onConfirm = vi.fn(() => Promise.resolve())
    render(<DocumentReview document={doc} onClose={vi.fn()} onConfirm={onConfirm} onReject={vi.fn()} onRetry={vi.fn()} />)

    expect(screen.getByText('Brian Otieno')).toBeInTheDocument()
    expect(screen.getByText('(“BRIAN OTIENO”)')).toBeInTheDocument()
    expect(screen.getByText('Add them to the guest list')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: /Run-sheet/ }))
    expect(screen.getByText('Couple’s entrance')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Add to the plan' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(5, { add_missing_guests: false }))
  })
})
