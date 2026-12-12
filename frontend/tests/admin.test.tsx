import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';

function createAdminToken(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: 'admin-1',
      email: 'admin@example.com',
      role: 'ADMIN',
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  );
  return `${header}.${payload}.sig`;
}

function futureIso(daysAhead = 10): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function renderAdminDashboard() {
  localStorage.setItem('etb_auth_token', createAdminToken());
  localStorage.setItem(
    'etb_auth_user',
    JSON.stringify({ id: 'admin-1', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' }),
  );
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Admin Dashboard Event Management', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates a new event through the Admin form modal', async () => {
    const user = userEvent.setup();
    const createdEvent = {
      id: 'evt-new',
      eventCode: 'EVT-NEW',
      name: 'Launch Gala',
      venue: 'Grand Ballroom',
      category: 'conference',
      dateTime: futureIso(14),
      ticketPrice: 75,
      seatsAvailable: 120,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ event: createdEvent }),
      });
    vi.stubGlobal('fetch', fetchMock);

    renderAdminDashboard();
    await screen.findByText(/no upcoming events yet/i);

    await user.click(screen.getByRole('button', { name: /create event/i }));
    const dialog = screen.getByRole('dialog');

    await user.type(within(dialog).getByLabelText(/event code/i), 'EVT-NEW');
    await user.type(within(dialog).getByLabelText(/event name/i), 'Launch Gala');
    await user.type(within(dialog).getByLabelText(/venue/i), 'Grand Ballroom');
    await user.selectOptions(within(dialog).getByLabelText(/category/i), 'conference');
    await user.type(within(dialog).getByLabelText(/date & time/i), '2027-05-15T18:00');
    await user.type(within(dialog).getByLabelText(/ticket price \(₹\)/i), '75');
    await user.type(within(dialog).getByLabelText(/seats available/i), '120');
    await user.click(within(dialog).getByRole('button', { name: /save event/i }));

    expect(await screen.findByText('Launch Gala')).toBeInTheDocument();
    expect(screen.getByText(/event created/i)).toBeInTheDocument();
    const adminStats = screen.getByTestId('admin-stats');
    expect(within(adminStats).getByText('Total Events')).toBeInTheDocument();
    expect(within(adminStats).getByText('1')).toBeInTheDocument();
    expect(within(adminStats).getByText('Seats Open')).toBeInTheDocument();
    expect(within(adminStats).getByText('₹75.00')).toBeInTheDocument();
  });

  it('edits an existing event and adds seats', async () => {
    const user = userEvent.setup();
    const existingEvent = {
      id: 'evt-1',
      eventCode: 'EVT-1',
      name: 'Tech Meetup',
      venue: 'Hall A',
      category: 'conference',
      dateTime: '2027-06-10T18:00:00.000Z',
      ticketPrice: 40,
      seatsAvailable: 25,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [existingEvent] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          event: { ...existingEvent, name: 'Tech Meetup Updated', ticketPrice: 55 },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          event: {
            ...existingEvent,
            name: 'Tech Meetup Updated',
            ticketPrice: 55,
            seatsAvailable: 75,
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    renderAdminDashboard();
    await screen.findByText('Tech Meetup');

    await user.click(screen.getByRole('button', { name: /^edit$/i }));
    const editDialog = screen.getByRole('dialog');
    const nameInput = within(editDialog).getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Tech Meetup Updated');
    await user.click(within(editDialog).getByRole('button', { name: /save event/i }));

    expect(await screen.findByText('Tech Meetup Updated')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getByText('₹55.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const seatsDialog = screen.getByRole('dialog');
    const seatsInput = within(seatsDialog).getByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '50');
    await user.click(within(seatsDialog).getByRole('button', { name: /confirm seats/i }));

    await waitFor(() => {
      expect(within(table).getByText('75')).toBeInTheDocument();
    });
  });

  it('deletes an event and displays conflict error when bookings exist', async () => {
    const user = userEvent.setup();
    const existingEvent = {
      id: 'evt-del',
      eventCode: 'EVT-DEL',
      name: 'Booked Concert',
      venue: 'Arena',
      category: 'concert',
      dateTime: futureIso(10),
      ticketPrice: 30,
      seatsAvailable: 10,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [existingEvent] }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({
          error: {
            code: 'CONFLICT',
            message: 'Cannot delete an event with existing bookings',
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    renderAdminDashboard();
    await screen.findByText('Booked Concert');

    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /confirm delete/i }));

    expect(
      await screen.findByText(/cannot delete an event with existing bookings/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Booked Concert')).toBeInTheDocument();
  });
});
