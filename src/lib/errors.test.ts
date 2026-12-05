import { describe, expect, it } from 'vitest';
import { AppError, errorMessageKey, toAppError } from './errors';

describe('toAppError', () => {
  it('maps known Firebase auth codes', () => {
    expect(toAppError({ code: 'auth/invalid-credential' }).code).toBe('invalid_credential');
    expect(toAppError({ code: 'auth/unauthorized-continue-uri' }).code).toBe('unauthorized_domain');
    expect(toAppError({ code: 'auth/expired-action-code' }).code).toBe('expired_action');
  });

  it('falls back to unknown for unmapped codes and values', () => {
    expect(toAppError({ code: 'functions/internal' }).code).toBe('unknown');
    expect(toAppError('boom').code).toBe('unknown');
  });

  it('keeps an existing AppError untouched', () => {
    const original = new AppError('photo_too_large');
    expect(toAppError(original)).toBe(original);
  });
});

describe('errorMessageKey', () => {
  it('maps unknown to the generic message and others to their code', () => {
    expect(errorMessageKey('unknown')).toBe('errors.generic');
    expect(errorMessageKey('expired_action')).toBe('errors.codes.expired_action');
  });
});
