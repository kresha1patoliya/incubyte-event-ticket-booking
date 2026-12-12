import { render, screen, waitFor, within } from '@testing-library/react';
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

function setupLoggedInSession() {
  localStorage.setItem('etb_auth_token', createValidToken());
  localStorage.setItem(
    'etb_auth_user',
    JSON.stringify({ id: 'user-1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
  );
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Events Dashboard, Search & Ticket Booking', () => {
  beforeEach(() => {
    localStorage.clear();
    setupLoggedInSession();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows loading state, renders events, and disables Book for sold-out and started events', async () => {
    const events = [
      {
        id: 'evt-open',
        eventCode: 'EVT-OPEN',
        name: 'Craft Summit',
        venue: 'Grand Hall',
        category: 'conference',
        dateTime: futureIso(5),
        ticketPrice: 45,
        seatsAvailable: 12,
      },
      {
        id: 'evt-sold',
        eventCode: 'EVT-SOLD',
        name: 'Sold Out Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureIso(6),
        ticketPrice: 80,
        seatsAvailable: 0,
      },
      {
        id: 'evt-past',
        eventCode: 'EVT-PAST',
        name: 'Started Show',
        venue: 'Theater',
        category: 'theatre',
        dateTime: pastIso(1),
        ticketPrice: 30,
        seatsAvailable: 10,
      },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ events }),
      }),
    );

    renderDashboard();

    expect(screen.getByText(/loading upcoming events/i)).toBeInTheDocument();

    expect(await screen.findByText('Craft Summit')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /discover\. book\. experience\./i })).toBeInTheDocument();
    expect(screen.getByText(/explore exciting events and create unforgettable memories\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /explore events/i })).toBeInTheDocument();
    expect(screen.getByText(/showing 3 upcoming events/i)).toBeInTheDocument();
    expect(screen.getByAltText('Craft Summit')).toHaveAttribute('src', '/images/cat-conference.jpg');
    expect(screen.getByText('EVT-OPEN')).toBeInTheDocument();
    expect(screen.getByText('₹45.00')).toBeInTheDocument();
    expect(screen.getByText('12 seats left')).toBeInTheDocument();

    const openCard = screen.getByText('Craft Summit').closest('article')!;
    expect(within(openCard).getByRole('button', { name: /view details/i })).toBeInTheDocument();
    expect(within(openCard).getByRole('button', { name: /book now/i })).toBeEnabled();

    const soldCard = screen.getByText('Sold Out Concert').closest('article')!;
    expect(within(soldCard).getByRole('button', { name: /sold out/i })).toBeDisabled();

    const pastCard = screen.getByText('Started Show').closest('article')!;
    expect(within(pastCard).getByRole('button', { name: /started/i })).toBeDisabled();
  });

  it('opens the Event Details modal when clicking Details', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          events: [
            {
              id: 'evt-det',
              eventCode: 'EVT-DET',
              name: 'Symphony Gala',
              venue: 'Concert Hall',
              category: 'concert',
              dateTime: futureIso(5),
              ticketPrice: 60,
              seatsAvailable: 0,
            },
          ],
        }),
      }),
    );

    renderDashboard();
    await screen.findByText('Symphony Gala');

    await user.click(screen.getByRole('button', { name: /^view details$/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Concert Hall')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /^close$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows empty state and error banner when event loading fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: { message: 'Server unavailable' } }),
      }),
    );

    renderDashboard();
    expect(await screen.findByText(/server unavailable/i)).toBeInTheDocument();
  });

  it('filters events using search parameters and resets back to upcoming events', async () => {
    const user = userEvent.setup();
    const initialEvents = [
      {
        id: 'evt-1',
        eventCode: 'EVT-1',
        name: 'Rock Night',
        venue: 'Blue Arena',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 50,
        seatsAvailable: 30,
      },
    ];
    const searchResults = [
      {
        id: 'evt-2',
        eventCode: 'EVT-2',
        name: 'Jazz Night',
        venue: 'Jazz Club',
        category: 'concert',
        dateTime: futureIso(8),
        ticketPrice: 35,
        seatsAvailable: 15,
      },
    ];

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: initialEvents }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: initialEvents }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: searchResults }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: initialEvents }),
      });
    vi.stubGlobal('fetch', fetchMock);

    renderDashboard();
    await screen.findByText('Rock Night');

    await user.click(screen.getByRole('button', { name: /^music$/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/events/search?category=music'),
        expect.any(Object),
      );
    });

    await user.type(screen.getByLabelText(/search name/i), 'Jazz');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/min price \(₹\)/i), '20');
    await user.type(screen.getByLabelText(/max price \(₹\)/i), '60');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('/events/search?name=Jazz&category=concert&minPrice=20&maxPrice=60'),
      expect.any(Object),
    );

    await user.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
  });

  it('opens booking modal, computes total price, books tickets, and refreshes seats', async () => {
    const user = userEvent.setup();
    const initialEvent = {
      id: 'evt-1',
      eventCode: 'EVT-1',
      name: 'Craft Summit',
      venue: 'Grand Hall',
      category: 'conference',
      dateTime: futureIso(5),
      ticketPrice: 25.5,
      seatsAvailable: 10,
    };
    const updatedEvent = { ...initialEvent, seatsAvailable: 7 };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [initialEvent] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          booking: {
            id: 'book-1',
            userId: 'user-1',
            eventId: 'evt-1',
            tickets: 3,
            totalPrice: 76.5,
            bookedAt: new Date().toISOString(),
            status: 'confirmed',
            event: updatedEvent,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [updatedEvent] }),
      });
    vi.stubGlobal('fetch', fetchMock);

    renderDashboard();
    await screen.findByText('Craft Summit');

    await user.click(screen.getByRole('button', { name: /^book now$/i }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByText('₹25.50')).toHaveLength(2);

    const qtyInput = within(dialog).getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');

    expect(within(dialog).getByText('₹76.50')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/booked 3 ticket/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('7 seats left')).toBeInTheDocument();
    });
  });
});
