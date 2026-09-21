import { describe, it, expect } from 'vitest';
import { safeFmt } from '../utils';

describe('safeFmt', () => {
  it('formats valid numbers to localized string', () => {
    expect(safeFmt(1000)).toBe((1000).toLocaleString());
    expect(safeFmt(0)).toBe('0');
  });

  it('returns "0" for null or undefined', () => {
    expect(safeFmt(null)).toBe('0');
    expect(safeFmt(undefined)).toBe('0');
  });

  it('handles numeric strings', () => {
    expect(safeFmt('5000')).toBe((5000).toLocaleString());
  });

  it('returns "0" for non-numeric strings', () => {
    expect(safeFmt('invalid')).toBe('0');
  });
});
