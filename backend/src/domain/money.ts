import { ValidationError } from '../domain/errors.js';

/**
 * Validates a decimal currency amount (up to 2 decimal places, >= 0)
 * and converts it into exact integer minor units (cents).
 */
export function priceToCents(price: number): number {
  if (!Number.isFinite(price) || price < 0) {
    throw new ValidationError('Ticket price must be a non-negative number');
  }

  const scaled = price * 100;
  const rounded = Math.round(scaled);
  if (Math.abs(scaled - rounded) >= 1e-6) {
    throw new ValidationError('Ticket price cannot have more than 2 decimal places');
  }

  return rounded;
}

/**
 * Converts integer minor units (cents) back to a 2-decimal number for API responses.
 */
export function centsToPrice(cents: number): number {
  return Number((cents / 100).toFixed(2));
}
