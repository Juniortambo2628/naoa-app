import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '../i18n';
import RsvpReminder from './RsvpReminder';
import { guestService } from '../services/api';

vi.mock('../services/api', () => ({ guestService: { remindMe: vi.fn() } }));

const OFFER = { open: true, ways: ['email'], asked: false, via: null, on: '2027-05-05' };
const start = (reminder = OFFER) => {
  const view = render(<RsvpReminder code="ABC" reminder={reminder} />);
  if (reminder.open) fireEvent.click(screen.getByRole('button', { name: /^Remind me$/i }));
  return view;
};
const fill = (label, value) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: /^Remind me$/i }));
};

describe('RsvpReminder', () => {
  beforeEach(() => vi.clearAllMocks());

  it('is only there while it is open', () => {
    expect(start({ ...OFFER, open: false }).container).toBeEmptyDOMElement();
  });

  it('asks for an email address and a yes, says when it comes, and can be turned off', async () => {
    guestService.remindMe.mockResolvedValueOnce({ data: { ...OFFER, asked: true, via: 'email' } }).mockResolvedValueOnce({ data: OFFER });
    start();
    expect(screen.getByText(/once, on .*5.*2027/)).toBeInTheDocument();
    expect(screen.queryByText(/WhatsApp/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Remind me$/i })).toBeDisabled();
    fill('Your email address', ' akinyi@example.com ');
    expect(await screen.findByRole('status')).toHaveTextContent(/comes by email on .*2027/);
    expect(guestService.remindMe).toHaveBeenCalledWith('ABC', { via: 'email', contact: 'akinyi@example.com', agree: true });
    expect(screen.queryByText(/akinyi/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Turn it off/i }));
    await waitFor(() => expect(guestService.remindMe).toHaveBeenLastCalledWith('ABC', {}));
    expect(await screen.findByText('Not sure yet?')).toBeInTheDocument();
  });

  it('offers WhatsApp too where it is on, and says what is wrong with the number', async () => {
    guestService.remindMe.mockRejectedValueOnce({ response: { data: { errors: { contact: ['Check the number.'] } } } });
    start({ ...OFFER, ways: ['email', 'whatsapp'] });
    fireEvent.click(screen.getByText('On WhatsApp'));
    fill('Your WhatsApp number', '12');
    expect(await screen.findByRole('alert')).toHaveTextContent('Check the number.');
    fireEvent.change(screen.getByLabelText('Your WhatsApp number'), { target: { value: '0722' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(guestService.remindMe).toHaveBeenCalledWith('ABC', { via: 'whatsapp', contact: '12', agree: true });
  });
});
