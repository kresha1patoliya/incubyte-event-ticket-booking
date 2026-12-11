import { describe, expect, it } from 'vitest';
import { formatCurrency } from '../src/utils/format';

describe('formatCurrency (INR)', () => {
  it('formats amounts in Indian Rupees with en-IN grouping', () => {
    expect(formatCurrency(0)).toBe('₹0.00');
    expect(formatCurrency(45)).toBe('₹45.00');
    expect(formatCurrency(25.5)).toBe('₹25.50');
    expect(formatCurrency(1250.75)).toBe('₹1,250.75');
    expect(formatCurrency(125000)).toBe('₹1,25,000.00');
  });
});
