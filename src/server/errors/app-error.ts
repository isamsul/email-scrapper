/** Machine-readable error codes of the API's error envelope. */
export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

/** Field-level messages, keyed by the field's dotted path. */
export type FieldErrors = Record<string, string[]>;

export interface AppErrorShape {
  code: ErrorCode;
  message: string;
  status: number;
  fieldErrors?: FieldErrors;
  details?: Record<string, unknown>;
}

/**
 * The only error type the application throws on purpose. Its message is safe to show to the user; anything
 * else that is thrown becomes a generic INTERNAL_ERROR at the boundary (handle() / server actions).
 */
export class AppError extends Error implements AppErrorShape {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fieldErrors?: FieldErrors;
  readonly details?: Record<string, unknown>;

  constructor(shape: Omit<AppErrorShape, 'status'> & { status?: number; cause?: unknown }) {
    super(shape.message, { cause: shape.cause });
    this.name = 'AppError';
    this.code = shape.code;
    this.status = shape.status ?? STATUS[shape.code];
    this.fieldErrors = shape.fieldErrors;
    this.details = shape.details;
  }

  toJSON(): AppErrorShape {
    return {
      code: this.code,
      message: this.message,
      status: this.status,
      fieldErrors: this.fieldErrors,
      details: this.details,
    };
  }

  static badRequest = (message: string, details?: Record<string, unknown>) =>
    new AppError({ code: 'BAD_REQUEST', message, details });
  static validation = (fieldErrors: FieldErrors, message = 'Some fields are not valid.') =>
    new AppError({ code: 'VALIDATION_ERROR', message, fieldErrors });
  static unauthorized = (message = 'Please sign in to continue.') =>
    new AppError({ code: 'UNAUTHORIZED', message });
  static forbidden = (message = 'You do not have permission to do that.') =>
    new AppError({ code: 'FORBIDDEN', message });
  static notFound = (what = 'Resource') => new AppError({ code: 'NOT_FOUND', message: `${what} not found.` });
  static conflict = (message: string, details?: Record<string, unknown>) =>
    new AppError({ code: 'CONFLICT', message, details });
  static tooLarge = (message: string) => new AppError({ code: 'PAYLOAD_TOO_LARGE', message });
  static rateLimited = (retryAfterSec: number) =>
    new AppError({
      code: 'RATE_LIMITED',
      message: 'Too many attempts. Try again later.',
      details: { retryAfterSec },
    });
  static unavailable = (message = 'The service is temporarily unavailable.') =>
    new AppError({ code: 'SERVICE_UNAVAILABLE', message });
  static internal = (cause?: unknown) =>
    new AppError({ code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.', cause });
}

const STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  VALIDATION_ERROR: 422,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

export const isAppError = (e: unknown): e is AppError => e instanceof AppError;
