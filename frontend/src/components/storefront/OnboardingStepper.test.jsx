import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import OnboardingStepper from './OnboardingStepper'
import { myStorefrontService } from '../../services/api'

vi.mock('../../services/api', () => ({
  myStorefrontService: {
    save: vi.fn((step, data) => Promise.resolve({ data: { data: { ...base, ...data, step: data.next_step || 'business' } } })),
    setStep: vi.fn(() => Promise.resolve({ data: { data: base } })),
    publish: vi.fn(() => Promise.resolve({ data: { data: { ...base, status: 'published' } } })),
    checkPin: vi.fn(),
  },
}))

const base = {
  name: 'Amani Gardens', status: 'draft', step: 'business', is_venue: false, legal_name: '', business_type: '', services: [], photos: [],
  spaces: [], room_types: [], verifications: [], terms: null, payment_methods: [], complete: false,
  missing: { business: [{ field: 'legal_name', message: 'Legal name is required.' }], portfolio: [{ field: 'photos', message: 'Add at least 3 photos of your work (0 so far).' }] },
}

describe('OnboardingStepper', () => {
  beforeEach(() => vi.clearAllMocks())

  it('saves the step when the vendor moves on, and lists what is missing before publishing', async () => {
    const onChange = vi.fn()
    render(<OnboardingStepper open storefront={base} onClose={() => {}} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/Legal name/), { target: { value: 'Amani Gardens Limited' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }))
    await waitFor(() => expect(myStorefrontService.save).toHaveBeenCalledWith('business', expect.objectContaining({ legal_name: 'Amani Gardens Limited', next_step: 'verification' })))
    expect(onChange).toHaveBeenCalled()

    fireEvent.click(screen.getByText('Review and publish'))
    expect(await screen.findByText('Before you can publish:')).toBeInTheDocument()
    expect(screen.getByText('Add at least 3 photos of your work (0 so far).')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publish my storefront' })).toBeDisabled()
  })

  it('shows the venue step only for venues', () => {
    const { rerender } = render(<OnboardingStepper open storefront={base} onClose={() => {}} onChange={() => {}} />)
    expect(screen.queryByText('Spaces and rules')).not.toBeInTheDocument()
    rerender(<OnboardingStepper open={false} storefront={{ ...base, is_venue: true }} onClose={() => {}} onChange={() => {}} />)
    rerender(<OnboardingStepper open storefront={{ ...base, is_venue: true }} onClose={() => {}} onChange={() => {}} />)
    expect(screen.getByText('Spaces and rules')).toBeInTheDocument()
  })
})
