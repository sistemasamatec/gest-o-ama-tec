import { describe, it, expect } from 'vitest';
import { safeFmt, sanitizePhoneForStorage, isValidPhoneNumber } from '../utils';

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

describe('sanitizePhoneForStorage', () => {
  it('preserves "+244 924 509 164" and "922018397" formats while collapsing extra spaces', () => {
    expect(sanitizePhoneForStorage('+244 924 509 164')).toBe('+244 924 509 164');
    expect(sanitizePhoneForStorage('  +244   924 509 164  ')).toBe('+244 924 509 164');
    expect(sanitizePhoneForStorage('922018397')).toBe('922018397');
    expect(sanitizePhoneForStorage(' 922018397 ')).toBe('922018397');
  });

  it('handles null and undefined safely', () => {
    expect(sanitizePhoneForStorage(null)).toBe('');
    expect(sanitizePhoneForStorage(undefined)).toBe('');
  });
});

describe('isValidPhoneNumber', () => {
  it('accepts "+244 924 509 164" and "922018397" and empty strings', () => {
    expect(isValidPhoneNumber('+244 924 509 164')).toBe(true);
    expect(isValidPhoneNumber('922018397')).toBe(true);
    expect(isValidPhoneNumber('924 509 164')).toBe(true);
    expect(isValidPhoneNumber('244924509164')).toBe(true);
    expect(isValidPhoneNumber('')).toBe(true);
  });

  it('rejects incomplete, short, or malformed phone numbers', () => {
    expect(isValidPhoneNumber('92450')).toBe(false);
    expect(isValidPhoneNumber('+244 924 509')).toBe(false);
    expect(isValidPhoneNumber('922+018397')).toBe(false);
    expect(isValidPhoneNumber('abc922018397')).toBe(false);
  });
});

