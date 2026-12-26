import { fireEvent, render, screen } from '@testing-library/react'
import ErasureRequestForm from './ErasureRequestForm'
import { privacyService } from '../services/api'

vi.mock('../services/api', () => ({ privacyService: { requestErasure: vi.fn() } }))

describe('Ask to delete my details', () => {
  it('needs an email or phone, then confirms the deadline', async () => {
    privacyService.requestErasure.mockResolvedValue({ data: { data: { received: true, due_at: '2026-12-04' } } })
    render(<ErasureRequestForm hosts="Amina & Brian" />)
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Joy Kerubo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ask to delete my details' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('email address or phone number')
    expect(privacyService.requestErasure).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Or phone number'), { target: { value: '0722333444' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ask to delete my details' }))
    expect(await screen.findByRole('status')).toHaveTextContent(/Amina & Brian have been told and have until (4 December 2026|December 4, 2026)/)
    expect(privacyService.requestErasure).toHaveBeenCalledWith({ name: 'Joy Kerubo', email: null, phone: '0722333444', details: null })
  })
})
