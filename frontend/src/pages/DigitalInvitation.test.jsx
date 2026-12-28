import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DigitalInvitation from './DigitalInvitation';
import { usePublicSettings } from '../hooks/useApiHooks';

vi.mock('../hooks/useApiHooks', () => ({
  useGuestByCode: () => ({ data: { id: 1, name: 'Wanjiku', unique_code: 'ABC123', rsvp_status: 'confirmed', invited_events: [] } }),
  usePublicSettings: vi.fn(),
  useContent: () => ({ data: {} }),
}));
vi.mock('../components/MapsETA', () => ({ default: () => <div>The map</div> }));
vi.mock('../components/WeatherWidget', () => ({ default: () => null }));
vi.mock('../components/LiveEventWidget', () => ({ default: () => null }));
vi.mock('../components/EmergencyNumbers', () => ({ default: () => null }));
vi.mock('../components/GuestQuickActions', () => ({ default: () => null }));
vi.mock('../components/InvitationDownloadButton', () => ({ default: () => null }));
vi.mock('../components/admin/InvitationCanvas', () => ({ default: () => null }));

const open = (settings) => {
  usePublicSettings.mockReturnValue({ data: settings });
  render(<MemoryRouter initialEntries={['/invitation/ABC123']}><Routes><Route path="/invitation/:code" element={<DigitalInvitation />} /></Routes></MemoryRouter>);
};

describe('a guest’s invitation', () => {
  beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })));
  afterEach(() => vi.unstubAllGlobals());

  it('says the date is to be confirmed until the couple chooses one, and shows no made-up place', () => {
    open({ bride_name: 'Amina', groom_name: 'Tom', wedding_date: '' });
    expect(screen.getByText('Date to be confirmed')).toBeInTheDocument();
    expect(screen.queryByText(/2027/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add to Calendar/ })).not.toBeInTheDocument();
    expect(screen.queryByText('The map')).not.toBeInTheDocument();
  });

  it('gives the couple’s date and the map once they’re set', () => {
    open({ bride_name: 'Amina', groom_name: 'Tom', wedding_date: '2028-02-05', venue_lat: '-1.1', venue_lng: '36.6' });
    expect(screen.getByText('Saturday, February 5, 2028')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add to Calendar/ })).toBeInTheDocument();
    expect(screen.getByText('The map')).toBeInTheDocument();
  });
});
