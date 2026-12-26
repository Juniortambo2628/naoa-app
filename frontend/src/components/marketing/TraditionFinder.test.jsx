import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import TraditionFinder from './TraditionFinder'
import PlanDemo from './PlanDemo'
import { fold, plannableStages, searchTraditions } from '../../utils/traditionSearch'
import { traditionBySlug } from '../../config/traditions'
import { suggestDates } from '../../utils/planning'
import { formatEventDate } from '../../utils/events'
import { SiteProvider } from '@okjt/site'
import { site } from '../../site.config'

describe('searching the traditions guide', () => {
  it('finds communities by name, people or region, then by a ceremony', () => {
    expect(searchTraditions('').length).toBeGreaterThan(10)
    expect(searchTraditions('luo')[0].tradition.slug).toBe('luo')
    expect(searchTraditions('Joluo')[0].tradition.slug).toBe('luo')
    expect(searchTraditions('ruracio')[0]).toMatchObject({ tradition: { slug: 'kikuyu' }, stage: { key: 'kikuyu:ruracio' } })
    expect(searchTraditions('atlantis')).toEqual([])
  })

  it('ignores accents and case', () => {
    expect(fold('Kumenya MŨCIĨ')).toBe('kumenya mucii')
    expect(searchTraditions('kumenya muci')[0].tradition.slug).toBe('kikuyu')
  })
})

describe('"What tradition would you like to know about?"', () => {
  const renderFinder = () => render(<SiteProvider site={site}><MemoryRouter><TraditionFinder /></MemoryRouter></SiteProvider>)

  it('searches, previews the steps, and leads to the guide and the plan', () => {
    renderFinder()
    fireEvent.click(screen.getByRole('button', { name: /What tradition would you like to know about/ }))
    const dialog = screen.getByRole('dialog', { name: /What tradition would you like to know about/ })
    const search = within(dialog).getByRole('combobox')
    expect(search).toHaveFocus()

    fireEvent.change(search, { target: { value: 'ayie' } })
    expect(within(dialog).getByRole('option', { name: /Luo/ })).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(search, { key: 'Enter' })

    const preview = screen.getByRole('dialog', { name: 'Luo marriage traditions' })
    expect(within(preview).getByText(traditionBySlug('luo').summary)).toHaveFocus()
    for (const stage of traditionBySlug('luo').stages) expect(within(preview).getByText(stage.name)).toBeInTheDocument()
    expect(within(preview).getByText(`these ${plannableStages(traditionBySlug('luo')).length} ceremonies`)).toBeInTheDocument()
    expect(within(preview).getByRole('link', { name: /^plan these ceremonies$/i })).toHaveAttribute('href', '/plan/luo')
    expect(within(preview).getByRole('link', { name: /^read the full guide$/i })).toHaveAttribute('href', '/traditions/luo')

    fireEvent.click(within(preview).getByRole('button', { name: /Another Community/ }))
    expect(screen.getByRole('combobox')).toHaveValue('ayie')
  })

  it('opens a community straight from its quick pick, and says when nothing matches', () => {
    renderFinder()
    fireEvent.click(screen.getByRole('button', { name: 'Kamba' }))
    expect(screen.getByRole('dialog', { name: 'Kamba marriage traditions' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Another Community/ }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'atlantis' } })
    expect(screen.getByRole('link', { name: 'Tell us about your community' })).toHaveAttribute('href', '/traditions#community')
  })
})

describe('the front page plan demo', () => {
  it('turns the ticked ceremonies into dated events and plans the chosen community', () => {
    render(<SiteProvider site={site}><MemoryRouter><PlanDemo /></MemoryRouter></SiteProvider>)
    const luo = plannableStages(traditionBySlug('luo'))
    const plan = screen.getByRole('heading', { name: /Your Plan/ }).parentElement

    fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(luo[0].name) }))
    const dates = suggestDates(luo.length - 1, null)
    expect(within(plan).queryByText(luo[0].name)).not.toBeInTheDocument()
    expect(within(plan).getByText(luo[1].name)).toBeInTheDocument()
    expect(within(plan).getByText(formatEventDate(dates[0]))).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Kikuyu' }))
    expect(screen.getByRole('link', { name: /Plan Kikuyu ceremonies/ })).toHaveAttribute('href', '/plan/kikuyu')
    expect(screen.getAllByRole('checkbox').every((box) => box.checked)).toBe(true)
  })
})
