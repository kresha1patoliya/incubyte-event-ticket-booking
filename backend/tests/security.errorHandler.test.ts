import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { setupTestDatabase } from './helpers/testDb.js';

describe('Security & Input Error Handling', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = setupTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns 400 VALIDATION_ERROR on malformed JSON bodies without leaking internals', async () => {
    const app = createApp({
      prisma,
      corsOrigin: 'http://localhost:5173',
      jwtSecret: 'security-audit-test-secret-key-1234',
    });

    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken"');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON request body',
      },
    });
  });

  it('returns generic 500 error without exposing stack traces or internal details', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = express();
    app.get('/boom', () => {
      throw new Error('SENSITIVE_DB_CONNECTION_STRING_LEAK');
    });
    app.use(errorHandler);

    const response = await request(app).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('SENSITIVE_DB_CONNECTION_STRING_LEAK');
    consoleSpy.mockRestore();
  });
});
