import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';

function createJwtWithExp(expOffsetSeconds: number, role: 'USER' | 'ADMIN' = 'USER'): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: 'user-1',
      email: 'user@example.com',
      role,
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds,
    }),
  );
  return `${header}.${payload}.signature`;
}

function renderWithRouter(initialEntries: string[] = ['/login']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Authentication, Registration & Protected Routes', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates login fields and shows error banner on invalid credentials', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithRouter(['/login']);

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/please enter a valid email/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/invalid email or password/i)).toBeInTheDocument();
  });

  it('logs in a user, stores session, and navigates to the events dashboard', async () => {
    const user = userEvent.setup();
    const token = createJwtWithExp(3600, 'USER');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          token,
          user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      });
    vi.stubGlobal('fetch', fetchMock);

    renderWithRouter(['/login']);

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    });
    expect(screen.getByTestId('user-avatar')).toHaveTextContent('A');
    expect(localStorage.getItem('etb_auth_token')).toBe(token);
  });

  it('validates registration fields and handles duplicate email conflicts', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        error: { code: 'CONFLICT', message: 'An account with this email already exists' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithRouter(['/register']);

    await user.type(screen.getByLabelText(/full name/i), 'Alice');
    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText(/an account with this email already exists/i),
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated or expired-token users to login', async () => {
    const expiredToken = createJwtWithExp(-60, 'USER');
    localStorage.setItem('etb_auth_token', expiredToken);
    localStorage.setItem(
      'etb_auth_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
    );

    renderWithRouter(['/']);

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(localStorage.getItem('etb_auth_token')).toBeNull();
  });

  it('blocks regular USER from /admin and allows ADMIN access', async () => {
    const userToken = createJwtWithExp(3600, 'USER');
    localStorage.setItem('etb_auth_token', userToken);
    localStorage.setItem(
      'etb_auth_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
    );

    const { unmount } = renderWithRouter(['/admin']);
    expect(await screen.findByText(/admin access required/i)).toBeInTheDocument();
    unmount();

    const adminToken = createJwtWithExp(3600, 'ADMIN');
    localStorage.setItem('etb_auth_token', adminToken);
    localStorage.setItem(
      'etb_auth_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' }),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      }),
    );

    renderWithRouter(['/admin']);
    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
  });

  it('logs out a user, toggles mobile navigation, and handles 401 session expiration', async () => {
    const user = userEvent.setup();
    const token = createJwtWithExp(3600, 'USER');
    localStorage.setItem('etb_auth_token', token);
    localStorage.setItem(
      'etb_auth_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      }),
    );

    const { unmount } = renderWithRouter(['/']);
    await screen.findByRole('heading', { name: /upcoming events/i });

    await user.click(screen.getByRole('button', { name: /toggle navigation menu/i }));
    const logoutButtons = screen.getAllByRole('button', { name: /logout/i });
    await user.click(logoutButtons[0]);

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(localStorage.getItem('etb_auth_token')).toBeNull();
    unmount();

    localStorage.setItem('etb_auth_token', token);
    localStorage.setItem(
      'etb_auth_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
      }),
    );

    renderWithRouter(['/']);
    expect(
      await screen.findByText(/your session has expired\. please sign in again\./i),
    ).toBeInTheDocument();
  });
});
