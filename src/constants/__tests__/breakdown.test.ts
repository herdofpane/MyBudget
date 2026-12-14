import { describe, it, expect } from 'vitest';
import {
  computeSavings,
  computeNecessaryBreakdown,
  computeFacultativeBreakdown,
} from '../breakdown';

describe('Financial Math - Savings & Breakdown Calculations', () => {
  describe('computeSavings Weighted Geometric Formula & Windfall Handling', () => {
    it('returns 0 when reste à vivre is zero, negative, or non-finite', () => {
      expect(computeSavings(0, 500)).toBe(0);
      expect(computeSavings(-200, 500)).toBe(0);
      expect(computeSavings(Number.NaN, 500)).toBe(0);
      expect(computeSavings(Number.POSITIVE_INFINITY, 500)).toBe(0);
    });

    it('applies profile savings rate when total nécessaire is zero or negative (windfalls)', () => {
      expect(computeSavings(1000, 0)).toBe(750);
      expect(computeSavings(1000, 0, 'comfort')).toBe(600);
      expect(computeSavings(1000, 0, 'balanced')).toBe(750);
      expect(computeSavings(1000, 0, 'ambitious')).toBe(850);
      expect(computeSavings(1000, -50)).toBe(750);
    });

    it('returns 0 when reste à vivre is less than or equal to total nécessaire', () => {
      expect(computeSavings(500, 500)).toBe(0);
      expect(computeSavings(400, 500)).toBe(0);
    });

    it('calculates savings accurately across all three profiles on R = 1500, N = 600', () => {
      const comfort = computeSavings(1500, 600, 'comfort');
      const balanced = computeSavings(1500, 600, 'balanced');
      const ambitious = computeSavings(1500, 600, 'ambitious');

      expect(comfort).toBe(411.54);
      expect(balanced).toBe(551.32);
      expect(ambitious).toBe(710.17);
      expect(comfort).toBeLessThan(balanced);
      expect(balanced).toBeLessThan(ambitious);
    });

    it('uses balanced profile by default', () => {
      expect(computeSavings(1500, 600)).toBe(computeSavings(1500, 600, 'balanced'));
    });
  });

  describe('computeNecessaryBreakdown Percentages & Exact Cent Sum', () => {
    it('splits total into groceries (49%), transport (37%) and hygiene (14%)', () => {
      const breakdown = computeNecessaryBreakdown(1000);
      expect(breakdown.groceries).toBe(490);
      expect(breakdown.transport).toBe(370);
      expect(breakdown.hygiene).toBe(140);
      expect(breakdown.total).toBe(1000);
    });

    it('preserves exact cent total on tricky fractional amounts', () => {
      for (const amount of [100.01, 33.33, 99.99, 0.01]) {
        const b = computeNecessaryBreakdown(amount);
        const sumCents = Math.round((b.groceries + b.transport + b.hygiene) * 100);
        expect(sumCents).toBe(Math.round(amount * 100));
        expect(b.total).toBe(amount);
      }
    });

    it('handles zero or negative amounts safely', () => {
      const breakdown = computeNecessaryBreakdown(0);
      expect(breakdown.groceries).toBe(0);
      expect(breakdown.transport).toBe(0);
      expect(breakdown.hygiene).toBe(0);
      expect(breakdown.total).toBe(0);
    });
  });

  describe('computeFacultativeBreakdown Percentages & Exact Cent Sum', () => {
    it('splits total into leisure (37%), restaurants (26%), clothing (21%), misc (16%)', () => {
      const breakdown = computeFacultativeBreakdown(500);
      expect(breakdown.leisure).toBe(185);
      expect(breakdown.restaurants).toBe(130);
      expect(breakdown.clothing).toBe(105);
      expect(breakdown.misc).toBe(80);
      expect(breakdown.total).toBe(500);
    });

    it('preserves exact cent total on tricky fractional amounts', () => {
      for (const amount of [100.01, 33.33, 99.99, 0.01]) {
        const b = computeFacultativeBreakdown(amount);
        const sumCents = Math.round((b.leisure + b.restaurants + b.clothing + b.misc) * 100);
        expect(sumCents).toBe(Math.round(amount * 100));
        expect(b.total).toBe(amount);
      }
    });
  });
});
