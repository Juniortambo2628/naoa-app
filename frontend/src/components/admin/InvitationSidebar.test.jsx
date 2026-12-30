import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import InvitationSidebar, { DESIGNER_TABS } from './InvitationSidebar'
import ToolbarMenu, { MenuItem } from './ToolbarMenu'
import { applyTemplate } from '../../utils/invitationLooks'

vi.mock('./ImageUpload', () => ({ default: () => <p>Upload</p> }))

const { page, accentColor } = applyTemplate({ id: 'p', items: [], content: { en: { title: 'Faith & Brian', message: 'Join us' } } }, 'garden-arch')
const design = { ...page, accentColor, orientation: 'portrait', editorLang: 'en' }
const id = (slot) => page.items.find((i) => i.slot === slot).id

const show = (activeTab, props = {}) => render(
  <InvitationSidebar
    activeTab={activeTab} design={design} editorLang="en" setEditorLang={() => {}} selectedItemId={null} setSelectedItemId={() => {}}
    onSelect={() => {}} updateDesign={() => {}} handleDesignUpdate={() => {}} addItem={() => {}} onAddElement={() => {}} deleteItem={() => {}}
    updateContent={() => {}} insertPlaceholder={() => {}} languages={[{ code: 'en', label: 'English' }]} presetColors={['#A67B5B']}
    templateOptions={{}} onApply={() => {}} onCombination={() => {}} onItemChange={() => {}} {...props}
  />,
)

describe('the designer panel', () => {
  it('has a panel for every tab', () => {
    DESIGNER_TABS.forEach(({ id: tab }) => {
      const { container, unmount } = show(tab)
      expect(container.querySelector('h3, input')).not.toBeNull()
      unmount()
    })
  })

  it('shows the three templates with the couple’s own names, and applies the picked one', () => {
    const onApply = vi.fn()
    show('templates', { onApply })
    expect(screen.getAllByText('Faith & Brian')).toHaveLength(3)
    expect(screen.getByRole('button', { name: /Garden Arch/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /Editorial/ }))
    expect(onApply).toHaveBeenCalledWith('editorial')
  })

  it('offers no ready pictures for the background, only a colour or your own', () => {
    const { container } = show('page')
    expect(screen.getByText('Upload')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })

  it('keeps a background picture that is already on a saved design, and can remove it', () => {
    const updateDesign = vi.fn()
    show('page', { design: { ...design, bgImage: '/ours.jpg' }, updateDesign })
    expect(screen.getByAltText('Your background')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(updateDesign).toHaveBeenCalledWith('bgImage', null)
  })

  it('shows how the picked words look under their own field only', () => {
    const onItemChange = vi.fn()
    show('text', { selectedItemId: id('title'), onItemChange })
    expect(screen.getAllByRole('group', { name: 'How these words look' })).toHaveLength(1)
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '70' } })
    expect(onItemChange).toHaveBeenCalledWith(id('title'), { fontSize: 70 })
  })

  it('changes a template’s date by its words’ colour, the one that shows', () => {
    const onItemChange = vi.fn()
    show('elements', { selectedItemId: id('date'), selectedIds: [id('date')], onItemChange })
    fireEvent.change(screen.getByLabelText('Colour'), { target: { value: '#112233' } })
    expect(onItemChange).toHaveBeenCalledWith(id('date'), { textColor: '#112233' })
  })

  it('switches the frame by whether there is one on the page', () => {
    const updateDesign = vi.fn()
    show('page', { updateDesign })
    fireEvent.click(screen.getByRole('button', { name: 'Frame: Off' }))
    expect(updateDesign).toHaveBeenCalledWith('frame', expect.objectContaining({ visible: true }))
  })
})

describe('a menu on the designer’s bar', () => {
  function Bar() {
    const [grid, setGrid] = useState(false)
    return (
      <ToolbarMenu label="View" title="View">
        {(close) => (<>
          <MenuItem checked={grid} onClick={() => setGrid(!grid)}>Grid</MenuItem>
          <MenuItem onClick={close}>Full Screen</MenuItem>
        </>)}
      </ToolbarMenu>
    )
  }

  it('is named by the words it shows', () => {
    render(<ToolbarMenu label="Invitation" title="Which Card">{() => null}</ToolbarMenu>)
    expect(screen.getByRole('button', { name: 'Which Card: Invitation' })).toBeInTheDocument()
  })

  it('opens on its first tool, moves with the arrows, and closes after a choice', () => {
    render(<Bar />)
    fireEvent.click(screen.getByRole('button', { name: 'View' }))
    const menu = screen.getByRole('menu', { name: 'View' })
    const grid = within(menu).getByRole('menuitemcheckbox', { name: 'Grid' })
    expect(grid).toHaveFocus()
    fireEvent.click(grid)
    expect(grid).toHaveAttribute('aria-checked', 'true')
    fireEvent.keyDown(grid, { key: 'ArrowDown' })
    expect(within(menu).getByRole('menuitem', { name: 'Full Screen' })).toHaveFocus()
    fireEvent.click(document.activeElement)
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
