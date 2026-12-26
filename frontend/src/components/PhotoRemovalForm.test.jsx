import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import '../i18n'
import PhotoRemovalForm from './PhotoRemovalForm'
import { galleryService } from '../services/api'

vi.mock('../services/api', () => ({ galleryService: { requestRemoval: vi.fn() }, getAssetUrl: (u) => u }))

const show = (props) => render(<PhotoRemovalForm photo={{ id: 12, image_url: '/a.jpg' }} onClose={vi.fn()} onHidden={vi.fn()} {...props} />)

describe('Remove this photo of me', () => {
  it('sends who is shown, hides the photo and says so', async () => {
    galleryService.requestRemoval.mockResolvedValue({ data: { hidden: true } })
    const onHidden = vi.fn()
    show({ onHidden })
    const send = screen.getByRole('button', { name: 'Hide This Photo' })
    expect(send).toBeDisabled()
    fireEvent.click(screen.getByLabelText('My child'))
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Joy Kerubo ' } })
    fireEvent.click(send)
    expect(await screen.findByRole('status')).toHaveTextContent('asked to remove it')
    expect(onHidden).toHaveBeenCalled()
    expect(galleryService.requestRemoval).toHaveBeenCalledWith(12, { name: 'Joy Kerubo', relation: 'my_child', contact: null, reason: null })
  })

  it('says when too many were sent, and keeps what was typed', async () => {
    galleryService.requestRemoval.mockRejectedValue({ response: { status: 429 } })
    show()
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Joy' } })
    fireEvent.click(screen.getByRole('button', { name: 'Hide This Photo' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('try again in an hour'))
    expect(screen.getByLabelText('Your name')).toHaveValue('Joy')
  })
})
