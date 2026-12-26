import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { SearchProvider } from '@okjt/dashboard'
import TraditionWizard from './TraditionWizard'
import { planService } from '../../services/api'

let events = []
vi.mock('../../hooks/useApiHooks', () => ({
  useSchedule: () => ({ data: events }),
  useSettings: () => ({ data: { wedding_date: '2027-06-12', bride_name: 'Akinyi', groom_name: 'Otieno' } }),
  useContent: () => ({ data: {} }),
}))
vi.mock('../../hooks/useSiteLanguages', () => ({ default: () => [{ code: 'en', native: 'English' }, { code: 'sw', native: 'Kiswahili' }, { code: 'ki', native: 'Gĩkũyũ' }] }))
vi.mock('../../services/api', () => ({
  planService: { plan: vi.fn() },
  translateService: { translate: vi.fn(async (text) => text) },
}))

const renderWizard = (url = '/admin/dashboard/plan?tradition=luo') => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter initialEntries={[url]}><SearchProvider><TraditionWizard /></SearchProvider></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Plan it with Naoa', () => {
  beforeEach(() => { events = []; planService.plan.mockReset() })

  it('offers the community’s ceremonies, not the steps that aren’t gatherings of their own', () => {
    renderWizard()
    expect(screen.getByText('Which Luo ceremonies will you hold?')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Ayie/ })).toBeChecked()
    expect(screen.queryByRole('checkbox', { name: /Riso/ })).not.toBeInTheDocument() // part of meko
    expect(screen.getByText(/confirm the steps with your elders/)).toBeInTheDocument()
  })

  it('leaves ceremonies already planned unticked, and says so', () => {
    events = [{ id: 7, name: 'Ayie', stage_key: 'luo:ayie', event_date: '2027-05-01' }]
    renderWizard()
    expect(screen.getByRole('checkbox', { name: /Ayie/ })).not.toBeChecked()
    expect(screen.getByText('Already in Your Plan')).toBeInTheDocument()
  })

  it('plans the chosen ceremonies with dates, details and a draft invitation each', async () => {
    planService.plan.mockResolvedValue({ data: { events: [{ id: 9, name: 'Ayie', created: true, design_saved: true, invited: 0 }], tasks_added: 2 } })
    renderWizard()

    ;['Jagam', 'Ng’eyo dala', 'Nyombo', 'Meko'].forEach((name) => fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(name) })))
    fireEvent.click(screen.getByRole('button', { name: /Continue/ }))

    // One ceremony, dated three weeks before the wedding, with the guide's suggestions.
    expect(screen.getByLabelText('Date')).toHaveValue('2027-05-22')
    expect(screen.getByLabelText('Where')).toHaveValue('bride_home')
    expect(screen.getByLabelText('What guests bring (one per line)')).toHaveValue('Envelopes for the named relatives')
    fireEvent.change(screen.getByLabelText('Address (optional)'), { target: { value: 'Mama’s home, Kisumu' } })
    fireEvent.click(screen.getByRole('button', { name: /Continue/ }))

    expect(screen.getByText(/Gĩkũyũ — in Kiswahili for you to translate/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Plan this ceremony/ }))

    await waitFor(() => expect(planService.plan).toHaveBeenCalled())
    const [slug, [stage]] = planService.plan.mock.calls[0]
    expect(slug).toBe('luo')
    expect(stage).toMatchObject({ key: 'luo:ayie', event_date: '2027-05-22', hosted_at: 'bride_home', venue: 'Mama’s home, Kisumu', invite_everyone: false })
    const design = JSON.parse(stage.design)
    expect(design.pages[0].content.en.eyebrow).toBe('AYIE')
    expect(Object.keys(design.pages[0].content)).toEqual(expect.arrayContaining(['en', 'sw', 'ki']))

    expect(await screen.findByText('Your Luo Ceremonies Are Planned')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Guest list/ })).toHaveAttribute('href', '/admin/dashboard/guests?event=9')
  })

  it('warns when a step the courts require is left out of the plan', async () => {
    const traditions = await import('../../config/traditions')
    const luo = traditions.traditionBySlug('luo')
    const nyombo = luo.stages.find((s) => s.key === 'luo:nyombo')
    nyombo.essential = true
    try {
      renderWizard()
      expect(screen.getByRole('checkbox', { name: /Nyombo/ }).closest('label')).toHaveTextContent('Required for a valid marriage')
      fireEvent.click(screen.getByRole('checkbox', { name: /Nyombo/ }))
      fireEvent.click(screen.getByRole('button', { name: /Continue/ }))
      fireEvent.click(screen.getByRole('button', { name: /Continue/ }))
      expect(screen.getByRole('note')).toHaveTextContent('Nyombo (keny) is what Kenyan courts have required for a valid Luo customary marriage')
    } finally {
      delete nyombo.essential
    }
  })

  it('asks for a community when none was chosen', () => {
    renderWizard('/admin/dashboard/plan')
    expect(screen.getByText('Whose traditions are you following?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Kikuyu/ }))
    fireEvent.click(screen.getByRole('button', { name: /Continue/ }))
    expect(screen.getByRole('checkbox', { name: /Ruracio/ })).toBeChecked()
  })
})
