import { fireEvent, render, screen } from '@testing-library/react'
import EventPicker from './EventPicker'

let events = []
vi.mock('../../hooks/useApiHooks', () => ({ useSchedule: () => ({ data: events }) }))

describe('EventPicker', () => {
  it('stays hidden while the wedding has only its wedding day', () => {
    events = [{ id: 1, name: 'Wedding day', is_main: true }]
    const { container } = render(<EventPicker value={null} onChange={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('picks an event by id, and the wedding day as null', () => {
    events = [{ id: 1, name: 'Wedding day', is_main: true }, { id: 2, name: 'Ayie', is_main: false }]
    const onChange = vi.fn()
    render(<EventPicker value={null} onChange={onChange} label="Guest list for" />)

    const select = screen.getByRole('combobox', { name: 'Guest list for' })
    expect(select).toHaveValue('1')
    fireEvent.change(select, { target: { value: '2' } })
    expect(onChange).toHaveBeenLastCalledWith(2)
    fireEvent.change(select, { target: { value: '1' } })
    expect(onChange).toHaveBeenLastCalledWith(null)
  })
})
