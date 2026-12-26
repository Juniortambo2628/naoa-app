import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '../i18n'
import GuestEventAnswers from './GuestEventAnswers'
import { guestService } from '../services/api'

vi.mock('../services/api', () => ({ guestService: { submitRSVP: vi.fn() } }))

const guest = {
  unique_code: 'ABC123',
  invited_events: [
    { id: 1, name: 'Wedding day', is_main: true, attendance: { rsvp_status: 'confirmed' } },
    {
      id: 2, name: 'Ayie', is_main: false, event_date: '2026-11-14', dress_code: 'Smart traditional',
      bring: ['An envelope'], has_design: true, attendance: { rsvp_status: 'pending' },
    },
  ],
}

describe('GuestEventAnswers', () => {
  it('lists only the events around the wedding day, with what to wear and bring', () => {
    render(<MemoryRouter><GuestEventAnswers guest={guest} /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: 'Ayie' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Wedding day' })).not.toBeInTheDocument()
    expect(screen.getByText(/Smart traditional/)).toBeInTheDocument()
    expect(screen.getByText(/An envelope/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View invitation/ })).toHaveAttribute('href', '/invitation/ABC123?event=2')
  })

  it('saves an answer for each event', async () => {
    guestService.submitRSVP.mockResolvedValue({ data: { invited_events: guest.invited_events } })
    const onSaved = vi.fn()
    render(<MemoryRouter><GuestEventAnswers guest={guest} onSaved={onSaved} /></MemoryRouter>)

    const save = screen.getByRole('button', { name: 'Save my answers' })
    expect(save).toBeDisabled()
    fireEvent.click(screen.getByRole('radio', { name: 'Can’t make it' }))
    fireEvent.click(save)

    await waitFor(() => expect(guestService.submitRSVP).toHaveBeenCalledWith('ABC123', {
      responses: [{ event_id: 2, attending: false }],
    }))
    expect(onSaved).toHaveBeenCalledWith(guest.invited_events)
    expect(await screen.findByRole('status')).toHaveTextContent('Your answers are saved')
  })

  it('shows nothing for a guest invited only to the wedding day', () => {
    const { container } = render(<MemoryRouter><GuestEventAnswers guest={{ ...guest, invited_events: [guest.invited_events[0]] }} /></MemoryRouter>)
    expect(container).toBeEmptyDOMElement()
  })
})
