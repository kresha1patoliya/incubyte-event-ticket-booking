import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

describe('Environment Configuration (loadEnv)', () => {
  it('loads valid JWT and database environment variables', () => {
    const env = loadEnv({
      DATABASE_URL: 'file:./dev.db',
      JWT_SECRET: 'a-very-secure-jwt-secret-of-32-chars',
      JWT_EXPIRES_IN: '12h',
      PORT: '4500',
    });

    expect(env.DATABASE_URL).toBe('file:./dev.db');
    expect(env.JWT_SECRET).toBe('a-very-secure-jwt-secret-of-32-chars');
    expect(env.JWT_EXPIRES_IN).toBe('12h');
    expect(env.PORT).toBe(4500);
  });

  it('throws when JWT_SECRET is missing or shorter than 16 characters', () => {
    expect(() =>
      loadEnv({
        DATABASE_URL: 'file:./dev.db',
      }),
    ).toThrow();

    expect(() =>
      loadEnv({
        DATABASE_URL: 'file:./dev.db',
        JWT_SECRET: 'too-short',
      }),
    ).toThrow();
  });
});
