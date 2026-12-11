import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App Smoke Test', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders the EventPass brand and redirects unauthenticated visitors to Sign In', () => {
    render(<App />);

    expect(screen.getByText(/eventpass/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });
});
