import type {
  AuthResponse,
  BookingItem,
  EventItem,
  EventPayload,
  EventSearchParams,
} from '../types/api';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
    skipUnauthorizedHandler?: boolean;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await response.json().catch(() => null)) as
    | ({ error?: { code?: string; message?: string } } & T)
    | null;

  if (!response.ok) {
    if (response.status === 401 && !options.skipUnauthorizedHandler) {
      unauthorizedHandler?.();
    }
    const code = data?.error?.code ?? 'REQUEST_FAILED';
    const message = data?.error?.message ?? 'Request failed. Please try again.';
    throw new ApiError(response.status, code, message);
  }

  return data as T;
}

export function registerUser(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: payload,
    skipUnauthorizedHandler: true,
  });
}

export function loginUser(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    skipUnauthorizedHandler: true,
  });
}

export async function fetchUpcomingEvents(token: string): Promise<EventItem[]> {
  const data = await request<{ events: EventItem[] }>('/events', { token });
  return data.events;
}

export async function searchEvents(
  token: string,
  filters: EventSearchParams,
): Promise<EventItem[]> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (typeof value === 'string' && value.trim().length > 0) {
      params.set(key, value.trim());
    }
  });
  const query = params.toString();
  const path = query ? `/events/search?${query}` : '/events/search';
  const data = await request<{ events: EventItem[] }>(path, { token });
  return data.events;
}

export async function createEvent(
  token: string,
  payload: EventPayload,
): Promise<EventItem> {
  const data = await request<{ event: EventItem }>('/events', {
    method: 'POST',
    token,
    body: payload,
  });
  return data.event;
}

export async function updateEvent(
  token: string,
  eventId: string,
  payload: EventPayload,
): Promise<EventItem> {
  const data = await request<{ event: EventItem }>(`/events/${eventId}`, {
    method: 'PUT',
    token,
    body: payload,
  });
  return data.event;
}

export async function deleteEvent(token: string, eventId: string): Promise<void> {
  await request<{ message: string }>(`/events/${eventId}`, {
    method: 'DELETE',
    token,
  });
}

export async function addSeatsToEvent(
  token: string,
  eventId: string,
  seats: number,
): Promise<EventItem> {
  const data = await request<{ event: EventItem }>(`/events/${eventId}/add-seats`, {
    method: 'POST',
    token,
    body: { seats },
  });
  return data.event;
}

export async function bookEventTickets(
  token: string,
  eventId: string,
  tickets: number,
): Promise<BookingItem> {
  const data = await request<{ booking: BookingItem }>(`/events/${eventId}/book`, {
    method: 'POST',
    token,
    body: { tickets },
  });
  return data.booking;
}

export async function fetchMyBookings(token: string): Promise<BookingItem[]> {
  const data = await request<{ bookings: BookingItem[] }>('/bookings/me', {
    token,
  });
  return data.bookings;
}

export async function cancelBooking(
  token: string,
  bookingId: string,
): Promise<BookingItem> {
  const data = await request<{ booking: BookingItem }>(
    `/bookings/${bookingId}/cancel`,
    {
      method: 'POST',
      token,
    },
  );
  return data.booking;
}
