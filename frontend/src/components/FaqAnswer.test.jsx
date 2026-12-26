import { render, screen, fireEvent } from '@testing-library/react'
import FaqAnswer from './FaqAnswer'

const TABLE = '<p>Buses leave at:</p><table><tbody><tr><td>Nairobi</td><td>08:00</td></tr></tbody></table>'

describe('an answer with a table', () => {
  it('has one View button, which hands over the table', () => {
    const onView = vi.fn()
    const { rerender } = render(<FaqAnswer html={TABLE} onView={onView} />)
    rerender(<FaqAnswer html={TABLE} onView={onView} />)
    fireEvent.click(screen.getByRole('button', { name: 'View' }))
    expect(onView).toHaveBeenCalledWith(expect.stringContaining('Nairobi'))
    expect(onView.mock.calls[0][0]).toMatch(/^<table/)
  })

  it('gets it again when the answer changes, and in every copy on the page', () => {
    const { rerender } = render(<FaqAnswer html="<p>No table</p>" onView={() => {}} />)
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<><FaqAnswer html={TABLE} onView={() => {}} /><FaqAnswer html={TABLE} onView={() => {}} /></>)
    expect(screen.getAllByRole('button', { name: 'View' })).toHaveLength(2)
  })
})
