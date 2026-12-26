import { useEffect, useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Link, MemoryRouter, useLocation } from 'react-router-dom'
import { SearchProvider, useSearch } from '@okjt/dashboard'
import { useAddressSearch, useAddressView } from './useAddressSearch'
import { findRecords } from '../utils/findRecords'
import api from '../services/api'

function Page() {
  const { searchQuery, setSearchQuery } = useSearch()
  const [view, setView] = useState('open')
  useAddressSearch()
  useAddressView(['open', 'done'], setView)
  return <><input aria-label="box" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} /><p>{view}</p></>
}

/** The kit's shell: it empties the box when the page changes, after the page's own effects. */
function Shell() {
  const { setSearchQuery } = useSearch()
  const { pathname } = useLocation()
  useEffect(() => setSearchQuery(''), [pathname, setSearchQuery])
  return <Page />
}

it('opens a page at the record in its address, again each time its link is followed', async () => {
  render(
    <MemoryRouter initialEntries={['/tasks?view=done&q=Book+the+tent']}>
      <Link to="/tasks?view=done&q=Book+the+tent">found</Link>
      <SearchProvider><Shell /></SearchProvider>
    </MemoryRouter>,
  )
  const box = screen.getByLabelText('box')
  await waitFor(() => expect(box).toHaveValue('Book the tent'))
  expect(screen.getByText('done')).toBeInTheDocument()

  fireEvent.change(box, { target: { value: '' } })
  expect(box).toHaveValue('')
  fireEvent.click(screen.getByText('found'))
  await waitFor(() => expect(box).toHaveValue('Book the tent'))
})

it('gives each record its page, its list and its words', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({ data: [
    { type: 'guest', id: 1, title: 'Baraka Example', text: 'Family' },
    { type: 'task', id: 2, title: 'Book the tent', date: null, done: true },
    { type: 'budget', id: 3, title: 'Tents & chairs', text: null },
    { type: 'event', id: 4, title: 'Lunch', text: 'Example Gardens', date: null },
    { type: 'programme', id: 5, title: 'Speech', text: 'Lunch' },
    { type: 'gift', id: 6, title: 'Tea set' },
    { type: 'team', id: 7, title: 'Baraka Example', text: 'MC' },
    { type: 'song', id: 8, title: 'Baraka', text: 'An Example Band' },
  ] })
  const found = await findRecords('ba')
  expect(api.get).toHaveBeenCalledWith('/search', expect.objectContaining({ params: { q: 'ba' } }))
  expect(found.map((r) => [r.group, r.to.replace('/admin/dashboard/', ''), r.text])).toEqual([
    ['Guests', 'guests?status=all&q=Baraka+Example', 'Family'],
    ['Tasks', 'tasks?view=done&q=Book+the+tent', 'Done'],
    ['Budget lines', 'budget?view=items&q=Tents+%26+chairs', undefined],
    ['Events', 'schedule?q=Lunch', 'Example Gardens'],
    ['Programme', 'schedule?q=Speech', 'Lunch'],
    ['Gifts', 'gifts?q=Tea+set', undefined],
    ['Wedding team', 'team?q=Baraka+Example', 'MC'],
    ['Song requests', 'songs?q=Baraka', 'An Example Band'],
  ])
})
