import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import '../i18n'
import GuestPolaroidCapture from './GuestPolaroidCapture'
import { galleryService } from '../services/api'

vi.mock('../services/api', () => ({ galleryService: { guestUpload: vi.fn(() => Promise.resolve({ data: {} })) } }))
vi.mock('../hooks/useApiHooks', () => ({ useGuestByCode: () => ({ data: { name: 'Baraka Otieno' } }) }))

describe('Snap a Polaroid', () => {
  it('shares only once both questions are answered, and says a photo with children waits', async () => {
    URL.createObjectURL = () => 'blob:x'
    URL.revokeObjectURL = () => {}
    const { container } = render(<GuestPolaroidCapture guestCode="ABCD1234" />)
    fireEvent.change(container.querySelector('input[type=file]'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } })

    const share = await screen.findByRole('button', { name: 'Share photo' })
    expect(share).toBeDisabled()
    fireEvent.click(screen.getByLabelText('Yes'))
    expect(share).toBeDisabled()
    fireEvent.click(screen.getByLabelText(/Everyone in this photo/))
    fireEvent.click(share)

    await waitFor(() => expect(galleryService.guestUpload).toHaveBeenCalled())
    const form = galleryService.guestUpload.mock.calls[0][0]
    expect([form.get('consent'), form.get('shows_children')]).toEqual(['1', '1'])
    expect(await screen.findByText(/once the couple has approved it/)).toBeInTheDocument()
  })
})
