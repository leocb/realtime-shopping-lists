export type AppErrorCode =
  | 'invalid_email'
  | 'invalid_credential'
  | 'too_many_requests'
  | 'network'
  | 'popup_closed'
  | 'operation_not_allowed'
  | 'unauthorized_domain'
  | 'requires_recent_login'
  | 'expired_action'
  | 'invalid_action'
  | 'name_required'
  | 'name_too_long'
  | 'quantity_invalid'
  | 'missing_key'
  | 'passkey_unsupported'
  | 'passkey_cancelled'
  | 'passkey_failed'
  | 'passkey_register_failed'
  | 'photo_too_large'
  | 'upload_failed'
  | 'delete_failed'
  | 'unknown';

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode) {
    super(code);
    this.name = 'AppError';
    this.code = code;
  }
}

const FIREBASE_CODE_MAP: Record<string, AppErrorCode> = {
  'auth/invalid-email': 'invalid_email',
  'auth/invalid-credential': 'invalid_credential',
  'auth/user-not-found': 'invalid_credential',

  'auth/too-many-requests': 'too_many_requests',
  'auth/network-request-failed': 'network',
  'auth/popup-closed-by-user': 'popup_closed',
  'auth/cancelled-popup-request': 'popup_closed',
  'auth/operation-not-allowed': 'operation_not_allowed',
  'auth/unauthorized-continue-uri': 'unauthorized_domain',
  'auth/missing-email': 'invalid_email',
  'auth/quota-exceeded': 'too_many_requests',
  'functions/failed-precondition': 'missing_key',
  'auth/requires-recent-login': 'requires_recent_login',
  'auth/expired-action-code': 'expired_action',
  'auth/invalid-action-code': 'invalid_action',
};

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : null;
  if (typeof code === 'string' && code in FIREBASE_CODE_MAP) {
    return new AppError(FIREBASE_CODE_MAP[code] as AppErrorCode);
  }
  return new AppError('unknown');
}

export function errorMessageKey(code: AppErrorCode): string {
  return code === 'unknown' ? 'errors.generic' : `errors.codes.${code}`;
}
