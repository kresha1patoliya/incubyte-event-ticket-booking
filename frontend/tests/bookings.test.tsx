import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';

function createValidToken(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: 'user-1',
      email: 'alice@example.com',
      role: 'USER',
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  );
  return `${header}.${payload}.sig`;
}

function futureIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

function renderBookingsPage() {
  localStorage.setItem('etb_auth_token', createValidToken());
  localStorage.setItem(
    'etb_auth_user',
    JSON.stringify({ id: 'user-1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
  );
  return render(
    <MemoryRouter initialEntries={['/bookings']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('My Bookings & Cancellation', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows loading state and empty state when user has no bookings', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ bookings: [] }),
      }),
    );

    renderBookingsPage();
    expect(screen.getByText(/loading your bookings/i)).toBeInTheDocument();
    expect(await screen.findByText(/you have no bookings yet/i)).toBeInTheDocument();
  });

  it('renders bookings, shows Cancel only for upcoming confirmed bookings, and cancels after confirmation', async () => {
    const user = userEvent.setup();
    const upcomingConfirmed = {
      id: 'b-1',
      userId: 'user-1',
      eventId: 'e-1',
      tickets: 2,
      totalPrice: 90,
      bookedAt: new Date().toISOString(),
      status: 'confirmed',
      event: {
        id: 'e-1',
        eventCode: 'EVT-UP',
        name: 'Craft Summit',
        venue: 'Main Hall',
        category: 'conference',
        dateTime: futureIso(5),
        ticketPrice: 45,
        seatsAvailable: 18,
      },
    };
    const alreadyCancelled = {
      id: 'b-2',
      userId: 'user-1',
      eventId: 'e-2',
      tickets: 1,
      totalPrice: 30,
      bookedAt: new Date().toISOString(),
      status: 'cancelled',
      event: {
        id: 'e-2',
        eventCode: 'EVT-CAN',
        name: 'Cancelled Jazz',
        venue: 'Jazz Club',
        category: 'concert',
        dateTime: futureIso(8),
        ticketPrice: 30,
        seatsAvailable: 10,
      },
    };
    const pastEventBooking = {
      id: 'b-3',
      userId: 'user-1',
      eventId: 'e-3',
      tickets: 3,
      totalPrice: 60,
      bookedAt: new Date().toISOString(),
      status: 'confirmed',
      event: {
        id: 'e-3',
        eventCode: 'EVT-OLD',
        name: 'Past Show',
        venue: 'Old Theater',
        category: 'theatre',
        dateTime: pastIso(1),
        ticketPrice: 20,
        seatsAvailable: 5,
      },
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          bookings: [upcomingConfirmed, alreadyCancelled, pastEventBooking],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          booking: {
            ...upcomingConfirmed,
            status: 'cancelled',
            event: { ...upcomingConfirmed.event, seatsAvailable: 20 },
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    renderBookingsPage();

    expect(await screen.findByText('Craft Summit')).toBeInTheDocument();
    expect(screen.getByText('₹90.00')).toBeInTheDocument();
    const summary = screen.getByTestId('bookings-summary');
    expect(within(summary).getByText('Confirmed Spend')).toBeInTheDocument();
    expect(within(summary).getByText('₹150.00')).toBeInTheDocument();

    const cancelledCard = screen.getByText('Cancelled Jazz').closest('article')!;
    expect(
      within(cancelledCard).queryByRole('button', { name: /cancel booking/i }),
    ).not.toBeInTheDocument();

    const pastCard = screen.getByText('Past Show').closest('article')!;
    expect(
      within(pastCard).queryByRole('button', { name: /cancel booking/i }),
    ).not.toBeInTheDocument();

    const upcomingCard = screen.getByText('Craft Summit').closest('article')!;
    await user.click(
      within(upcomingCard).getByRole('button', { name: /cancel booking/i }),
    );

    const dialog = screen.getByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: /confirm cancellation/i }),
    );

    expect(await screen.findByText(/booking cancelled/i)).toBeInTheDocument();
    expect(
      within(upcomingCard).queryByRole('button', { name: /cancel booking/i }),
    ).not.toBeInTheDocument();
  });

  it('displays error banner if loading or cancellation fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: { message: 'Failed to load bookings' } }),
      }),
    );

    renderBookingsPage();
    expect(await screen.findByText(/failed to load bookings/i)).toBeInTheDocument();
  });
});
