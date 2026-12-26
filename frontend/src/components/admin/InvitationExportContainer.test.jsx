import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import InvitationExportContainer from './InvitationExportContainer'

vi.mock('./InvitationCanvas', () => ({ default: () => <p>The card</p> }))

describe('InvitationExportContainer', () => {
  afterEach(() => { delete document.documentElement.dataset.theme })

  it('is drawn on the page, not inside the glass card it is used from', () => {
    render(<section data-testid="card"><InvitationExportContainer design={{}} /></section>)
    expect(screen.getByTestId('card')).not.toContainElement(screen.getByText('The card'))
  })

  it('keeps its light colours in the dark dashboard, so downloads look as designed', () => {
    document.documentElement.dataset.theme = 'dark'
    render(<InvitationExportContainer design={{}} />)
    expect(screen.getByText('The card').closest('.stay-light')).not.toBeNull()
  })
})
