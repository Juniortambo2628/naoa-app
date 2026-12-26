import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import GalleryManager from './GalleryManager'
import { galleryService } from '../../services/api'

vi.mock('../../services/api', () => ({
  getAssetUrl: (u) => u,
  galleryService: {
    getRemovalRequests: vi.fn(() => Promise.resolve({ data: [
      { id: 5, name: 'Joy Kerubo', relation: 'my_child', reason: 'My daughter is in it', contact: null, status: 'open', due_at: '2027-01-08T10:00:00Z', photo: { id: 2, image_url: '/b.jpg', uploaded_by: 'Baraka' } },
      { id: 4, name: 'Settled Person', relation: 'me', status: 'kept', due_at: '2027-01-01T10:00:00Z' },
    ] })),
    resolveRemoval: vi.fn(() => Promise.resolve({ data: {} })),
    update: vi.fn(() => Promise.resolve({ data: {} })),
  },
}))
vi.mock('../../components/admin/ImageUpload', () => ({ default: () => null }))
const photos = [
  { id: 3, image_url: '/c.jpg', is_visible: false, is_guest_upload: true, uploaded_by: 'Akinyi', hidden_reason: 'awaiting_approval', shows_children: true, open_removal_requests: 0 },
  { id: 2, image_url: '/b.jpg', is_visible: false, is_guest_upload: true, uploaded_by: 'Baraka', hidden_reason: 'removal_requested', open_removal_requests: 1 },
  { id: 1, image_url: '/a.jpg', is_visible: true, open_removal_requests: 0 },
]
vi.mock('../../hooks/useApiHooks', () => ({ useGallery: () => ({ data: photos, isLoading: false, refetch: vi.fn() }) }))

const show = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><GalleryManager /></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Photo gallery: guests’ photos', () => {
  it('approves a photo with children, and won’t show one someone asked to have removed', async () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: /by Baraka, asked to remove/ }))
    expect(screen.queryByRole('button', { name: 'Show' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /by Baraka, asked to remove/ }))
    fireEvent.click(screen.getByRole('button', { name: /by Akinyi, shows children/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(galleryService.update).toHaveBeenCalledWith(3, { is_visible: true }))
  })

  it('lists open requests, and putting a photo back needs a reason', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'See the Request' }))
    expect(screen.queryByText('Settled Person')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Joy Kerubo' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Put It Back' }))
    const dialog = await screen.findByRole('dialog')
    const save = within(dialog).getByRole('button', { name: 'Put It Back' })
    expect(save).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'A different child.' } })
    fireEvent.click(save)
    await waitFor(() => expect(galleryService.resolveRemoval).toHaveBeenCalledWith(5, { action: 'keep', outcome: 'A different child.' }))
  })
})
