import { describe, expect, it } from 'vitest';
import { ValidationError } from '../src/domain/errors.js';
import { centsToPrice, priceToCents } from '../src/domain/money.js';

describe('Money minor-unit conversions (INR paise)', () => {
  it('converts INR prices to exact integer paise and back', () => {
    expect(priceToCents(0)).toBe(0);
    expect(priceToCents(49.99)).toBe(4999);
    expect(priceToCents(499.5)).toBe(49950);
    expect(priceToCents(125000.75)).toBe(12500075);

    expect(centsToPrice(0)).toBe(0);
    expect(centsToPrice(4999)).toBe(49.99);
    expect(centsToPrice(12500075)).toBe(125000.75);
  });

  it('rejects negative, non-finite, or >2 decimal place amounts', () => {
    expect(() => priceToCents(-1)).toThrow(ValidationError);
    expect(() => priceToCents(Number.NaN)).toThrow(ValidationError);
    expect(() => priceToCents(19.995)).toThrow(ValidationError);
    expect(() => priceToCents(12.345)).toThrow(ValidationError);
  });
});
