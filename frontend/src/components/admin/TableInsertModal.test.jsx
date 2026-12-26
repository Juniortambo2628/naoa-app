import { render, screen, fireEvent } from '@testing-library/react'
import TableInsertModal from './TableInsertModal'

describe('the table builder', () => {
  it('keeps what’s been typed when someone clicks beside it, and closes with Cancel', () => {
    const onClose = vi.fn()
    render(<TableInsertModal isOpen onClose={onClose} onInsert={() => {}} />)
    const dialog = screen.getByRole('dialog', { name: 'Table builder' })
    for (let el = dialog; el && el !== document.body; el = el.parentElement) {
      fireEvent.mouseDown(el, { target: el })
      fireEvent.click(el)
    }
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
